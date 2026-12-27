"""Isolated offline Kokoro worker. Accept one JSON brief per line on stdin."""
import ctypes as c
import hashlib
import io
import json
import os
import re
from pathlib import Path
import sys
import wave
import winsound

ROOT = Path(os.environ["LOCALAPPDATA"]) / "MyJarvisTools" / "kokoro-1.0"
LIB = ROOT / "sherpa-onnx-v2.0.4-win-x64-shared-MD-Release" / "lib"
MODEL = ROOT / "kokoro-multi-lang-v1_0"

# The unused substructures are zeroed. Sizes match the x64 v2.0.4 C ABI.
class Kokoro(c.Structure):
    _fields_ = [
        ("model", c.c_char_p), ("voices", c.c_char_p), ("tokens", c.c_char_p),
        ("data_dir", c.c_char_p), ("length_scale", c.c_float),
        ("dict_dir", c.c_char_p), ("lexicon", c.c_char_p), ("lang", c.c_char_p)
    ]

class Config(c.Structure):
    _fields_ = [
        ("vits", c.c_byte * 56), ("threads", c.c_int32), ("debug", c.c_int32),
        ("provider", c.c_char_p), ("matcha", c.c_byte * 56), ("kokoro", Kokoro),
        ("kitten", c.c_byte * 48), ("zipvoice", c.c_byte * 64),
        ("pocket", c.c_byte * 64), ("supertonic", c.c_byte * 56),
        ("rules", c.c_char_p), ("sentences", c.c_int32), ("archives", c.c_char_p),
        ("silence_scale", c.c_float)
    ]

class Audio(c.Structure):
    _fields_ = [("samples", c.POINTER(c.c_float)), ("count", c.c_int32), ("rate", c.c_int32)]

def verify(path, expected):
    with path.open("rb") as source:
        if hashlib.file_digest(source, "sha256").hexdigest() != expected:
            raise ValueError("Unexpected local speech component")

def engine():
    if c.sizeof(Config) != 456 or Config.kokoro.offset != 128:
        raise RuntimeError("Unsupported architecture")
    verify(LIB / "onnxruntime.dll", "422d776ab0e3218260f7f628fcb84606aaa5c21116f720c8619a6da5e0b2e0f9")
    verify(LIB / "sherpa-onnx-c-api.dll", "f14df8688ed285bc9c006c3c1272eacd2e02a4840bac956517ab5d7b69ec26ba")
    verify(LIB / "onnxruntime_providers_shared.dll", "0190137dee4933261c065c5d030c3568a68c7aa43cad942b4726a07011738bc2")
    verify(MODEL / "model.onnx", "b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11")
    verify(MODEL / "voices.bin", "1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29")
    verify(MODEL / "tokens.txt", "6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425")
    verify(MODEL / "lexicon-gb-en.txt", "c4cbb37316f62210dff52718a7afcaae24f50c032cc75ab47ae67b831d1049e7")
    verify(MODEL / "lexicon-us-en.txt", "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14")
    os.chdir(MODEL)
    with os.add_dll_directory(str(LIB)):
        dll = c.CDLL(str(LIB / "sherpa-onnx-c-api.dll"))
    create = dll.SherpaOnnxCreateOfflineTts
    create.argtypes, create.restype = [c.POINTER(Config)], c.c_void_p
    config = Config(threads=3, provider=b"cpu", sentences=1, silence_scale=1.0)
    config.kokoro = Kokoro(b"model.onnx", b"voices.bin", b"tokens.txt", None,
                           1.0, None, b"lexicon-gb-en.txt,lexicon-us-en.txt", None)
    handle = create(c.byref(config))
    if not handle:
        raise RuntimeError("Speech unavailable")
    return dll, c.c_void_p(handle)

def shorten_pauses(pcm, rate):
    # Keep 60 ms on each side of speech. Only cut the middle of quiet runs.
    block = rate // 100
    start = 0
    out = pcm[:0]
    for i in range(0, len(pcm), block):
        if max(map(abs, pcm[i:i + block])) > 100:
            gap = i - start
            cut = gap // 4 if start and gap >= 16 * block else 0
            middle = start + (gap - cut) // 2
            out.extend(pcm[start:middle])
            out.extend(pcm[middle + cut:i + block])
            start = i + block
    out.extend(pcm[start:])
    return out


def pronounce(text):
    # British homophone for the missing past tense. Keep the transcript intact.
    text = re.sub(r"\bpassed\b", "past", text, flags=re.I)
    text = text.replace("\u2019", "'")
    for suffix, expansion in [("'ve", " have"), ("'ll", " will"), ("'re", " are"), ("'m", " am")]:
        text = re.sub(suffix + r"\b", expansion, text, flags=re.I)
    text = re.sub(r"\b(here|there|it|that|what|who|where|how)'s\b", r"\1 is", text, flags=re.I)
    return text


def render(dll, handle, request):
    text, speaker, speed = request["plain"], request["sid"], request["speed"]
    if not 0 < len(text) <= 750 or speaker not in (25, 26) or not 0.8 <= speed <= 1.2:
        raise ValueError("Invalid speech request")
    if speaker == 25:  # Fable
        text = pronounce(text)
        speed = min(1.2, speed * 1.08)
    generate = dll.SherpaOnnxOfflineTtsGenerate
    generate.argtypes = [c.c_void_p, c.c_char_p, c.c_int32, c.c_float]
    generate.restype = c.POINTER(Audio)
    audio = generate(handle, text.encode(), speaker, speed)
    if not audio:
        raise RuntimeError("Empty speech")
    try:
        data = audio.contents
        if not (8000 <= data.rate <= 48000 and 0 < data.count <= data.rate * 60):
            raise ValueError("Invalid audio")
        import array
        pcm = array.array("h", (max(-32768, min(32767, round(x * 32767)))
                                for x in data.samples[:data.count]))
        if speaker == 25:
            pcm = shorten_pauses(pcm, data.rate)
        buf = io.BytesIO()
        with wave.open(buf, "wb") as out:
            out.setparams((1, 2, data.rate, 0, "NONE", "NONE"))
            out.writeframes(pcm.tobytes())
        return buf.getvalue()
    finally:
        dll.SherpaOnnxDestroyOfflineTtsGeneratedAudio(audio)

def play_one(dll, handle, line, silent):
    # Keep each request and its PCM local to this call, never in the waiting loop.
    wav = render(dll, handle, json.loads(line))
    print('playing', flush=True)
    if not silent:
        winsound.PlaySound(wav, winsound.SND_MEMORY | winsound.SND_NODEFAULT)
    return len(wav)


def serve(dll, handle, silent):
    while True:
        line = sys.stdin.buffer.readline(16385)
        if not line:
            return
        if len(line) > 16384 or not line.endswith(b"\n"):
            raise ValueError("Invalid speech frame")
        size = play_one(dll, handle, line, silent)
        del line
        print("done", size, flush=True)


if __name__ == "__main__":
    dll, handle = engine()
    try:
        if sys.argv[1:] == ["--sample"]:
            print("ready", file=sys.stderr, flush=True)
            sys.stdout.buffer.write(render(dll, handle, json.load(sys.stdin.buffer)))
        else:
            serve(dll, handle, sys.argv[1:] == ["--silent"])
    finally:
        dll.SherpaOnnxDestroyOfflineTts(handle)
