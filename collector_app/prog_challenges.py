"""九类故事挑战的当前级别、分数和分项目标。"""
from prog_goals import saved_goals
from prog_struct import name_id
from save_reader import SaveError


# ACW_* 目标名来自游戏挑战目录，数量对应原版挑战说明。
# 多目标任务逐项认 isComplete。限时、距离、金额等条件只在计量单位已核实时读取分数。
MEAT_GOALS = ('EXOTICBIRDSEASONING', 'TENDERPORKSEASONING', 'PLUMPBIRDSEASONING',
              'BIGGAMEMEATSEASONING', 'PRIMEBEEFSEASONING', 'SUCCULENTFISHSEASONING',
              'GAMEMEATSEASONING', 'FLAKEYFISHSEASONING', 'CRUSTACEANMEATSEASONING',
              'GRISTLYMUTTONSEASONING', 'MATUREVENISONSEASONING')
BREED_GOALS = ('MORGAN', 'AMERICAN_STANDARDBRED', 'TENNESSEE', 'MUSTANG', 'KENTUCKY',
               'HUNGARIAN', 'APPALOOSA', 'AMERICAN_PAINT', 'NOKOTA')
FISH_GOALS = ('BLUEGILL', 'BULLHEADCATFISH', 'CHAINPICKEREL', 'CHANNELCATFISH',
              'LAKESTURGEON', 'LARGEMOUTHBASS', 'LONGNOSEGAR', 'MUSKIE', 'NORTHERNPIKE',
              'PERCH', 'REDFINPICKEREL', 'ROCKBASS', 'SMALLMOUTHBASS', 'SOCKEYESALMON', 'STEELHEADTROUT')
FAMILIES = {
    'BAND': ('bh', (
        ('TOWNSFOLK', 5), ('COACHROBBERIES', 2), ('SHOPROBBERIES', 4), ('COACHESROBBEDINADAY', 3),
        ('HIGHESTBOUNTY', None), ('HORSESFENCED', 5), ('STEALCASH', None), ('WAGONSFENCED', 7),
        ('HOGTIEDTRAINTRACKS', 3), ('TRAINROBBERIES', 5),
    )),
    'EXPL': ('ex', (('TREASURE', 1),) * 10),
    'GAMB': ('ga', (
        ('POKER', 5), ('BLACKJACK', 5), ('FIVEFINGERFILLET', 3),
        (('POKER_FNS', 'POKER_SDN', 'POKER_VAL'), 3), ('DOMINOES', 3),
        (('BLACKJACK_RHO', 'BLACKJACK_VAN'), 2),
        (('FIVEFINGER_STR', 'FIVEFINGER_VAL', 'FIVEFINGER_VAN'), 3), ('BLACKJACK', 3), ('DOMINOES', 3),
        ('POKERHANDS', 3),
    )),
    'HERB': ('he', (
        ('YARROW', 6), ('BERRIES', 4), ('SAGECRAFTING', 7), ('FEEDMUSHROOMS', 5), ('TOBACCOCRAFTING', 9),
        ('PICKINGHERBS', 15), (('CRAFTSPECIALTONIC', 'USESPECIALTONIC'), None), ('POISONWEAPONS', 6),
        ('ALLHERBS', 43), (MEAT_GOALS, 11),
    )),
    'HORSE': ('ho', (
        ('RABBITS', 5), ('OBSTACLES', 3), ('TIMEDRIDE', 1), ('LASSODRAG', None), ('TRAMPLE', 5),
        ('TIMEDRIDE', 1), ('KILLNODISMOUNT', 7), ('PREDATORS', 9), ('TIMEDRIDE', 1), (BREED_GOALS, 9),
    )),
    'HUNT': ('mh', (
        ('SKIN', 3), ('RABBITS', 3), ('BINOCULARS', 10), ('CLEANKILL', 5), ('BEAR', 3),
        (('COUGARKILL', 'COUGARSKIN'), None), ('BAITEDKILLS', 2), ('LOOTEDFISH', 3), ('POSSUM', 1),
        ('PANTHER', 1),
    )),
    'SHOT': ('sh', (
        ('FLYING', 3), ('ANIMALS', 2), ('TRAIN', 5), ('TOMAHAWK', 1), ('SWITCHING', 6),
        ('SCOPEDRIFLE', 1), ('HEADSHOTS', 7), ('DISARM', 3), ('DISARM', 3), ('SNIPERRIFLE', 3),
    )),
    'SURV': ('su', (
        ('BLUEGILL', 3), ('CARCASSDONATION', 5), ('VARMINTRIFLE', 5),
        (('DYNAMITEARROW', 'FIREARROW', 'IMPROVEDARROW', 'POISONARROW', 'SMALLGAMEARROW'), 5),
        (('FISHINGRIVERBOAT', 'FISHINGTRACKS'), 2), ('SCAVENGERKILL', 5), ('SMALLGAME', 8),
        (('HOMINGTOMAHAWK', 'IMPROVEDTOMAHAWK', 'VOLATILEDYNAMITE', 'VOLATILEFIREBOTTLE'), 4),
        ('HEAVYFISHCAUGHT', 1), (FISH_GOALS, 15),
    )),
    'WEAP': ('we', (
        ('KNIFEKILLS', 3), ('THROWINGKNIFE', 3), ('TOMAHAWK', 3), ('SHOTGUNCRAFTEDAMMO', 10),
        ('MOUNTED', 5), ('DYNAMITE', 4), ('TOMAHAWK', 4), ('SIDEARM', 15), ('BOW', 9), ('BEAR', 1),
    )),
}
DISTINCT = {'he2', 'he6', 'he9', 'mh3'}
# 以下单次数量能直接用同一目标下的整数事件分数，连续动作和一次判定不纳入。
COUNTS = {
    'bh1', 'bh2', 'bh3', 'bh4', 'bh6', 'bh8', 'bh9', 'bh10', 'ga1', 'ga2', 'ga3', 'ga5', 'ga8',
    'he1', 'he3', 'he4', 'he5', 'he8', 'ho1', 'ho5', 'ho8', 'mh1', 'mh2', 'mh4', 'mh5', 'mh8',
    'sh1', 'sh3', 'su1', 'su2', 'su3', 'su6', 'we1', 'we3', 'we4', 'we5', 'we8', 'we9',
}


def active_measure(family, level, goals):
    prefix, levels = FAMILIES[family]
    sid = prefix + str(level)
    suffixes, target = levels[level - 1]
    if isinstance(suffixes, str):
        suffixes = (suffixes,)
    start = f'ACW_{family}_RANK_{level:02}_'
    expected = {name_id(start + s) for s in suffixes}
    current = None
    children = {}
    if expected <= goals.keys():
        if sid in ('ho10', 'he10'):
            kind = 'breed' if sid == 'ho10' else 'meat'
            children = {f'{sid}_{kind}_{i}': goals[name_id(start + part)][0]
                        for i, part in enumerate(suffixes, 1)}
        if len(expected) > 1 and len(expected) == target:
            current = sum(goals[key][0] for key in expected)
        elif len(expected) == 1 and target:
            done, scores, grouped = goals[next(iter(expected))]
            if done or target == 1:
                current = target if done else 0
            elif grouped and scores is not None and sid in DISTINCT and all(second is not None for _, second, _ in scores):
                # 每个物种只贡献一次，同种浆果吃两次仍是一种。
                current = len({(first, second) for first, second, value in scores if value > 0})
            elif not grouped and scores and len(scores) == 1 and sid in COUNTS and isinstance(scores[0][2], int):
                current = scores[0][2]
    return sid, {'current': current, 'target': target}, children


def read_challenges(reader):
    roots = {name_id('SP_CHAL_' + family + '_ROOT'): family for family in FAMILIES}
    fields = {'name': (11, 11), 'rank': (6, 0), 'savedGoalData': (13, 0)}
    ranks, metrics, children = {}, {}, {}
    for row in reader.records('CSaveChallengeLinear', fields):
        family = roots.get(row['name'])
        if family is None:
            continue
        prefix = FAMILIES[family][0]
        rank = row['rank']
        if prefix in ranks or not 0 <= rank <= 10:
            raise SaveError('挑战等级记录无效')
        ranks[prefix] = rank
        if rank < 10:
            sid, measure, parts = active_measure(family, rank + 1, saved_goals(reader, row, strict=True))
            metrics[sid] = measure
            children.update(parts)
    return ranks, metrics, children
