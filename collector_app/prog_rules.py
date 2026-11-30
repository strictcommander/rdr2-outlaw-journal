"""游戏内统计、任务收尾和收藏数组。"""
from bisect import bisect_right
from pathlib import Path
import json
import math
import struct

from prog_struct import name_id, type_id
from prog_challenges import read_challenges


DATA = Path(__file__).resolve().parent / 'data'
REGISTRATIONS = json.loads((DATA / 'progress_registration.json').read_text('utf8'))


def statistics(reader):
    tables = {'IntData': ('Int', 5), 'FloatData': ('Float', 7)}
    roots = list(reader.records('CStatsSaveStructure', {key: (13, 0) for key in tables}))
    if len(roots) != 1:
        raise ValueError('未找到唯一的故事模式统计表')
    root = roots[0]
    result = {}
    for key, (name, kind) in tables.items():
        parts = reader.array(root['_frame'], root[key], 'CBaseStatsSaveStructure__C' + name + 'StatStruct',
                             {'statId': (12, 0), 'Data': (kind, 0)})
        for part in parts:
            identity = struct.unpack_from('>2I', reader.data, part['statId'])
            if identity in result:
                raise ValueError('统计表存在重复键')
            result[identity] = part['Data']
    return result


def collectables(reader):
    roots = list(reader.records('CSaveCollectables', {'collectableArrays': (12, 0)}))
    if len(roots) != 1:
        raise ValueError('未找到唯一的收藏记录')
    root = roots[0]
    frame = root['_frame']
    spec = {'uniquefindAndKeepItems': ('UniqueFindAndKeepItem', 'found', (0, 0)),
            'uniqueFindAndTurnInItems': ('UniqueFindAndTurnInItem', 'state', (14, 1))}
    offsets = reader.offsets(frame, 'CSaveCollectables__ArraysOfSavedData',
                             {key: (13, 0) for key in spec})
    result = {}
    for key, (suffix, field, kind) in spec.items():
        rows = reader.array(frame, root['collectableArrays'] + offsets[key],
                            'CSaveCollectables__' + suffix, {'key': (11, 7), field: kind})
        for row in rows:
            if row['key'] in result or row[field] not in (0, 1, 2):
                raise ValueError('收藏条目编号或状态无效')
            result[row['key']] = row[field]
    return result


def deed_records(reader):
    """一条正式登记包含编号、状态、重复次数与游戏内标题等七个单元。"""
    if hasattr(reader, '_deeds'):
        return reader._deeds
    result = []
    for frame, base, length in reader.blocks(0x130f9a9e):
        if frame.structures[0x130f9a9e][0] != length:
            raise ValueError('任务脚本存储大小不符')
        count = struct.unpack_from('<H', reader.data, base)[0]
        layout = frame.structures[0x130f9a9f][1]
        if length != 8 + count * 56 or len(layout) != count:
            raise ValueError('任务登记表布局不符')
        size, fields = frame.structures[0x130f9aa0]
        if size != 56 or [field[1:] for field in fields] != [(5, 0, i * 8, 0) for i in range(7)]:
            raise ValueError('任务登记条目的字段结构不符')
        for index, (_, kind, sub, delta, ref) in enumerate(layout):
            if (kind, sub, delta, ref) != (12, 0, 8 + index * 56, 0x130f9aa0):
                raise ValueError('任务登记表结构版本不符')
            result.append(struct.unpack_from('>I4xI4xI4xI4xI4xI4xI', reader.data, base + delta))
    if not result:
        raise ValueError('未找到故事任务登记')
    reader._deeds = tuple(result)
    return reader._deeds


def registered_missions(reader):
    """用任务类型、登记编号、类别和标题共同核对，状态 5、6 是游戏菜单的完成条件。"""
    result = {}
    for word, state, repeat, _, _, title, _ in deed_records(reader):
        number = (word >> 5) & 1023
        registered = REGISTRATIONS.get(str(number))
        if word & 31 != 8 or not registered:
            continue
        category, _, code = registered
        if category == word >> 15 and name_id(code) == title:
            if number in result:
                raise ValueError('任务登记编号重复')
            result[number] = state in (5, 6)
    return result


def hideout_checks(reader):
    sites = {36: ('tc5_six_point','REGION_CML_SIXPOINTCABIN'), 9: ('tc5_shady_belle','REGION_BAY_SHADYBELLE'),
             79: ('tc5_beaver_hollow','REGION_ROA_BEAVERHOLLOW'), 16: ('tc5_hanging_dog','REGION_BGV_HANGINGDOG'),
             127: ('tc5_thieves_landing','REGION_HEN_THIEVES_LANDING'), 118: ('tc5_fort_mercer','REGION_RIO_FORT_MERCER')}
    result = {}
    # hideout_sixpointcabin.c 的 func_318 直接读 f_2 高15位；重新生成敌人不会清除累计次数。
    for word, state, repeat, _, _, title, _ in deed_records(reader):
        number = (word >> 5) & 1023
        if word & 31 != 5 or number not in sites:
            continue
        sid, region = sites[number]
        if title == name_id(region) and word >> 15 == 0:
            if sid in result:
                raise ValueError('帮派藏身处登记编号重复')
            result[sid] = bool((repeat & 0x7fff0000) >> 16)
    return result


def story_flags(reader):
    roots = list(reader.blocks(0x41d6f894))
    if len(roots) != 1:
        raise ValueError('未识别故事模式脚本区')
    frame, base, length = roots[0]
    if length != frame.structures[0x41d6f894][0]:
        raise ValueError('脚本块与存档结构不符')

    def at(identity, delta, kind):
        rows = [ref for _, typ, sub, off, ref in frame.structures[identity][1]
                if typ == kind and (off + ((sub & 64) << 10)) == delta]
        if len(rows) != 1:
            raise ValueError('故事模式脚本字段不匹配')
        return rows[0]

    collect_delta = 8863 * 8
    collect_type = at(0x41d6f894, collect_delta, 12)
    bits = {}
    for key, index, first, count in [('graves', 154, 0, 9), ('dreamcatchers', 148, 1, 20),
                                     ('tornMap', 150, 0, 2)]:
        at(collect_type, index * 8, 5)
        word = struct.unpack_from('>I', reader.data, base + collect_delta + index * 8)[0]
        bits[key] = [bool(word & (1 << bit)) for bit in range(first, first + count)]

    player_offset = 11095 * 8
    player_type = at(0x41d6f894, player_offset, 12)
    xp_type = at(player_type, 88, 12)
    xp_start = base + player_offset + 88
    if reader.data[xp_start] != 23:
        raise ValueError('角色属性结构不匹配')
    xp = []
    for i in range(3):
        field = 8 + i * 8
        members = [m for m in frame.structures[xp_type][1] if m[3] == field]
        if len(members) != 1:
            raise ValueError('角色属性数量不符')
        _, typ, _, _, ref = members[0]
        if typ == 12:
            at(ref, 0, 7)
        elif typ != 7:
            raise ValueError('角色属性类型不符')
        value = struct.unpack_from('>f', reader.data, xp_start + field)[0]
        if not math.isfinite(value):
            raise ValueError('角色经验值无效')
        xp.append(value)
    return bits, xp


def attribute_levels(xp, items):
    levels = []
    for value, name in zip(xp, ('HEALTH', 'STAMINA', 'DEADEYE')):
        item_id = name_id('UPGRADE_' + name + '_TANK_1')
        bonus = sum(item.quantity for item in items if item.id == item_id)
        if bonus not in (0, 1, 2):
            raise ValueError('角色强化装备数量无效')
        base = 0 if value <= -1 else 1 + bisect_right((50, 100, 200, 350, 550, 800, 1100), value)
        levels.append({'name': name, 'xp': value, 'base': base, 'bonus': bonus, 'level': base + bonus})
    return levels


def challenge_ranks(reader):
    return read_challenges(reader)[0]
