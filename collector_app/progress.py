"""用户选择存档后，根据游戏内记录计算清单状态。"""
from functools import lru_cache
import json

from fence import read_fence
from prog_compendium import read_compendium
from prog_challenges import read_challenges
from prog_exploration import journal_checks, journal_pages, rare_weapons, riches_steps
from prog_missions import hunting_poster_taken, mailed_card_sets, map_mission_records, stage_counts
from prog_camp import camp_checks
from prog_activities import activity_checks
from prog_extra import history_checks, location_checks, widow_check
from prog_requests import request_parts
from prog_rules import (
    DATA, statistics, collectables, registered_missions, hideout_checks, story_flags, attribute_levels,
)
from prog_struct import RecordReader, name_id
from trapper import legendary_kills


@lru_cache(maxsize=8)
def catalog(filename):
    return json.loads((DATA / filename).read_text('utf8'))


MISSIONS = {
    'a1': 137, 'a2': 42, 'a4': 48, 'a5': 80,
    'a30': 144, 'a31': 105, 'a32': 81, 'a33': 135, 'a34': 56,
    'a35': 93, 'a36': 57, 'a37': 119, 'a38': 55, 'a39': 133, 'a40': 36,
    'a42': 111, 'a44': 125, 'a45': 150, 'a46': 75, 'a47': 152,
    'a50': 7, 'a52': 70, 'a54': 108, 'a55': 65,
    'tc15': 40, 'tc16': 52, 'tc17': 50,
    'bo2': 14, 'bo3': 11, 'bo4': 153, 'bo5': 13, 'bo6': 15, 'bo7': 12,
    'bo8': 16, 'bo9': 18, 'bo10': 17, 'bo11': 155, 'bo12': 20, 'bo13': 19,
    'd2': 29,  # CALLOWAY3 是最终决斗任务，四把手枪分别按拾取证据登记。
}
COUNTERS = {
    'tc1': ('COMPLETED', 'REQUIRED_MISSIONS', 107), 'tc2': ('COMPLETED', 'RC_STRANDS', 10),
    'th_bounty5': ('COMPLETED', 'RC_STRANDS_BOUNTY', 5), 'tc3': ('UNIQUE_BEATS_COMPLETED', '', 25),
    'tc4': ('GANG_AMBUSH_ENCOUNTERED', '', 1), 'tc5': ('GANG_HIDEOUT_COMPLETED', '', 6),
    'tc6': ('BATHS_TAKEN', '', 1), 'tc7': ('SHOWS_SEEN', '', 1),
    'tc30': ('THEATRE_VISITS', '', 1), 'tc31': ('SPECIAL_PED_INTERACTION', '', 5),
    'tc8': ('ATTEMPTS', 'BLACKJACK', 1), 'tc9': ('ATTEMPTS', 'DOMINOES_HAND', 1),
    'tc10': ('ATTEMPTS', 'FIVE_FINGER', 1), 'tc11': ('ATTEMPTS', 'POKER_HAND', 1),
    'tc12': ('DISCOVERABLE_FOUND', '', 1), 'tc28': ('SHACK_FOUND', '', 5),
    'th_la5': ('KILLS', 'LEGENDARY_ANIMALS', 5),
}
RECIPE_TYPES = {'cooking': 'FOOD', 'tonic': 'REMEDIES', 'ammunition': 'AMMO',
                'hunting': 'HUNTING', 'horse_care': 'HORSE_CARE', 'weapon': 'WEAPONS'}
COMPENDIUM_GOALS = {'tc18': ('Equipment', 10), 'tc19': ('Animal', 50), 'tc20': ('Fish', 10),
                    'tc21': ('Gang', 6), 'tc22': ('Herb', 20), 'tc23': ('Horse', 10),
                    'tc24': ('Bond', 4), 'tc25': ('Weapon', 48)}
ROCK_NAMES = ['ROCK_00_GRZ', 'ROCK_01_GRZ', 'ROCK_02_CML', 'ROCK_03_CML', 'ROCK_04_BGV',
              'ROCK_05_BGV', 'ROCK_06_HRT', 'ROCK_07_HRT', 'ROCK_08_ROA', 'ROCK_09_ROA']
FISH_NUMBERS = [12, 7, 5, 6, 1, 3, 13, 2, 11, 10, 9, 8, 4]
SATCHELS = ['ab430ae8','ce847162','36b2ed97','a1ca0708','4e14e705','5be33d1d','dc99106d']
LEGENDARY_ANIMALS = ['Beaver', 'Bear', 'Ram', 'Boar', 'Buck', 'Coyote', 'Elk', 'Fox',
                     'Moose', 'White Bison', 'Wolf', 'Panther', 'Alligator', 'Cougar', 'Pronghorn', 'Tatanka Bison']


def read_progress(save):
    reader = RecordReader(save)
    index = catalog('progress_catalog.json')
    listing = index['items']
    stats = statistics(reader)
    collectibles = collectables(reader)
    registered = registered_missions(reader)
    ranks, active_challenges, challenge_children = read_challenges(reader)
    bits, xp = story_flags(reader)
    attributes = attribute_levels(xp, save.items)
    comp, counts, comp_rows = read_compendium(save)
    checks, metrics, sources = {}, {}, {}

    def set_check(sid, flag, source):
        if flag is not None:
            checks[sid] = bool(flag)
            sources[sid] = source

    def threshold(sid, value, target, source):
        metrics[sid] = {'current': value, 'target': target}
        set_check(sid, None if value is None else value >= target, source)

    def counter(stat, param=''):
        return stats.get((name_id(stat), name_id(param) if param else 0))

    for sid, (stat, param, target) in COUNTERS.items():
        threshold(sid, counter(stat, param), target, '游戏统计表')
    for sid, (name, target) in COMPENDIUM_GOALS.items():
        threshold(sid, counts.get(name), target, '故事图鉴登记')
    for sid, num in MISSIONS.items():
        set_check(sid, registered.get(num), '正式任务收尾记录')
    metrics.update(stage_counts(registered))
    for sid, value in history_checks(reader, registered).items():
        set_check(sid, value, '任务历史与阶段记录')
    widow, sources['a43'] = widow_check(reader)
    set_check('a43', widow, sources['a43'])
    for sid, value in camp_checks(save).items():
        set_check(sid, value, '营地交付完成标志')
    for sid, value in activity_checks(save).items():
        set_check(sid, value, '营地同伴活动登记状态')
    for sid, value in hideout_checks(reader).items():
        set_check(sid, value, '该藏身处的累计清剿次数')
    for prefix, completed in ranks.items():
        for level in range(1, 11):
            set_check(f'{prefix}{level}', completed >= level, '挑战已完成等级')
    metrics.update(active_challenges)
    for sid, measure in active_challenges.items():
        sources[sid] = '当前级别的独立挑战目标' if measure['current'] is not None else '本档只保存了当前挑战，未保存可核实的次数'
    for sid, checked in challenge_children.items():
        set_check(sid, checked, '当前挑战的独立子目标完成标志')
    for prefix, suffix, total in [('he','meat',11),('ho','breed',9)]:
        rank = ranks.get(prefix)
        if rank is not None and rank != 9:
            for number in range(1, total+1):
                set_check(f'{prefix}10_{suffix}_{number}', rank == 10, '当前挑战尚未解锁或已全部完成')
    threshold('gc_ch', sum(ranks.values()) if len(ranks) == 9 else None, 90, '九组挑战等级')
    threshold('tc13', sum(bits['graves']), 9, '逐座祭拜标志')
    threshold('gc_dc', sum(bits['dreamcatchers']), 20, '逐个调查标志')
    threshold('tc27', sum(a['level'] >= 10 for a in attributes), 3, '基础经验和强化装备')
    written = journal_pages(reader)
    journal = journal_checks(reader, written)
    mailed = mailed_card_sets(reader)
    mission_map = map_mission_records(registered, written, mailed, collectibles)
    mission_map['huntingPosterTaken'] = hunting_poster_taken(reader)
    for number, completed in enumerate(mission_map['jackHall'], 1):
        set_check(f'd5-p{number}', completed, '杰克霍尔帮对应地图或最终金条的收取标志')
    threshold('cigarette-quest', mailed, 12, '已在邮局实际寄出的不同香烟卡套数')
    for sid, drawn in journal.items():
        set_check(sid, drawn, '主角日记中的该地点草图')
    weapons = rare_weapons(save.items, comp, counts)
    for sid, record in weapons.items():
        inventory_source = '当前武器栏持有' if record['inInventory'] else '当前武器栏未持有'
        history_source = {True: '图鉴已记录获得', False: '图鉴尚未记录获得', None: '存档没有此武器的图鉴条目'}
        set_check(sid, record['collected'], inventory_source + '，' + history_source[record['everOwned']])
    riches = riches_steps(collectibles)
    for sid, found in riches.items():
        set_check(sid, None if found is None else found > 0, '该处收藏节点的实际收取标志')
    final = riches['d9-p5']
    set_check('d9', None if final is None else final > 0, '尚恩山日晷下六根金条的收取记录')
    metrics['d9'] = {'current': sum(bool(n) for n in riches.values()) if None not in riches.values() else None,
                     'target': 5}
    for parent, stat, types in [('tc26', 'MADE_RECIPE_TYPE', RECIPE_TYPES),
                                ('tc29', 'ROB_COMPLETED', {k: k.upper() for k in ('coach','home','shop','train')})]:
        sub = []
        for suffix, param in types.items():
            key = parent + '_' + suffix
            threshold(key, counter(stat, param), 1, '游戏分类统计表')
            sub.append(key)
        known = sum(checks[s] for s in sub) if all(s in checks for s in sub) else None
        threshold(parent, known, len(sub), '游戏分类统计表')

    def read_series(names):
        return [collectibles.get(name_id(name)) for name in names]

    def count_states(entries, minimum=1):
        return sum(v >= minimum for v in entries) if None not in entries else None

    bones = read_series([f'BONE_{i:02}' for i in range(30)])
    rocks = read_series(ROCK_NAMES)
    for sid, value in location_checks({'bones': bones, 'rocks': rocks, **bits}, listing, save.items).items():
        set_check(sid, value, '位置标志、坐标信件与同组发现总数')
    fish = read_series([f'LEGENDARY_FISH_{i:02}' for i in FISH_NUMBERS])
    orders = read_series([f'TAXIDERMY_ORDER_{i:02}' for i in range(1, 6)])
    threshold('gc_rc', count_states(rocks), 10, '逐处岩刻发现或寄送')
    for number, value in enumerate(fish, 1):
        set_check(f'lf{number}', None if value is None else value > 0, '对应鱼种领取或寄送记录')
    set_check('lf14', comp.get(index['compendium_links']['lf14']), '传说沟鲶图鉴登记；游戏剧情特殊鱼，不计入十三种可寄送鱼')
    for sid, end in [('d5', 4), ('d8', 8), ('d6', 12), ('d16', 15), ('d15', 19)]:
        set_check(sid, collectibles.get(name_id(f'TREASURE_HUNT_LOOT_{end:02}')), '已取得该链最终宝藏')
    treasure = read_series([f'TREASURE_HUNT_LOOT_{n:02}' for n in (4, 8, 12, 15, 19, 24)])
    threshold('tc14', count_states(treasure), 1, '宝藏链最终收取标志')
    for sid, key in catalog('progress_card_ids.json').items():
        if key in collectibles:
            comp[sid] = collectibles[key] > 0
            comp_rows.append({'id': sid, 'state': collectibles[key]})
    for i in range(12):
        group = [comp.get(f'cards-{i*12+j}') for j in range(1, 13)]
        threshold(f'cc{i+1}', sum(group) if None not in group else None, 12, '逐张香烟卡历史发现或寄送')
    known_sets = [checks.get(f'cc{i+1}') for i in range(12)]
    threshold('th_cc1', sum(known_sets) if None not in known_sets else None, 1, '香烟卡历史集齐套数')

    outfit_data = catalog('trapper.json')
    harvested = legendary_kills(save)
    by_animal = {value['animalEn']: key for key, value in outfit_data['materials'].items() if value['legendary']}
    for number, animal in enumerate(LEGENDARY_ANIMALS, 1):
        set_check(f'la{number}', harvested.get(by_animal['Legendary ' + animal]), '传说动物死亡标志')
    inventory = {item.id for item in save.items if item.quantity > 0}
    threshold('d7', sum(bits['tornMap']), 2, '两处隐士住处各自的地图碎片领取记录')
    for item in outfit_data['items']:
        set_check(item['id'], int(item['inventoryId'], 16) in inventory, '衣柜活动库存')
    for group in outfit_data['groups']:
        threshold(group['id'], sum(checks[k] for k in group['items']), len(group['items']), '组内服饰所有权')
    for i, code in enumerate(SATCHELS, 1):
        set_check(f'st{i}', int(code, 16) in inventory, '背包活动库存')
    for sid, cid in index['compendium_links'].items():
        if sid.startswith(('tk', 're')):
            set_check(sid, comp.get(cid), '装备图鉴所有权')

    for group_id, records in [('tc15',bones), ('tc17',rocks), ('a2',fish), ('tc16',orders)]:
        metrics[group_id] = {'current': count_states(records, 2 if group_id == 'tc16' else 1),
                             'target': len(records), 'delivered': count_states(records, 2)}
    exotic = [registered.get(n) for n in range(44, 49)]
    metrics['a4'] = {'current': sum(exotic) if None not in exotic else None, 'target': 5}
    for sid, value, current, target, reason in request_parts(save, exotic, orders):
        set_check(sid, value, reason)
        sources[sid] = reason
        metrics[sid] = {'current': current, 'target': target}

    reasons = {'COL': '还需逐个核对位置编号与游戏记录的对应关系',
               'A': '该项目的取得或交付标志尚未核实',
               'BOUNTY': '尚未核实该目标的独立交付标志',
               'HUNT': '尚未核实该动物的实际猎获或物品记录',
               'TC': '尚未核实游戏菜单使用的判定字段',
               'D': '尚未核实该地点或物品的领取记录',
               'CH': '该级别的分项计数尚未核实'}
    rows = [{**meta, 'id': sid, 'checked': checks.get(sid), **metrics.get(sid, {}),
             'evidence': sources.get(sid, reasons[meta['category']])} for sid, meta in listing.items()]
    groups = {}
    for row in rows:
        group = groups.setdefault(row['category'], {'total': 0, 'known': 0, 'complete': 0})
        group['total'] += 1
        group['known'] += row['checked'] is not None
        group['complete'] += row['checked'] is True
    # 地图兴趣点可以在识别明细中搜索，主清单覆盖率仍按实际清单行统计。
    rows.extend({'id': sid, 'title': '兴趣点 · ' + index['map_points_of_interest'][sid],
                 'category': 'MAP', 'group': 'points-of-interest', 'parent': None,
                 'checked': drawn, 'evidence': sources[sid]} for sid, drawn in journal.items())
    return {
        'checks': checks, 'compendium': comp, 'percent': counter('TOTAL_PROGRESS_MADE'),
        'details': {'rows': rows, 'summary': metrics, 'compendium': comp_rows, 'counts': counts, 'fence': read_fence(save, checks),
                    'mapEvidence': {'journal': journal, 'rareWeapons': weapons, 'riches': riches,
                                    'missionMap': mission_map},
                    'attributes': attributes, 'challenges': ranks,
                    'collectors': {'bones': bones, 'rocks': rocks, 'fish': fish, 'orders': orders,
                                   'exotics': exotic, 'treasure': treasure, **bits}},
        'coverage': {'checklistTotal': len(listing), 'checklistKnown': sum(sid in checks for sid in listing),
                     'completionTotal': 39, 'completionKnown': sum(r['checked'] is not None for r in rows
                                                                  if r['category'] == 'TC' and r['parent'] is None),
                     'compendiumTotal': 562, 'compendiumKnown': len(comp), 'groups': groups}}
