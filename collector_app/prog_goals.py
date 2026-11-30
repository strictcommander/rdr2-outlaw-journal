"""按当前挑战的目标目录读取独立登记标志和实际保存的分数。"""
from math import isfinite
from struct import unpack_from

from prog_struct import type_id
from save_reader import SaveError, u32


_INTEGER = type_id("SaveChallengeGoalParamUIntScore")
_STAT_INTEGER = type_id("SaveChallengeGoalParamUIntStatScore")
_FLOAT = type_id("SaveChallengeGoalParamFloatScore")
_STAT_FLOAT = type_id("SaveChallengeGoalParamFloatStatScore")
_SUM = type_id("SaveChallengeGoalParamSum")


def score_leaves(frame, data, address, seen, strict=False):
    if data[address:address+8] == bytes(8):
        return None if strict else []
    typ, record, relative, block_size = frame.pointer(data, address, 8)
    if record in seen or len(seen) > 512:
        raise SaveError("挑战目标存在重复或过多的分项")
    seen.add(record)
    size = frame.structures.get(typ, (0, ()))[0]
    if not size or relative % size or relative+size > block_size:
        raise SaveError("挑战进度记录越界")
    if typ == _SUM:
        offset, _ = frame.field(typ, type_id("saveParams"), 13)
        at = record + offset
        count, capacity = unpack_from(">HH", data, at + 8)
        if not 0 <= count <= capacity <= 512:
            raise SaveError("挑战分项数量异常")
        if not count:
            return []
        kind, first, _, _ = frame.pointer(data, at, count*8)
        if kind != 12:
            raise SaveError("挑战分项目录类型不符")
        parts = [score_leaves(frame, data, first + i*8, seen, strict) for i in range(count)]
        return None if None in parts else [leaf for part in parts for leaf in part]
    if typ not in (_INTEGER, _STAT_INTEGER, _FLOAT, _STAT_FLOAT):
        return None if strict else []
    floating = typ in (_FLOAT, _STAT_FLOAT)
    offset, _ = frame.field(typ, type_id("score"), 7 if floating else 6)
    value = unpack_from(">f" if floating else ">I", data, record + offset)[0]
    if not isfinite(value) or value < 0:
        raise SaveError("挑战分数无效")
    stat = typ in (_STAT_FLOAT, _STAT_INTEGER)
    source, _ = frame.field(typ, type_id("sourceId"), 12 if stat else 11, 0 if stat else 7)
    first = u32(data, record + source)
    second = u32(data, record + source + 4) if stat else None
    return [(first, second, value)]


def saved_goals(reader, root, *, strict=False):
    frame, address, data = root["_frame"], root["savedGoalData"], reader.data
    count, cap = unpack_from(">HH", data, address+8)
    if not 0 <= count <= cap <= 128:
        raise SaveError("挑战目录长度无效")
    if not count:
        return {}
    kind, first, _, _ = frame.pointer(data, address, count*8)
    if kind != 12:
        raise SaveError("挑战目录的类型无效")
    ident = type_id("SaveChallengeGoal")
    size = frame.structures[ident][0]
    name, _ = frame.field(ident, type_id("name"), 11, 11)
    status, _ = frame.field(ident, type_id("isComplete"), 0)
    score, _ = frame.field(ident, type_id("pSaveParam"), 12, 3)
    out = {}
    for i in range(count):
        typ, off, relative, block_size = frame.pointer(data, first+i*8, size)
        if typ != ident or relative % size or relative + size > block_size or data[off+status] not in (0, 1):
            raise SaveError("挑战对象无效")
        goal = u32(data, off+name)
        if goal in out:
            raise SaveError("挑战目录有重复项目")
        address = off + score
        parameter_type = frame.pointer(data, address, 8)[0] if any(data[address:address+8]) else None
        out[goal] = (bool(data[off+status]), score_leaves(frame, data, address, set(), strict), parameter_type == _SUM)
    return out
