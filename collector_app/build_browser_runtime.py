"""将桌面浏览器、进程间锁和本地 Python 服务写入同一个安装包。"""
from importlib.metadata import distribution
from pathlib import Path
import re
import shutil


_VC_LIBRARIES = {
    "msvcp140.dll", "msvcp140_1.dll", "vcruntime140.dll", "vcruntime140_1.dll",
}
_PYSIDE = _VC_LIBRARIES | {"qtcore.pyd", "qt6core.dll", "pyside6.abi3.dll"}
_SHIBOKEN = _VC_LIBRARIES | {"shiboken.pyd", "shiboken6.abi3.dll"}
_PYTHON_RUNTIME = _VC_LIBRARIES | {"base_library.zip", "ucrtbase.dll"}


def _service_file(relative):
    parts = tuple(p.lower() for p in relative.parts)
    if parts[0] == "crypto":
        return True
    if len(parts) == 2 and parts[0] in ("pyside6", "shiboken6"):
        return parts[1] in (_PYSIDE if parts[0] == "pyside6" else _SHIBOKEN)
    if len(parts) != 1:
        return False
    name = parts[0]
    return (name in _PYTHON_RUNTIME
            or name.endswith(".pyd") and not name.startswith(("qt", "pyside", "shiboken"))
            or re.fullmatch(r"(?:api-ms-win-[\w-]+|python\d+t?|lib(?:ffi|crypto|ssl)-[\w.-]+)\.dll", name)
            is not None)


def _write_binding_notices(bundle):
    # PyInstaller 的冻结目录不含 wheel 许可，使用冻结服务所用的构建环境。
    for package in ("PySide6_Essentials", "shiboken6"):
        dist = distribution(package)
        declared = dist.metadata.get_all("License-File", [])
        destination = f"backend/licenses/{package}/"
        metadata = next(p for p in dist.files if p.name == "METADATA" and p.parent.name.endswith(".dist-info"))
        bundle.write(dist.locate_file(metadata), destination + "METADATA")
        for name in declared:
            member = metadata.parent / "licenses" / name
            bundle.write(dist.locate_file(member), destination + name)


def brand_browser_exe(original, destination, icon_file):
    from PyInstaller.utils.win32.icon import IconFile, LOAD_LIBRARY_AS_DATAFILE, RT_GROUP_ICON, RT_ICON, win32api
    from PyInstaller.utils.win32.versioninfo import StringStruct, VSVersionInfo

    # 替换 Windows 实际选用的主图标组，沿用其语言，避免系统仍读取英文版 Electron 图标。
    with original.open("rb") as source, destination.open("xb") as output:
        shutil.copyfileobj(source, output)
    module = win32api.LoadLibraryEx(str(destination), 0, LOAD_LIBRARY_AS_DATAFILE)
    try:
        group = win32api.EnumResourceNames(module, RT_GROUP_ICON)[0]
        languages = win32api.EnumResourceLanguages(module, RT_GROUP_ICON, group)
        ids = win32api.EnumResourceNames(module, RT_ICON)
        first_id = max(n for n in ids if isinstance(n, int)) + 1
        # Windows 任务管理器和文件属性使用 PE 版本资源里的产品名。
        versions = []
        for name in win32api.EnumResourceNames(module, 16):
            for language in win32api.EnumResourceLanguages(module, 16, name):
                info = VSVersionInfo()
                info.fromRaw(win32api.LoadResource(module, 16, name, language))
                for block in info.kids:
                    if block.name != "StringFileInfo":
                        continue
                    for table in block.kids:
                        fields = {field.name: field for field in table.kids}
                        fields["ProductName"].val = fields["FileDescription"].val = "RDR2 亡命手记"
                        fields["InternalName"].val = fields["OriginalFilename"].val = "RDR2Collector.exe"
                        if "Comments" in fields:
                            fields["Comments"].val = "RDR2 Outlaw Journal"
                        else:
                            table.kids.append(StringStruct("Comments", "RDR2 Outlaw Journal"))
                versions.append((name, language, info.toRaw()))
    finally:
        win32api.FreeLibrary(module)
    icon = IconFile(icon_file)
    descriptor = icon.grp_icon_dir() + icon.grp_icondir_entries(first_id)
    update = win32api.BeginUpdateResource(str(destination), False)
    try:
        for name, language, data in versions:
            win32api.UpdateResource(update, 16, name, data, language)
        for language in languages:
            win32api.UpdateResource(update, RT_GROUP_ICON, group, descriptor, language)
            for offset, data in enumerate(icon.images):
                win32api.UpdateResource(update, RT_ICON, first_id + offset, data, language)
    except BaseException:
        win32api.EndUpdateResource(update, True)
        raise
    win32api.EndUpdateResource(update, False)


def write_browser_runtime(bundle, electron_root, service_root, source, branded_exe):
    electron = Path(electron_root)
    service = Path(service_root)
    app = Path(source) / "electron"
    required = [
        electron / "electron.exe", electron / "LICENSE", electron / "LICENSES.chromium.html",
        electron / "locales/en-US.pak", electron / "locales/zh-CN.pak", app / "package.json", app / "collector.ico",
        service / "RDR2Collector.exe", service / "_internal/base_library.zip",
        service / "_internal/PySide6/QtCore.pyd", service / "_internal/PySide6/Qt6Core.dll",
        service / "_internal/PySide6/pyside6.abi3.dll", service / "_internal/shiboken6/Shiboken.pyd",
        service / "_internal/shiboken6/shiboken6.abi3.dll",
    ]
    for path in required:
        if not path.is_file():
            raise FileNotFoundError(path)
    brand_browser_exe(electron / "electron.exe", branded_exe, app / "collector.ico")
    for path in sorted(electron.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(electron).as_posix()
        if rel == "resources/default_app.asar":
            continue
        if rel.startswith("locales/") and rel not in ("locales/en-US.pak", "locales/zh-CN.pak"):
            continue
        if rel == "electron.exe":
            bundle.write(branded_exe, "RDR2Collector.exe")
        else:
            bundle.write(path, rel)
    for path in sorted(app.rglob("*")):
        if path.is_file():
            bundle.write(path, "resources/app/" + path.relative_to(app).as_posix())
    bundle.write(service / "RDR2Collector.exe", "backend/RDR2Service.exe")
    internal = service / "_internal"
    for path in sorted(internal.rglob("*")):
        rel = path.relative_to(internal)
        if path.is_file() and _service_file(rel):
            bundle.write(path, "backend/_internal/" + rel.as_posix())
    _write_binding_notices(bundle)
