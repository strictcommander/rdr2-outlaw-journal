"""保存每个槽位的读档快照和玩家勾选。游戏原件始终只读。"""
from copy import deepcopy
from datetime import datetime
import ctypes
import json
import os
from pathlib import Path
import re
import unicodedata
from tempfile import NamedTemporaryFile
from threading import RLock

from steam_account import accounts, read_steam


SECTIONS = ("checks", "compendium", "achievements")


def now():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def documents():
    buffer = ctypes.create_unicode_buffer(32768)
    if ctypes.windll.shell32.SHGetFolderPathW(None, 5, None, 0, buffer) == 0:
        return Path(buffer.value)
    raise OSError("无法定位 Windows 文档目录")


def save_title(header):
    # 游戏在本地化任务名里使用不换行空格等排版空格，应保留这些分隔符。
    title = header[4:0x100].decode("utf-16-le", errors="replace").split("\0", 1)[0].strip()
    if "\ufffd" in title or any(not char.isprintable() and unicodedata.category(char) != "Zs" for char in title):
        return ""
    return title


def list_saves():
    root = documents() / "Rockstar Games/Red Dead Redemption 2/Profiles"
    slots = []
    for file in root.glob("*/SRDR*"):
        if not file.is_file() or not re.fullmatch(r"SRDR\d+", file.name, re.I):
            continue
        info = file.stat()
        with file.open("rb") as stream:
            header = stream.read(0x110)
        title = save_title(header)
        slots.append(dict(path=str(file), name=file.name, profile=file.parent.name, size=info.st_size,
            title=title, mtime=datetime.fromtimestamp(info.st_mtime).astimezone().isoformat(timespec="seconds")))
    return dict(saves=sorted(slots, key=lambda s: s["mtime"], reverse=True), steamAccounts=accounts())


def stamp(path):
    data = path.stat()
    return (data.st_size, data.st_mtime_ns, data.st_ino)


def read_snapshot(path, account):
    from achievements_story import attach_story
    from progress import read_progress
    from save_reader import read_save
    from trapper import read_pearson, read_trapper
    mark = stamp(path)
    save = read_save(path)
    result = dict(progress=read_progress(save), trapper=read_trapper(save), steam=read_steam(account))
    result["pearson"] = read_pearson(save, result["progress"]["checks"])
    attach_story(save, result["progress"], result["steam"])
    if stamp(path) != mark:
        raise ValueError("读取时游戏正在保存。等保存结束后再点更新。")
    return result, mark


def auto_values(snap):
    checks = dict(snap.get("progress", {}).get("checks", {}))
    locations = snap.get("progress", {}).get("details", {}).get("fence", {}).get("locations", {})
    checks.update({key: value for key, value in locations.items() if value is not None})
    trap = snap.get("trapper", {})
    items = {row["id"]: row["owned"] for row in trap.get("items", [])}
    checks.update(items)
    checks.update({row["id"]: row["owned"] for row in snap.get("pearson", {}).get("items", [])})
    for group in trap.get("groups", []):
        if group["items"]:
            checks[group["id"]] = all(items[i] for i in group["items"])
    compendium = dict(snap.get("progress", {}).get("compendium", {}))
    for row in snap.get("progress", {}).get("details", {}).get("compendium", []):
        compendium.update(row.get("coats", {}))
    return {"checks": checks, "compendium": compendium,
            "achievements": {r["id"]: r["unlocked"] for r in snap.get("steam", {}).get("achievements", []) if r["unlocked"] is not None}}


def sections():
    return {name: {} for name in SECTIONS}


def slot_record():
    return dict(snapshot={}, updated=None, manual=sections(), notes=sections(), accepted=sections())


class Library:
    def __init__(self, directory, reader=read_snapshot):
        self.file = Path(directory) / "progress.json"
        self.reader = reader
        self.lock = RLock()
        self.pending = None
        self.data = dict(version=1, current="", slots={}, steamAccount=None)
        if self.file.exists():
            self.data = json.loads(self.file.read_text("utf-8"))
            if self.data.get("version") != 1 or not isinstance(self.data.get("slots"), dict):
                raise ValueError("个人进度文件版本无法识别")

    def persist(self, data):
        self.file.parent.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.file.parent,
                                prefix=".progress-", suffix=".tmp", delete=False) as stream:
            json.dump(data, stream, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(stream.name, self.file)
        self.data = data

    def state(self):
        path = self.data["current"]
        slot = self.data["slots"].get(path, slot_record())
        snap = slot["snapshot"]
        effective = auto_values(snap)
        manual = deepcopy(slot["manual"])
        online = self.data.get("accountManual", {}).get(snap.get("steam", {}).get("account") or "", {})
        manual["achievements"] = online.get("manual", {})
        for k in SECTIONS:
            effective[k].update(manual[k])
        return dict(path=path, snapshot=snap, effective=effective, manual=manual,
                    notes=slot["notes"], updated=slot["updated"],
                    pendingPath=self.pending["path"] if self.pending else None,
                    conflicts=self.pending["diffs"] if self.pending else [])

    def verify_target(self, path):
        if not self.data["current"] or (path and self.data["current"] != path):
            raise ValueError("当前存档已改变，请重新选择存档")
        if self.pending:
            raise ValueError("请先处理本次更新中的差异")

    def refresh(self, path, account=None):
        if self.pending:
            raise ValueError("请先处理或取消上次更新")
        if not path:
            raise ValueError("请先选择存档")
        file = Path(path).resolve(strict=True)
        if not file.is_file() or file.stat().st_size > 32 * 1024 * 1024:
            raise ValueError("请选择 PC 故事模式的 SRDR 存档文件")
        normalized = next((old for old in self.data["slots"] if os.path.normcase(old)==os.path.normcase(str(file))), str(file))
        account = account or self.data.get("steamAccount")
        snap, mark = self.reader(file, account)
        slot = self.data["slots"].get(normalized, slot_record())
        auto = auto_values(snap)
        account_record = self.data.get("accountManual", {}).get(snap["steam"].get("account") or "", {})
        diffs = []
        for section in SECTIONS:
            manual = account_record.get("manual", {}) if section == "achievements" else slot["manual"][section]
            accepted = account_record.get("accepted", {}) if section == "achievements" else slot["accepted"][section]
            for key, value in manual.items():
                observed = auto[section].get(key)
                if observed is not None and observed != value and accepted.get(key) != observed:
                    diffs.append(dict(key=f"{section}:{key}", section=section, id=key, manual=value, auto=observed))
        if diffs:
            # 重新打开选中的原档，只把有分歧的条目拿来二次比对。
            second, other_mark = self.reader(file, account)
            checked = auto_values(second)
            if other_mark != mark or any(checked[d["section"]].get(d["id"]) != d["auto"] for d in diffs):
                raise ValueError("两次读取的结果不同，等游戏和 Steam 保存结束后再更新")
            snap = second
        self.pending = dict(path=normalized, snapshot=snap, mark=mark, diffs=diffs)
        if diffs:
            return self.state()
        try:
            return self.resolve({})
        except (OSError, ValueError):
            self.pending = None
            raise

    def resolve(self, choices):
        if self.pending is None:
            raise ValueError("没有等待处理的更新")
        change = self.pending
        if set(choices) != {d["key"] for d in change["diffs"]} or any(v not in ("manual", "auto") for v in choices.values()):
            raise ValueError("请为每个有差异的条目选择要保留的结果")
        if stamp(Path(change["path"])) != change["mark"]:
            self.pending = None
            raise ValueError("确认期间存档又有变化，请重新更新")
        data = deepcopy(self.data)
        record = data["slots"].setdefault(change["path"], slot_record())
        account = change["snapshot"]["steam"].get("account") or ""
        saved = data.setdefault("accountManual", {}).setdefault(account, {"manual": {}, "accepted": {}})
        for d in change["diffs"]:
            s, key = d["section"], d["id"]
            manual, accepted = (saved["manual"], saved["accepted"]) if s == "achievements" else (record["manual"][s], record["accepted"][s])
            if choices[d["key"]] == "auto":
                manual.pop(key, None)
                accepted.pop(key, None)
            else:
                accepted[key] = d["auto"]
        auto = auto_values(change["snapshot"])
        for s in SECTIONS:
            accepted = saved["accepted"] if s == "achievements" else record["accepted"][s]
            for key in list(accepted):
                if key in auto[s] and accepted[key] != auto[s][key]:
                    accepted.pop(key)
        record.update(snapshot=change["snapshot"], updated=now())
        data["current"] = change["path"]
        if account:
            data["steamAccount"] = account
        self.persist(data)
        self.pending = None
        return self.state()

    def cancel(self):
        self.pending = None
        return self.state()

    def edit(self, body, note=False):
        self.verify_target(body.get("path"))
        data = deepcopy(self.data)
        record = data["slots"][data["current"]]
        changes = body.get("changes", [body])
        if not isinstance(changes, list) or len(changes) > 5000:
            raise ValueError("无效的编辑内容")
        for row in changes:
            section, key, value = row["section"], row["id"], row["value"]
            if section not in SECTIONS or not isinstance(key, str) or not re.fullmatch(r"[\w.:-]{1,120}", key):
                raise ValueError("无法识别这个条目")
            if note:
                if not isinstance(value, str) or len(value) > 20000:
                    raise ValueError("备注过长")
                record["notes"][section][key] = value
                continue
            if not isinstance(value, bool):
                raise ValueError("无效的勾选状态")
            if section == "achievements":
                account = record["snapshot"]["steam"].get("account") or ""
                owner = data.setdefault("accountManual", {}).setdefault(account, {"manual": {}, "accepted": {}})
                manual, accepted = owner["manual"], owner["accepted"]
            else:
                manual, accepted = record["manual"][section], record["accepted"][section]
            manual[key] = value
            accepted.pop(key, None)
        self.persist(data)
        return self.state()
