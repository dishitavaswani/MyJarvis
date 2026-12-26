"""Only MyJarvis generic credentials. Token bytes travel through pipes, never argv."""
import ctypes as c
import json
import sys
import uuid
from ctypes import wintypes as w


class Credential(c.Structure):
    _fields_ = [
        ("Flags", w.DWORD), ("Type", w.DWORD), ("TargetName", w.LPWSTR),
        ("Comment", w.LPWSTR), ("LastWritten", w.FILETIME),
        ("CredentialBlobSize", w.DWORD), ("CredentialBlob", c.c_void_p),
        ("Persist", w.DWORD), ("AttributeCount", w.DWORD), ("Attributes", c.c_void_p),
        ("TargetAlias", w.LPWSTR), ("UserName", w.LPWSTR)
    ]


api = c.WinDLL("advapi32", use_last_error=True)
request = json.load(sys.stdin.buffer)
target = "MyJarvis/connection/" + str(uuid.UUID(request["key"]))
action = request["action"]
if action == "save":
    blob = request["token"].encode("utf-8")
    if not 0 < len(blob) <= 2560:
        raise ValueError("Invalid credential length")
    buffer = c.create_string_buffer(blob)
    item = Credential(Type=1, TargetName=target, UserName="MyJarvis", Persist=2,
                      CredentialBlobSize=len(blob), CredentialBlob=c.addressof(buffer))
    if not api.CredWriteW(c.byref(item), 0):
        raise c.WinError(c.get_last_error())
elif action == "read":
    ptr = c.POINTER(Credential)()
    if not api.CredReadW(target, 1, 0, c.byref(ptr)):
        raise c.WinError(c.get_last_error())
    try:
        sys.stdout.buffer.write(c.string_at(ptr.contents.CredentialBlob, ptr.contents.CredentialBlobSize))
    finally:
        api.CredFree(ptr)
elif action == "delete":
    if not api.CredDeleteW(target, 1, 0) and c.get_last_error() != 1168:
        raise c.WinError(c.get_last_error())
else:
    raise ValueError("Unsupported operation")
