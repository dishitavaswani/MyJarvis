# Local, title-only inventory and one non-activating resize per approved step.
import ctypes as c
from ctypes import wintypes as w
import json
import sys

user = c.WinDLL('user32', use_last_error=True)
user.SetProcessDpiAwarenessContext(c.c_void_p(-4))
callback = c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)


def describe(hwnd):
    h = w.HWND(hwnd)
    if (not user.IsWindowVisible(h) or user.GetWindow(h, 4)
            or user.IsIconic(h) or user.IsZoomed(h)
            or not user.GetWindowLongW(h, -16) & 0x40000
            or user.GetWindowLongW(h, -20) & 0x80):
        return None
    title = c.create_unicode_buffer(513)
    if not 0 < user.GetWindowTextW(h, title, len(title)) < 512:
        return None
    pid = w.DWORD()
    thread = user.GetWindowThreadProcessId(h, c.byref(pid))
    rect = w.RECT()
    if not thread or not user.GetWindowRect(h, c.byref(rect)):
        return None
    return dict(hwnd=hwnd, pid=pid.value, thread=thread, title=title.value,
                bounds=[rect.left, rect.top, rect.right, rect.bottom])


def inventory(exclude):
    items = []

    @callback
    def visit(hwnd, _):
        if hwnd != exclude:
            item = describe(hwnd)
            if item:
                items.append(item)
        return True

    if not user.EnumWindows(visit, 0):
        raise OSError()
    return items


def move(item, side):
    area = w.RECT()
    if not user.SystemParametersInfoW(48, 0, c.byref(area), 0):
        raise OSError()
    width = (area.right - area.left) // 2
    left = area.left + (width if side == 'right' else 0)
    hwnd = item['hwnd']
    if side not in ('left', 'right') or describe(hwnd) != item:
        raise ValueError('Window changed')
    if not user.SetWindowPos(w.HWND(hwnd), None, left, area.top, width,
                             area.bottom - area.top, 0x14):
        raise OSError()
    after = describe(hwnd)
    return bool(after and after['bounds'] == [left, area.top, left + width, area.bottom])


request = json.load(sys.stdin.buffer)
print(json.dumps(inventory(request['exclude']) if 'exclude' in request
                 else move(request['item'], request['side'])))
