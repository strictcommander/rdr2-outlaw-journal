"""原版任务地点的独立阶段记录与香烟卡寄送记录。"""
from prog_struct import name_id


def hunting_poster_taken(reader):
    # collectible_posters.c 给第一份狩猎订单时设置这一位，寄出订单后仍然保留。
    root_type, group, kind, word = 0x41d6f894, 0xfd1db64c, 0x41d6f957, 2862746750
    root, = reader.records(root_type, {group: (12, 0)})
    frame = root['_frame']
    if not any(member == group and target == kind
               for member, _, _, _, target in frame.structures[root_type][1]):
        raise ValueError('无法识别狩猎通告的类型')
    fields = {word: (5, 0)}
    offsets = reader.offsets(frame, kind, fields)
    return bool(reader.record(frame, root[group], fields, offsets)[word] & 1)


def mailed_card_sets(reader):
    # shop_post_office.c 的 func_1751 在寄出每套时置位，最后一套登记后即显示任务完成。
    # func_2379 为十二套卡指定低十二位，额外的奖励标志不属于寄送套数。
    root_field, group_field, word = 147944264, 1858573308, 1999202797
    root, = reader.records(0x41d6f894, {root_field: (12, 0)})
    frame = root['_frame']
    # PC 存档版本间这一结构的起点可相差八字节，地址由本档类型表给出。
    if not any(member == root_field and target == 0x41d6f958
               for member, _, _, _, target in frame.structures[0x41d6f894][1]):
        raise ValueError('无法识别香烟卡寄送记录的类型')
    if (group_field, 12, 0, 0, 0x41d6f959) not in frame.structures[0x41d6f958][1]:
        raise ValueError('无法识别香烟卡寄送记录的结构')
    offsets = reader.offsets(frame, 0x41d6f959, {word: (5, 0)})
    if offsets[word] != 0:
        raise ValueError('无法识别香烟卡寄送记录的字段')
    record = reader.record(frame, root[root_field], {word: (5, 0)}, offsets)
    return (record[word] & 0xfff).bit_count()


def map_mission_records(registered, written, mailed, collectibles):
    # beat_murder_campfire.c 按具体案发现场及主角写入不同日记页。地图碎片的序号只表示取得顺序。
    clues = {site: any(name_id(f'JOURNAL_RC_KILLER1_{site}_{hero}') in written for hero in ('AR','JN'))
             for site in ('RAILROAD', 'ROCK', 'TREE')}
    # 初始地图、第二张图、第三张图和湖中金条在原版 treasure_hunter.c 中分别登记。
    jack_hall = []
    for number in range(1, 5):
        stored = collectibles.get(name_id(f'TREASURE_HUNT_LOOT_{number:02}'))
        jack_hall.append(None if stored is None else stored > 0)
    return {'registrations': registered, 'killerClues': clues, 'mailedCardSets': mailed,
            'jackHall': jack_hall}


def stage_counts(registered):
    # 只统计原版按顺序登记的剧情段落；各地任选的海报和互斥结局不相加。
    # 名称和顺序来自 init_all_sp.c 的 func_71。图鉴收集任务保留自己的寄送/找到计量。
    stages = {'a1':(136,137), 'a5':(77,80), 'a30':(143,144), 'a31':(101,105),
              'a35':(89,93), 'a37':(117,119), 'a38':(53,55), 'a39':(127,133),
              'a42':(109,111), 'a44':(121,125), 'a45':(147,150), 'a46':(71,75)}
    counts = {}
    for sid,(start,end) in stages.items():
        values = [registered.get(num) for num in range(start,end+1)]
        counts[sid] = {'current': None if None in values else sum(values), 'target': len(values),
                       'unit': 'stages'}
    return counts
