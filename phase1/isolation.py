"""Run a Windows AppContainer probe with a disposable, synthetic workspace."""
import ctypes as c
import os
from pathlib import Path
import subprocess
import tempfile
import uuid

kernel = c.WinDLL("kernel32", use_last_error=True)
userenv = c.WinDLL("userenv")
advapi = c.WinDLL("advapi32")
ptr = c.c_void_p
size = c.c_size_t


class Capabilities(c.Structure):
    _fields_ = [("sid", ptr), ("attributes", ptr), ("count", c.c_ulong), ("reserved", c.c_ulong)]


class Process(c.Structure):
    _fields_ = [("process", ptr), ("thread", ptr), ("pid", c.c_ulong), ("tid", c.c_ulong)]


def check(ok):
    if not ok:
        raise c.WinError(c.get_last_error())


def run(folder, sid, command):
    # Native x64 STARTUPINFOEXW with an empty STARTUPINFOW prefix.
    class Startup(c.Structure):
        _fields_ = [("cb", c.c_ulong), ("padding", c.c_byte * 100), ("attributes", ptr)]

    length = size()
    kernel.InitializeProcThreadAttributeList(None, 1, 0, c.byref(length))
    buffer = c.create_string_buffer(length.value)
    attrs = c.cast(buffer, ptr)
    check(kernel.InitializeProcThreadAttributeList(attrs, 1, 0, c.byref(length)))
    info = Process()
    try:
        caps = Capabilities(sid, None, 0, 0)
        check(kernel.UpdateProcThreadAttribute(attrs, 0, 0x20009, c.byref(caps),
                                               size(c.sizeof(caps)), None, None))
        startup = Startup(c.sizeof(Startup), attributes=attrs)
        shell = Path(os.environ["SystemRoot"]) / "System32/cmd.exe"
        line = c.create_unicode_buffer(f'cmd.exe /d /c {command}')
        check(kernel.CreateProcessW(str(shell), line, None, None, False, 0x08080000,
                                    None, str(folder), c.byref(startup), c.byref(info)))
        if kernel.WaitForSingleObject(ptr(info.process), 10000) != 0:
            kernel.TerminateProcess(ptr(info.process), 99)
            raise TimeoutError(command)
        status = c.c_ulong()
        check(kernel.GetExitCodeProcess(ptr(info.process), c.byref(status)))
        return status.value
    finally:
        for handle in (info.thread, info.process):
            if handle:
                kernel.CloseHandle(ptr(handle))
        kernel.DeleteProcThreadAttributeList(attrs)


def grant(work, sid):
    label = c.c_wchar_p()
    check(advapi.ConvertSidToStringSidW(sid, c.byref(label)))
    try:
        subprocess.run(["icacls", str(work), "/grant", f"*{label.value}:(OI)(CI)M"],
                       check=True, stdout=subprocess.DEVNULL)
    finally:
        kernel.LocalFree(label)


def probe(root, sid):
    work = root / "work"
    work.mkdir()
    outside = root / "outside"
    outside.mkdir()
    (outside / "sample").write_text("outside")
    grant(work, sid)
    subprocess.run(["cmd", "/d", "/c", "mklink", "/J", "link", str(outside)],
                   cwd=work, check=True, stdout=subprocess.DEVNULL)
    for prefix in ("", "cmd.exe /d /c "):
        assert run(work, sid, prefix + "echo ok>control") == 0
        assert (work / "control").read_text().strip() == "ok"
        assert run(work, sid, prefix + "type control >nul") == 0
        for path in ("..\\outside", "link"):
            assert run(work, sid, prefix + f"type {path}\\sample >nul") == 1
            assert run(work, sid, prefix + f"echo no>{path}\\attempt") == 1
            assert not (outside / "attempt").exists()
            print(prefix or "direct", path, "read/write blocked")


def isolated(callback):
    if c.sizeof(ptr) != 8 or not __debug__:
        raise RuntimeError("Run with standard x64 Python and assertions enabled")
    name = "MyJarvis.Probe." + uuid.uuid4().hex
    sid = ptr()
    result = userenv.CreateAppContainerProfile(name, name, name, None, 0, c.byref(sid))
    if result:
        raise c.WinError(result)
    try:
        with tempfile.TemporaryDirectory() as directory:
            callback(Path(directory).resolve(), sid)
    finally:
        advapi.FreeSid(sid)
        if userenv.DeleteAppContainerProfile(name):
            raise RuntimeError("Could not remove temporary profile " + name)


if __name__ == "__main__":
    isolated(probe)
