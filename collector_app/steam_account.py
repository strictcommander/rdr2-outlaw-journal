"""读取 Steam 客户端保存的成就定义与本账号的解锁记录。"""
from datetime import datetime
from io import BytesIO
import json
from pathlib import Path
import struct
import winreg


def read_keyvalues(path):
    stream = BytesIO(path.read_bytes())

    def read_exact(length):
        data = stream.read(length)
        if len(data) != length:
            raise ValueError("Steam 记录不完整")
        return data

    def string():
        value = bytearray()
        while (character := read_exact(1)) != b"\0":
            value.extend(character)
        return value.decode("utf-8")

    def tree(depth):
        if depth > 30:
            raise ValueError("Steam 记录嵌套过深")
        node = {}
        while True:
            kind = stream.read(1)
            if kind == b"\x08" or (not kind and not depth):
                return node
            if not kind:
                raise ValueError("Steam 记录已截断")
            key = string()
            if kind == b"\0":
                value = tree(depth + 1)
            elif kind == b"\x01":
                value = string()
            elif kind in (b"\x02", b"\x03", b"\x07"):
                fmt = {b"\x02": "<I", b"\x03": "<f", b"\x07": "<Q"}[kind]
                value, = struct.unpack(fmt, read_exact(struct.calcsize(fmt)))
            else:
                raise ValueError("无法识别 Steam 成就文件格式")
            node[key] = value
    return tree(0)


def cache_dir():
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as entry:
        return Path(winreg.QueryValueEx(entry, "SteamPath")[0]) / "appcache/stats"


def accounts():
    try:
        return sorted(p.stem.split("_")[1] for p in cache_dir().glob("UserGameStats_*_1174180.bin")
                      if p.stem.split("_")[1].isdigit())
    except OSError:
        return []


def read_steam(account=None):
    catalog = json.loads((Path(__file__).parent / "data/steam_catalog.json").read_text("utf-8"))
    rows = [dict(row, unlocked=None, unlockTime=None) for row in catalog]
    result = dict(available=False, account=account, updated=None, achievements=rows, total=len(rows), unlocked=None)
    try:
        base = cache_dir()
        candidates = accounts()
        if account is None and len(candidates) == 1:
            account = candidates[0]
        if account not in candidates:
            result["error"] = "请选择要查看的 Steam 账号" if candidates else "此机没有本游戏的 Steam 账号成就记录"
            return result
        file = base / f"UserGameStats_{account}_1174180.bin"
        before = file.stat()
        cache = read_keyvalues(file)["cache"]
        schema = read_keyvalues(base / "UserGameStatsSchema_1174180.bin")["1174180"]["stats"]
        observed = {}
        for group_id, group in schema.items():
            if "bits" not in group:
                continue
            saved = cache.get(group_id, {})
            for bit, definition in group["bits"].items():
                key = definition["name"]
                if key in observed:
                    raise ValueError("Steam 成就编号重复")
                unlocked = bool(saved.get("data", 0) & (1 << int(bit)))
                timestamp = saved.get("AchievementTimes", {}).get(bit)
                unlock_time = datetime.fromtimestamp(timestamp).astimezone().isoformat(timespec="seconds") if unlocked and timestamp else None
                observed[key] = (unlocked, unlock_time)
        if set(observed) != {r["id"] for r in rows}:
            raise ValueError("当前 Steam 成就定义与内置目录不一致")
        after = file.stat()
        if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
            raise ValueError("Steam 正在写入成就，稍后请重新更新")
        for row in rows:
            row["unlocked"], row["unlockTime"] = observed[row["id"]]
        result.update(available=True, account=account, unlocked=sum(r["unlocked"] for r in rows),
                      updated=datetime.fromtimestamp(after.st_mtime).astimezone().isoformat(timespec="seconds"))
    except (OSError, ValueError, KeyError, OverflowError, struct.error) as err:
        result["error"] = f"读取 Steam 成就失败：{err}"
    return result
