"""故事日记、富饶地标宝藏和稀有武器收集记录。"""
from prog_struct import name_id


# discoverable_generic_location.c 的 func_122 按地点、主角及分点返回要写进日记的页面。
JOURNAL_PAGES = {
    'tiny-church': 'ONE_ROOM_CHURCH', 'bolger-glade': 'CIVIL_WAR',
    'abandoned-church': 'ABANDONED_CHURCH', 'grays-secret': 'GRAYS_SECRET',
    'painting-in-cabin': 'PAINTING_CABIN',
    'pleasance': 'DEAD_TOWN', 'withered-arm': 'HAND_SWAMP', 'phonograph': 'PHONOGRAPH',
    'abandoned-trading-post': 'ABANDONED_TRADING_POST', 'brush-fire': 'BRUSH_FIRE',
    'fossilized-man': 'FOSSILISED_MAN', 'manmade-mutant': 'FRANKENSTEIN',
    'meteor-house': 'METEOR_HOUSE', 'meteorite': 'METEORITE', 'oil-derrick': 'OIL_WELL',
    'old-tomb': 'STONEHENGE', 'old-world-scripts': 'OLD_SCRIPTS', 'register-rock': 'REGISTER_ROCK',
    'serpent-mound': 'SERPENT_MOUND', 'strange-statues-cave-painting': 'STRANGE_STATUES_PAINTING',
    'strange-statues': 'STRANGE_STATUES', 'trading-post': 'TRADING_POST', 'warped-tree': 'WARPED_TREE',
    'barrel-rider': 'BARREL_RIDER', 'defaced-grave': 'DEFACED_GRAVE', 'face-in-cliff': 'FACE_CLIFF',
    'frozen-settler': 'FROZEN_SETTLER', 'mammoth': 'MAMMOTH', 'meditating-monk': 'MEDITATING_MONK',
    'mysterious-hill-home': 'COLONY', 'circus-wagons': 'CIRCUS_WAGONS', 'faces-in-trees': 'FACE_TREES',
    # 保留旧地图链接。原版地图脚本将西伊丽莎白的残骵称为飞艇、新奥斯汀的称为飞行器。
    'flying-machine-west-elizabeth': 'CRASHED_AIRSHIP', 'giant-remains': 'GIANT_REMAINS',
    'hermit-woman': 'HERMIT_WOMAN', 'hidden-tunnel': 'HIDDEN_TUNNEL', 'native-burial': 'INDIAN_BURIAL',
    'obelisk': 'OBELISK', 'pagan-ritual': 'PAGAN_RITUAL', 'whale-bones': 'WHALE_BONE',
    'crashed-airship-new-austin': 'FLYING_MACHINE', 'donkey-lady': 'DONKEY_LADY',
    'jesuit-missionary': 'JESUIT', 'sperm-whale-bones': 'SPERM_WHALE',
}


def journal_pages(reader):
    root, = reader.records('CSaveJournal', {'writtenJournalEntries': (13, 0)})
    rows = reader.array(root['_frame'], root['writtenJournalEntries'], 'CSaveJournal__Data', {'name': (11, 7)})
    return {r['name'] for r in rows}


def journal_checks(reader, written=None):
    if written is None:
        written = journal_pages(reader)
    pages = {site: ('JOURNAL_DISC_' + page + '_AR', 'JOURNAL_DISC_' + page + '_JN')
             for site, page in JOURNAL_PAGES.items()}
    # 布莱斯韦特家族秘密只有亚瑟的日记页；锥形帐篷的亚瑟页不带 AR 后缀，四棵指路树各有一页。
    pages['braithwaites-secret'] = ('JOURNAL_DISC_BRAITHWAITE_SECRET_AR',)
    pages['wickiup'] = ('JOURNAL_DISC_UTE_WICKIUP', 'JOURNAL_DISC_UTE_WICKIUP_JN')
    for n in range(1, 5):
        key = f'JOURNAL_DISCOVER_TRAIL_TREES_TREE_{n:02}'
        pages[f'trail-trees-{n}'] = (key + '_AR', key + '_JN')
    return {'poi-' + site: any(name_id(page) in written for page in pair) for site, pair in pages.items()}


# treasure_hunter.c 和 pause_menu.c 分别登记具体搜索地点及最终收取标志。
def riches_steps(collectibles):
    return {f'd9-p{number}': collectibles.get(name_id(f'TREASURE_HUNT_LOOT_{19 + number}'))
            for number in range(1, 6)}


# 物品名对应游戏语言表的实际武器；图鉴序号与武器库存使用不同的编号。
WEAPONS = {
    'd1': (26, 'SNIPERRIFLE_ROLLINGBLOCK_EXOTIC'),
    'd17': (52, 'MELEE_KNIFE_BEAR'), 'd18': (49, 'MELEE_BROKEN_SWORD'),
    'd19': (53, 'MELEE_KNIFE_CIVIL_WAR'), 'd20': (59, 'MELEE_HATCHET_VIKING'),
    'd21': (55, 'MELEE_KNIFE_MINER'),
    'w_flaco': (3, 'REVOLVER_CATTLEMAN_MEXICAN'), 'w_granger': (2, 'REVOLVER_CATTLEMAN_PIG'),
    'w_midnight': (16, 'PISTOL_MAUSER_DRUNK'), 'w_calloway': (10, 'REVOLVER_SCHOFIELD_CALLOWAY'),
    'w_rare_shotgun': (30, 'SHOTGUN_DOUBLEBARREL_EXOTIC'),
    'w_algernon': (6, 'REVOLVER_DOUBLEACTION_EXOTIC'), 'w_otis': (11, 'REVOLVER_SCHOFIELD_GOLDEN'),
    'w_micah': (7, 'REVOLVER_DOUBLEACTION_MICAH'), 'w_high_roller': (8, 'REVOLVER_DOUBLEACTION_GAMBLER'),
    'w_jawbone': (54, 'MELEE_KNIFE_JAWBONE'), 'w_ornate': (56, 'MELEE_KNIFE_VAMPIRE'),
    'w_ancient': (46, 'THROWN_TOMAHAWK_ANCIENT'), 'w_double_bit': (62, 'MELEE_HATCHET_DOUBLE_BIT'),
    'w_rusted_double_bit': (63, 'MELEE_HATCHET_DOUBLE_BIT_RUSTED'),
    'w_hunter': (60, 'MELEE_HATCHET_HUNTER'), 'w_rusted_hunter': (61, 'MELEE_HATCHET_HUNTER_RUSTED'),
    'w_hewing': (58, 'MELEE_HATCHET_HEWING'), 'w_stone': (None, 'MELEE_ANCIENT_HATCHET'),
}


def rare_weapons(items, compendium, counts):
    # short_update.c：从当前角色取得编号 923904168、槽位 -740156546 的武器容器。
    character, = (i for i in items if i.id == 0x4f31c2d3 and i.slot == 0xdea71bfa and i.quantity > 0)
    container, = (i for i in items if i.parent == character.guid and i.id == 0x3711a8a8
                  and i.slot == 0xd3e21b7e and i.quantity > 0)
    held = {i.id for i in items if i.parent == container.guid and i.quantity > 0}
    result = {}
    for sid, (number, name) in WEAPONS.items():
        owned = name_id('WEAPON_' + name) in held
        history = compendium.get('weapons-' + str(number)) if number else counts.get('StoneHatchetOwned')
        result[sid] = {'inInventory': owned, 'everOwned': history, 'collected': owned or history}
    return result
