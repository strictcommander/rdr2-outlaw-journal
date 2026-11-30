"""任务历史、稀有武器与地图标志。"""
from prog_rules import DATA
from functools import lru_cache
import json
import struct


def widow_check(reader):
    """从威拉德之息庄园的故事记录区分早期、回访和含义不唯一的中间状态。"""
    root, = reader.records(0x41d6f894, {3517220735: (12, 0)})
    frame = root['_frame']
    table, entry = 1104607514, 1104607515
    if root[3517220735] - root['_base'] != 9422 * 8:
        raise ValueError('庄园故事记录位置不符')
    if frame.structures[table][0] != 456 or frame.structures[entry][0] != 56:
        raise ValueError('庄园故事记录大小不符')
    member = (2784128130, 12, 0, (1 + 6 * 7) * 8, entry)
    if member not in frame.structures[table][1]:
        raise ValueError('未找到威拉德之息的庄园记录')
    base = root[3517220735] + member[3]
    fields = {3910553654: (5, 0), 2982243734: (5, 0)}
    offsets = reader.offsets(frame, entry, fields)
    if offsets != {3910553654: 32, 2982243734: 40}:
        raise ValueError('威拉德之息剧情标志布局不符')
    stage, outcome = struct.unpack_from('>I4xI', reader.data, base + 32)
    # 第二次晚餐给信时置第22位。rockyseven.c 的 func_58 保存在尾声开放的回访。
    # homeinvasion.c 的 func_549/550 让最终回访对话完成后登记 outcome 的 8 位。
    if stage & (1 << 22) and stage & (1 << 23) and outcome & 8:
        return True, '夏洛蒂的晚餐来信和此后尾声回访的完成记录'
    if not (stage & 0x7f00000 or outcome & 0x3f):
        return False, '威拉德之息尚无初次教学、晚餐或回访记录'
    return None, '当前庄园处于中间阶段，离开、死亡或第三次回访可能共用标志'


def replay_records(reader):
    root, = reader.records(0x8abd2499, {'missions': (13, 0)})
    records = reader.array(root['_frame'], root['missions'], 0x03a83d72,
                           {0xe6e17f14: (11, 7), 0xe4bb5967: (14, 1)})
    result = {}
    for row in records:
        code, medal = row[0xe6e17f14], row[0xe4bb5967]
        if code in result or medal > 5:
            raise ValueError('任务回放历史编号或评级无效')
        result[code] = medal
    return result


def history_checks(reader, registered):
    history = replay_records(reader)
    result = {}
    for sid, code in [('a48', 0xf0e1a9fb), ('a51', 0x3503b23a), ('a53', 0xe7ba8dba), ('bo1', 0xcf36e1a9)]:
        medal = history.get(code, 0)
        if medal != 1:
            result[sid] = medal >= 2
    groups = {'a3': (61, 62, 138, 139, 142), 'a41': (22, 23, 25), 'a49': (112, 113)}
    for sid, ids in groups.items():
        if all(number in registered for number in ids):
            result[sid] = all(registered[number] for number in ids)
    return result


@lru_cache(maxsize=1)
def map_mappings():
    # 网站位置 ID 与游戏内部编号的对应表只用于已定位的点。
    path = DATA.parent / 'web' / 'assets' / 'map-save-ids.json'
    return json.loads(path.read_text('utf8'))


def location_checks(values, listing, items):
    spec = {'bones': ('db',0), 'rocks': ('rc',0), 'dreamcatchers': ('dc',1), 'graves': ('tc13',0)}
    known, mapping = {}, map_mappings()
    inventory = {item.id for item in items if item.quantity > 0}
    for name, (group, start) in spec.items():
        states = values[name]
        ids = ([sid for sid, m in listing.items() if m['parent'] == 'tc13'] if name=='graves'
               else [sid for sid, m in listing.items() if m['group'] == group and
                     (name!='dreamcatchers' or m['parent'] is not None)])
        if len(ids) != len(states):
            raise ValueError(f'地图图例与游戏记录数目不同 {name}')
        if all(s is not None for s in states) and len(set(bool(s) for s in states)) == 1:
            known.update(dict.fromkeys(ids, bool(states[0])))
        for index, sid in mapping.get(name, {}).items():
            if sid not in ids:
                raise ValueError('地图编号与清单不符')
            value = states[int(index)-start]
            if value is not None:
                known[sid] = bool(value)
        for item, info in mapping.get('letters', {}).get(name, {}).items():
            if int(item, 16) not in inventory:
                continue
            sid = info['id']
            if sid not in ids or known.get(sid) is False:
                raise ValueError(f'地图坐标信件与已识别记录矛盾 {sid}')
            known[sid] = True
        if None not in states:
            discovered = sum(bool(s) for s in states)
            completed = sum(known.get(sid) is True for sid in ids)
            missing = sum(known.get(sid) is False for sid in ids)
            if completed > discovered or missing > len(ids) - discovered:
                raise ValueError(f'地图地点与游戏合计矛盾 {name}')
            if completed == discovered or missing == len(ids) - discovered:
                for sid in ids:
                    known.setdefault(sid, completed != discovered)
    for parent in ('dc1', 'dc2', 'dc3'):
        bits = [known.get(sid) for sid, row in listing.items() if row['parent']==parent]
        if bits and (False in bits or None not in bits):
            known[parent] = all(bits)
    return known
