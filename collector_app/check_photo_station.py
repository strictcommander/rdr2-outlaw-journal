"""在独立 Windows 窗口站中运行照片剪贴板测试。每个窗口站有自己的系统剪贴板。"""

import ctypes as C
from ctypes import wintypes as W
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import uuid


def winfunc(dll, name, result, *args):
    function = getattr(dll, name)
    function.argtypes, function.restype = args, result
    return function


def checked(value):
    if not value:
        raise C.WinError(C.get_last_error())
    return value


class StartupInfo(C.Structure):
    _fields_ = [
        ("cb", W.DWORD), ("reserved", W.LPWSTR), ("desktop", W.LPWSTR), ("title", W.LPWSTR),
        ("position_size_fill_flags", W.DWORD * 8), ("show", W.WORD), ("reserved_bytes", W.WORD),
        ("reserved_pointer", W.LPVOID), ("stdin", W.HANDLE), ("stdout", W.HANDLE), ("stderr", W.HANDLE),
    ]


class ProcInfo(C.Structure):
    _fields_ = [("process", W.HANDLE), ("thread", W.HANDLE), ("pid", W.DWORD), ("tid", W.DWORD)]


def main(electron, script, photo, directory):
    directory = Path(directory)
    user = C.WinDLL("user32", use_last_error=True)
    kernel = C.WinDLL("kernel32", use_last_error=True)
    create_station = winfunc(user, "CreateWindowStationW", W.HANDLE, W.LPCWSTR, W.DWORD, W.DWORD, W.LPVOID)
    set_station = winfunc(user, "SetProcessWindowStation", W.BOOL, W.HANDLE)
    get_station = winfunc(user, "GetProcessWindowStation", W.HANDLE)
    create_desktop = winfunc(user, "CreateDesktopW", W.HANDLE, W.LPCWSTR, W.LPCWSTR, W.LPVOID, W.DWORD, W.DWORD, W.LPVOID)
    close_desktop = winfunc(user, "CloseDesktop", W.BOOL, W.HANDLE)
    close_station = winfunc(user, "CloseWindowStation", W.BOOL, W.HANDLE)
    create_process = winfunc(kernel, "CreateProcessW", W.BOOL, W.LPCWSTR, W.LPWSTR, W.LPVOID, W.LPVOID,
                             W.BOOL, W.DWORD, W.LPVOID, W.LPCWSTR, C.POINTER(StartupInfo), C.POINTER(ProcInfo))
    wait = winfunc(kernel, "WaitForSingleObject", W.DWORD, W.HANDLE, W.DWORD)
    exit_code = winfunc(kernel, "GetExitCodeProcess", W.BOOL, W.HANDLE, C.POINTER(W.DWORD))
    close_handle = winfunc(kernel, "CloseHandle", W.BOOL, W.HANDLE)
    terminate = winfunc(kernel, "TerminateProcess", W.BOOL, W.HANDLE, W.UINT)
    get_pid = winfunc(user, "GetWindowThreadProcessId", W.DWORD, W.HWND, C.POINTER(W.DWORD))
    enumproc = C.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)
    enum_windows = winfunc(user, "EnumDesktopWindows", W.BOOL, W.HANDLE, enumproc, W.LPARAM)

    original = checked(get_station())
    # Windows 为普通用户按登录会话分配独立的非交互窗口站，键盘和鼠标始终留在 WinSta0。
    user_info = winfunc(user, "GetUserObjectInformationW", W.BOOL, W.HANDLE, C.c_int, W.LPVOID, W.DWORD, C.POINTER(W.DWORD))
    def station_name(handle):
        text, needed = C.create_unicode_buffer(256), W.DWORD()
        checked(user_info(handle, 2, text, C.sizeof(text), C.byref(needed)))
        return text.value

    station = checked(create_station(None, 0, 0x000F037F, None))
    desktop = None
    child = ProcInfo()
    try:
        name = station_name(station)
        if name == station_name(original) or not name.startswith("Service-"):
            raise RuntimeError("无法确认独立的非交互剪贴板")
        checked(set_station(station))
        checked(user.OpenClipboard(None))
        try:
            if user.CountClipboardFormats():
                raise RuntimeError("非交互窗口站的剪贴板已有内容，测试没有写入")
        finally:
            checked(user.CloseClipboard())
        desktop_name = "RDR2Photo-" + uuid.uuid4().hex
        desktop = checked(create_desktop(desktop_name, None, None, 0, 0x000F01FF, None))
        os.environ.update(RDR2_QA_PHOTO=photo, RDR2_QA_STATION=name, RDR2_QA_RESULT=str(directory))
        os.environ.pop("ELECTRON_RUN_AS_NODE", None)
        start = StartupInfo(cb=C.sizeof(StartupInfo), desktop=name + "\\" + desktop_name)
        command = C.create_unicode_buffer(subprocess.list2cmdline([electron, "--user-data-dir=" + str(directory / "profile"), script]))
        checked(create_process(electron, command, None, None, False, 0x08000000, None, None, C.byref(start), C.byref(child)))
        close_handle(child.thread)
        # 只有在独立桌面枚举到这个 Electron 进程的实际窗口，才允许它进行任何剪贴板写入。
        @enumproc
        def is_own_window(hwnd, _):
            pid = W.DWORD()
            get_pid(hwnd, C.byref(pid))
            if pid.value == child.pid and hwnd == int(request["hwnd"]):
                found.append(hwnd)
            return True

        deadline = time.monotonic() + 55
        authorized = False
        checked_bitmap = False
        while wait(child.process, 60) == 258:
            if time.monotonic() >= deadline:
                terminate(child.process, 2)
                raise RuntimeError("独立窗口站的照片测试超时")
            if authorized and not checked_bitmap and (directory / "copied").is_file():
                # CF_DIB / CF_DIBV5 是 Windows 原生绘图和文档程序可粘贴的位图格式。
                if user.IsClipboardFormatAvailable(8) or user.IsClipboardFormatAvailable(17):
                    (directory / "bitmap").touch()
                    checked_bitmap = True
            if authorized or not (directory / "window.json").is_file():
                continue
            request = json.loads((directory / "window.json").read_text(encoding="utf-8"))
            found = []
            checked(enum_windows(desktop, is_own_window, 0))
            if found:
                ack = directory / "authorized.tmp"
                ack.write_text(request["nonce"], encoding="ascii")
                ack.rename(directory / "authorized")
                authorized = True
        status = W.DWORD()
        checked(exit_code(child.process, C.byref(status)))
        report = directory / "result.json"
        if not report.is_file():
            raise RuntimeError(f"Electron 提前退出 ({status.value})，诊断文件夹：{directory}")
        result = json.loads(report.read_text(encoding="utf-8"))
        if status.value or not authorized or not checked_bitmap or not result["ok"]:
            raise RuntimeError(result.get("error", "未在独立窗口站完成测试"))
        print(result["message"])
    finally:
        if child.process:
            if wait(child.process, 0) == 258:
                terminate(child.process, 2)
                wait(child.process, 3000)
            close_handle(child.process)
        if desktop:
            close_desktop(desktop)
        checked(set_station(original))
        close_station(station)


if __name__ == "__main__":
    main(*sys.argv[1:])
