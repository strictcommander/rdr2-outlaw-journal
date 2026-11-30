"""将已冻结的运行环境、应用与离线地图制作成 Windows 安装包。"""
import argparse
from datetime import datetime
import os
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

from build_browser_runtime import write_browser_runtime


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("runtime", type=Path)
    parser.add_argument("work", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--electron", type=Path, required=True)
    args = parser.parse_args()
    source = Path(__file__).resolve().parent
    runtime = args.runtime.resolve()
    args.work.mkdir(parents=True, exist_ok=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    if args.output.exists():
        raise FileExistsError(args.output)
    compiler = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    version = args.work / "version.cs"
    version.write_text('[assembly: System.Reflection.AssemblyVersion("1.0.' + datetime.now().strftime("%m%d") +
                       '.' + datetime.now().strftime("%H%M") + '")]\n', encoding="utf-8-sig")
    helper = args.work / "RDR2SetupHelper.exe"
    common = [str(compiler), "/nologo", "/target:winexe", "/optimize+", "/platform:x64", "/utf8output",
              f"/win32icon:{source / 'electron/collector.ico'}",
              "/r:System.Windows.Forms.dll", "/r:System.Drawing.dll", "/r:Microsoft.CSharp.dll",
              "/r:System.IO.Compression.dll", "/r:System.IO.Compression.FileSystem.dll"]
    code = [str(source / "installer.cs"), str(version)]
    subprocess.run(common + [f"/out:{helper}"] + code, check=True)
    if not (runtime / "RDR2Collector.exe").is_file():
        raise ValueError("缺少运行环境")
    archive = args.work / "payload.zip"
    with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=3) as bundle:
        write_browser_runtime(bundle, args.electron.resolve(), runtime, source, args.work / "RDR2Collector.exe")
        bundle.write(helper, helper.name)
        app = list(source.glob("*.py")) + list((source / "web").rglob("*")) + list((source / "data").rglob("*"))
        for path in sorted(p for p in app if p.is_file() and p.name not in {"build_browser_runtime.py","build_installer.py","runtime_entry.py","verify_app.py","check_photo_station.py"}):
            fmt = ZIP_STORED if path.suffix.lower() in (".jpg", ".jpeg", ".webp", ".png", ".woff2") else ZIP_DEFLATED
            bundle.write(path, "backend/_internal/collector/" + path.relative_to(source).as_posix(), compress_type=fmt)
    subprocess.run(common + [f"/out:{args.output}", f"/resource:{archive},payload.zip"] + code, check=True)
    print(f"安装包 {args.output} ({args.output.stat().st_size / 1048576:.1f} MiB)")


if __name__ == "__main__":
    main()
