"""独立桌面运行环境入口，业务模块随同一安装包发布。"""
import ctypes
from pathlib import Path
import sys

if __name__ == "__main__":
    try:
        import importlib
        app_dir = Path(sys._MEIPASS) / "collector"
        sys.path.insert(0, str(app_dir))
        importlib.import_module("desktop").main()
    except Exception as err:
        if "--serve" in sys.argv:
            raise
        ctypes.windll.user32.MessageBoxW(None, str(err), "RDR2 亡命手记未能启动", 0x10)
        sys.exit(1)
