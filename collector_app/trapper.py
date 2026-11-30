"""捕兽人材料及服饰，按游戏商店所用的活动库存读取。"""
from collections import Counter
from functools import lru_cache
import json
from pathlib import Path
import struct

try:
    from .save_reader import SaveError
except ImportError:
    from save_reader import SaveError


_CHARACTER = 0x4F31C2D3
_CHARACTER_SLOT = 0xDEA71BFA
_TRAPPER_SLOT = 0xAEEE1782
# 故事脚本 short_update.c 的 func_1141、func_1142 按此顺序把猎区编号关联到皮料。
_LEGENDARY_ORDER = ("e15570b1", "f70c1de0", "d4319786", "78945008", "7db8e633", "cb06e38d",
                    "c5206b67", "e57b776f", "5b21b527", "a5869ebc", "0dac0e73", "61e654ef",
                    "d705c729", "2736d9de", "f9db919d", "20ea9d25")


@lru_cache(maxsize=2)
def crafting_catalog(merchant):
    path = Path(__file__).resolve().parent / "data" / (merchant + ".json")
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def legendary_kills(save):
    """读取原版猎区脚本在动物死亡时写入的记录（Global_40.f_9319[i].f_1）。"""
    root, container, array, leaf = 0x41D6F894, 0x41D6F915, 0x41D6F916, 0x41D6F917
    roots = [(f, b, size) for f in save.frames for t, b, size in f.blocks if t == root]
    if len(roots) != 1:
        return {}
    f, base, size = roots[0]
    try:
        offset, target = f.field(root, 0xC0A19ABB, 12)
        csize, cfields = f.structures[container]
        asize, afields = f.structures[array]
        entry_size, fields = f.structures[leaf]
    except (KeyError, SaveError):
        return {}
    if (target != container or offset != 9319*8 or offset + csize > size or csize != 520 or asize != 520
            or [r[1:] for r in cfields] != [(12, 0, 0, array)]
            or [r[1:] for r in afields] != [(12, 0, 8 + i*32, leaf) for i in range(16)]
            or entry_size != 32 or [r[1:] for r in fields] != [(5, 0, i*8, 0) for i in range(4)]):
        return {}
    pos = base + offset
    if save.data[pos] != 16:
        return {}
    values = [struct.unpack_from(">I", save.data, pos + row[3] + 8)[0] for row in afields]
    if any(v not in (0, 1) for v in values):
        return {}
    return dict(zip(_LEGENDARY_ORDER, map(bool, values)))


def merchant_stock(save, slot):
    characters = [r for r in save.items if r.id == _CHARACTER and r.slot == _CHARACTER_SLOT and r.quantity > 0]
    if len(characters) != 1:
        raise SaveError("存档没有唯一的角色库存，无法读取制作材料")
    owner = characters[0].guid
    material_stock = {}
    for row in save.items:
        if row.slot == slot and row.parent == owner:
            if row.id in material_stock or row.quantity < 0:
                raise SaveError("同种制作材料出现重复记录或负数，无法确定存量")
            material_stock[row.id] = row.quantity
    return owner, material_stock


def read_trapper(save):
    catalog = crafting_catalog("trapper")
    _, material_stock = merchant_stock(save, _TRAPPER_SLOT)
    clothes = Counter(row.id for row in save.items if row.quantity > 0)
    items = [{**r, "owned": clothes[int(r["inventoryId"], 16)] > 0} for r in catalog["items"]]
    materials = {k: {**v, "stock": material_stock.get(int(k, 16), 0)} for k, v in catalog["materials"].items()}
    # 已制作的成衣已用过额度，即使当前库存为零，也不能要求再猎同一只传说动物。
    delivered = {m for item in items if item["owned"] for m in item["recipe"]}
    killed = legendary_kills(save)
    for key, mat in materials.items():
        if mat["legendary"]:
            mat["delivered"] = mat["stock"] > 0 or key in delivered
            mat["killed"] = killed.get(key)
            if mat["delivered"]:
                mat["huntStatus"] = "已取得制作额度"
            elif mat["killed"] is True:
                mat["huntStatus"] = "已猎杀，捕兽人尚无制作额度"
            elif mat["killed"] is False:
                mat["huntStatus"] = "尚未猎杀"
            else:
                mat["huntStatus"] = "猎杀记录无法确认"
    return {"items": items, "groups": catalog["groups"], "materials": materials,
            "stockKinds": len([v for v in material_stock.values() if v > 0])}


def read_pearson(save, checks):
    # shop_pearson 的 COST_CRAFTING_PEARSON 使用角色库存的第 2 种材料槽。
    catalog = crafting_catalog("pearson")
    owner, stock = merchant_stock(save, 0x550898DE)
    upgrades = {row.id for row in save.items if row.parent == owner
                and row.slot == 0x4930828D and row.quantity > 0}
    items = []
    for row in catalog["items"]:
        owned = checks[row["id"]] if row["group"] == "satchels" else int(row["inventoryId"], 16) in upgrades
        items.append({**row, "owned": owned})
    labels = {**crafting_catalog("trapper")["materials"], **catalog["materials"]}
    materials = {key: {**labels[key], "legendary": False, "feather": False, "stock": stock.get(int(key, 16), 0)}
                 for row in items for key in row["recipe"]}
    return {"items": items, "groups": catalog["groups"], "materials": materials}


def summarize(result, item_ids=None, owned_overrides=None):
    """同一批可用库存仅抵扣一次。每次选择的组或单件独立计算。"""
    selected = None if item_ids is None else set(item_ids)
    overrides = owned_overrides or {}
    needed = Counter()
    touched = set()
    for item in result["items"]:
        if selected is not None and item["id"] not in selected:
            continue
        touched.update(item["recipe"])
        if not overrides.get(item["id"], item["owned"]):
            needed.update(item["recipe"])
    summary = []
    for key in result["materials"]:
        if key not in touched:
            continue
        m = result["materials"][key]
        required = needed[key]
        missing = max(required - m["stock"], 0)
        # 羽毛需求按根计。一次猎取能得到的羽毛数与动物及实际掉落有关。
        hunts = None if m["feather"] else missing
        if m["legendary"]:
            if not missing or m["killed"] is True or m["delivered"]:
                hunts = 0
            else:
                hunts = 1 if m["killed"] is False else None
        summary.append({**m, "id": key, "required": required, "missing": missing, "hunts": hunts})
    return summary
