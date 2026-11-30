"""把故事存档的条件进度挂到 Steam 成就目录；账号解锁字段由 Steam 提供。"""
from prog_goals import saved_goals

from prog_rules import statistics
from prog_struct import RecordReader, name_id
from save_reader import SaveError


# 按 Steam 的 Achievement1..34 编号列出游戏 SP_ACHIEVEMENTS 的独立目标。
_GOALS = (
    "CHP1 WNT2 CHP2 CHP3 CHP4 CHP5 DST5 FIN1 BE22 ENDLESS LEND_HAND BESTWEST "
    "GOLDRUSH FWB MINIGAMES B_AND_E RCKPT FROM_RICH TO_POOR UPGRADE_C HONOR RC "
    "BOUNTY COLLECT RESPECT COMP_REQS ART CRAFT SKIN ZOOLOGIST FISH UPGR_W BEAR MP_BONDING"
).split()
_MISSION_TITLES = (0x67A1C1AB, 0x977E26BC, 0x17C79180, 0x7ABAD751, 0x647CFAA3,
                   0x6E9EFBB6, 0x3CD6BF5C, 0xEF83412D, 0x74FCD4AF, 0xDE291E79)
_TARGETS = {"GOLDRUSH": (70, "块任务金牌"), "MINIGAMES": (4, "种小游戏"),
            "B_AND_E": (4, "处农庄藏匿物"), "RC": (10, "条陌生人任务线"), "BEAR": (18, "次遇袭后击杀")}
_DOLLARS = {"FROM_RICH": 250, "TO_POOR": 250, "UPGRADE_C": 5000}
_CAMPS = {name_id("ACH_FWB_" + code): place for code, place in
          (("HOVERLOOK", "马掌望台"), ("CLEMENS", "克莱蒙斯据点"), ("SHADY", "谢迪贝莱"))}
def _read_goals(reader):
    roots = [r for r in reader.records("CSaveChallengeWithGoals", {"name": (11, 11), "savedGoalData": (13, 0)})
             if r["name"] == name_id("SP_ACHIEVEMENTS")]
    if len(roots) != 1:
        return {}
    goals = saved_goals(reader, roots[0])
    if not goals:
        raise SaveError("故事成就目录为空")
    return goals


def _mission_history(reader):
    roots = list(reader.records(0x8ABD2499, {"missions": (13, 0)}))
    if len(roots) != 1:
        return None
    root = roots[0]
    rows = reader.array(root["_frame"], root["missions"], 0x03A83D72,
                        {"name": (11, 7), "rating": (14, 1)})
    # 游戏的历史记录区分已完成、铜牌、银牌和金牌。
    return {r["name"] for r in rows if r["rating"] in (2, 3, 4, 5)}


def _message(index, key, goal, history, progress, stats, bounty):
    complete, leaves, _ = goal
    if complete:
        return "本档成就目标已完成"
    details = progress.get("details", {})
    counts = details.get("counts", {})
    sources = {a for a, _, v in leaves if v > 0}
    score = leaves[0][2] if len(leaves) == 1 else None
    if index <= 10 and history is not None and _MISSION_TITLES[index-1] in history:
        return "任务历史已记录本项剧情完成"
    if key == "BESTWEST":
        percent = progress.get("percent")
        return f"游戏总完成度 {percent:.2f}% / 100%" if percent is not None else None
    if key in _TARGETS and score is not None:
        goal_count, unit = _TARGETS[key]
        return f"{int(score)} / {goal_count} {unit}"
    if key in _DOLLARS and score is not None:
        return f"成就计入 ${score/100:,.2f} / ${_DOLLARS[key]:,}"
    if key == "FWB" and leaves:
        camps = [label for ident, label in _CAMPS.items() if ident in sources]
        return f"{len(camps)} / 3 处营地" + ("（" + "、".join(camps) + "）" if camps else "")
    if key == "LEND_HAND" and leaves:
        own_id = name_id("ACH_LEND_HAND")
        if own_id in sources:
            return "已记录荣誉任务成就目标"
        return f"已计入 {len(sources)} 个荣誉任务分项"
    if key in ("COMP_REQS", "COLLECT") and sources:
        return (f"已交付 {len(sources)} 次伙伴请求（目标 5 次）" if key == "COMP_REQS"
                else f"已记录 {len(sources)} 个收集线分项（目标至少 1 条）")
    if key == "CRAFT" and leaves:
        return f"已计入 {len({(a,b) for a,b,v in leaves if v > 0})} / 30 种制作物品"
    if key == "RESPECT":
        graves = details.get("collectors", {}).get("graves")
        if graves is not None:
            return f"已探访 {sum(graves)} / {len(graves)} 处坟墓"
    if key == "MP_BONDING" and "Bond" in counts:
        return f"图鉴已记录的最高默契 {counts['Bond']} / 4 级"
    if key == "ZOOLOGIST" and "AnimalStudied" in counts:
        return f"图鉴已研究 {counts['AnimalStudied']} 种动物"
    if key == "SKIN":
        kinds = sum(a == name_id("SKINNED") and b != 0 and value > 0 for (a,b), value in stats.items())
        return f"剥皮统计已记录 {kinds} 类对象"
    if key == "FISH" and score is None:
        total = stats.get((name_id("FISH_CAUGHT"), 0))
        if total is not None:
            return f"已钓获 {int(total)} 次"
        catches = [r["caught"] for r in details.get("compendium", []) if "caught" in r]
        if catches:
            return f"图鉴已记录钓获 {sum(catches)} 次"
    if score is not None and score >= 1 and key in ("HONOR","RCKPT","ART","BOUNTY","UPGR_W",
                                                     "CHP1","CHP2","CHP3","CHP4","CHP5","WNT2","DST5","FIN1","BE22"):
        return "本档已记录目标达成"
    if key == "HONOR":
        honor = stats.get((name_id("HONOR_CURRENT"), 0))
        if honor is not None:
            return f"当前荣誉 {int(honor)}"
    if key == "RCKPT" and history is not None:
        stages = history.intersection((0xAC4D8A4A, 0xD784E0B8, 0xC8C34335))
        return f"科学家任务线已记录 {len(stages)} 个阶段"
    if key == "ART":
        orders = details.get("summary", {}).get("tc16", {}).get("delivered")
        if orders is not None:
            return f"前置狩猎委托已交付 {orders} / 5 张"
    if key == "COLLECT":
        checks = progress.get("checks", {})
        subset = [checks[i] for i in ("tc15", "tc16", "tc17") if i in checks]
        if len(subset) == 3:
            return f"恐龙骨骼、狩猎委托和岩刻这三条任务线已收尾 {sum(subset)} 条"
    if key == "BOUNTY" and bounty is not None:
        return f"存档当前悬赏金额 ${bounty/100:,.2f}"
    return None


def attach_story(save, progress, steam):
    """更新本次导入的故事条件摘要，不改动平台解锁结果。"""
    reader = RecordReader(save)
    goals = _read_goals(reader)
    history = _mission_history(reader)
    stats = statistics(reader)
    bounty_rows = list(reader.records("CBountySaveStructure", {"CurrentBounty": (6, 0)}))
    bounty = bounty_rows[0]["CurrentBounty"] if len(bounty_rows) == 1 else None
    mapping = {f"Achievement{i}": (i, key) for i, key in enumerate(_GOALS, 1)}
    for row in steam["achievements"]:
        row["storyProgress"] = None
        if row.get("online") or row["id"] not in mapping:
            continue
        index, key = mapping[row["id"]]
        goal = goals.get(name_id("ACH_" + key))
        if goal is not None:
            row["storyProgress"] = _message(index, key, goal, history, progress, stats, bounty)
    return steam
