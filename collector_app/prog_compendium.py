"""故事图鉴。物种编号与游戏语言表的同名项目逐一对应。"""
from functools import lru_cache
import json
from pathlib import Path
from struct import unpack_from

from prog_struct import RecordReader


@lru_cache(maxsize=1)
def identities():
    return json.loads((Path(__file__).parent / "data/compendium_ids.json").read_text("utf-8"))


@lru_cache(maxsize=1)
def coat_catalog():
    return json.loads((Path(__file__).parent / "data/horse_coats.json").read_text("utf-8"))


def ridden_coats(frame, data, address):
    count, capacity = unpack_from(">HH", data, address+8)
    if count > capacity:
        raise ValueError("马匹花色记录长度无效")
    if not count:
        return set()
    kind, base, offset, _ = frame.pointer(data, address, count*4)
    if kind != 6 or offset % 4:
        raise ValueError("马匹花色编号数组无效")
    return set(unpack_from(f">{count}I", data, base))


def read_compendium(save):
    reader = RecordReader(save)
    root, = reader.records("CSaveCompendium", {"compendiumArrays": (12, 0)})
    frame = root["_frame"]
    fields = {f"{key.lower()}Items": (13, 0) for key in identities()}
    offsets = reader.offsets(frame, "CSaveCompendium__ArraysOfSavedData", fields)
    checks, counts, details = {}, {}, []
    flags = {"Animal": "wasDiscovered", "Weapon": "hasOwned", "Equipment": "owned",
             "Herb": "wasObserved", "Fish": "wasObserved", "Horse": "wasObserved"}
    for kind, id_map in identities().items():
        specs = {"name": (11, 7)}
        if kind in flags:
            specs[flags[kind]] = (0, 0)
        if kind == "Animal":
            specs["wasObserved"] = (0, 0)
        if kind == "Fish":
            specs["lures"] = (13, 0)
        if kind == "Horse":
            specs["highestBondingLevel"] = (6, 0)
            specs.update(dict.fromkeys(("commonCoatsRode", "uncommonCoatsRode"), (13, 0)))
        if kind == "Gang":
            specs.update(dict.fromkeys(("ambushesSurvived", "uniqueEncounters", "bountiesCaptured", "gangMembersKilled"), (6, 0)))
            specs.update(dict.fromkeys(("campsFound", "hideoutsFound"), (13, 0)))
        address = root["compendiumArrays"] + offsets[f"{kind.lower()}Items"]
        rows = list(reader.array(frame, address, "CSaveCompendium__Item" + kind, specs))
        if len({r["name"] for r in rows}) != len(rows):
            raise ValueError("图鉴内有重复的物品编号")
        if kind in flags:
            counts[kind] = sum(row[flags[kind]] for row in rows)
        if kind == "Animal":
            counts["AnimalStudied"] = sum(r["wasObserved"] for r in rows)
        if kind == "Horse":
            counts["Bond"] = max((r["highestBondingLevel"] for r in rows), default=0)
        if kind == "Gang":
            counts["Gang"] = None
            counts["GangConfirmed"] = 0
        for row in rows:
            if kind == "Weapon" and row["name"] == 0x8aa22243:
                # 联动石斧有独立的游戏图鉴历史，但不占网站的 63 个常规武器编号。
                counts["StoneHatchetOwned"] = bool(row["hasOwned"])
            sid = id_map.get(f'{row["name"]:08X}')
            if sid is None:
                continue
            detail = {"id": sid}
            if kind in flags:
                checks[sid] = bool(row[flags[kind]])
            if kind == "Animal":
                detail.update(studied=bool(row["wasObserved"]), discovered=checks[sid])
            if kind == "Fish":
                context = {"numCaught": (6, 0)}
                detail["caught"] = sum(r["numCaught"] for r in reader.array(frame, row["lures"], "CSaveCompendium__ItemFishLure", context))
            if kind == "Horse":
                detail["bond"] = row["highestBondingLevel"]
                models = ridden_coats(frame, save.data, row["commonCoatsRode"]) | ridden_coats(frame, save.data, row["uncommonCoatsRode"])
                detail["coats"] = {coat: any(int(m, 16) in models for m in ids) for coat, ids in coat_catalog()[sid].items()}
            if kind == "Gang":
                # 游戏菜单要求「遭遇」敌对帮派。亲历交战可证实，单独发现营地不作判断。
                detail["history"] = any(row[k] for k in ("ambushesSurvived", "uniqueEncounters", "bountiesCaptured", "gangMembersKilled")) or any(
                    unpack_from(">H", save.data, row[k] + 8)[0] for k in ("campsFound", "hideoutsFound"))
                if any(row[k] for k in ("ambushesSurvived", "uniqueEncounters", "bountiesCaptured", "gangMembersKilled")):
                    checks[sid] = True
                    counts["GangConfirmed"] += 1
            details.append(detail)
    if counts["GangConfirmed"] == 6:
        counts["Gang"] = 6
    return checks, counts, details
