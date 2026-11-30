"""珍品与狩猎订单按已交订单和当前可提交物分别判断。"""
from collections import Counter
from prog_struct import RecordReader, name_id
from save_reader import u32


EXOTICS = [
    [('little_egret', 'EGRET_PLUME_LITTLE', 5), ('reddish_egret', 'EGRET_PLUME_REDDISH', 5),
     ('snowy_egret', 'EGRET_PLUME_SNOWY', 5), ('lady_night', 'RO_FLOWER_LADY_OF_NIGHT', 15)],
    [('heron', 'HERON_FEATHER', 20), ('lady_slipper', 'RO_FLOWER_LADY_SLIPPER', 7), ('moccasin', 'RO_FLOWER_MOCCASIN', 10)],
    [('gator_eggs', 'GATOR_EGG', 25), ('acuna', 'RO_FLOWER_ACUNAS_STAR', 3),
     ('cigar', 'RO_FLOWER_CIGAR', 7), ('ghost', 'RO_FLOWER_GHOST', 5)],
    [('spoonbill', 'SPOONBILL_FEATHER', 30), ('night_scented', 'RO_FLOWER_NIGHT_SCENTED', 5),
     ('rat_tail', 'RO_FLOWER_RAT_TAIL', 10), ('spider', 'RO_FLOWER_SPIDER', 5)],
    [('clamshell', 'RO_FLOWER_CLAMSHELL', 5), ('dragons_mouth', 'RO_FLOWER_DRAGONS', 5),
     ('queen', 'RO_FLOWER_QUEENS', 5), ('sparrows_egg', 'RO_FLOWER_SPARROWS', 10)],
]
CARCASSES = [('rabbit', 'squirrel'), ('cardinal', 'rat', 'woodpecker'), ('chipmunk','opossum','oriole','robin'),
             ('songbird','sparrow','toad','skunk','bullfrog'), ('waxwing','bat','bluejay','crow','beaver')]
MOUNTED = {name_id('PROVISION_ANIMAL_CARCASS_' + animal.upper() + '_PERFECT'): animal
           for animal in ('rabbit', 'opossum', 'skunk', 'beaver')}


def horse_carcasses(save):
    """读取主马和临时马的后部及两侧货位，物品编号已经包含物种和品级。"""
    frame, root, _ = next(RecordReader(save).blocks(0x41D6F894))

    def child(base, parent, field, target):
        offset, actual = frame.field(parent, field, 12)
        if actual != target or offset + frame.structures[target][0] > frame.structures[parent][0]:
            raise ValueError('无法识别存档中的马匹货位结构')
        return base + offset

    stable = child(root, 0x41D6F894, 0x454E4C92, 0x41D6F8A2)
    horses = child(stable, 0x41D6F8A2, 0xC6BF8E88, 0x41D6F8A3)
    entry = 0x41D6F8A6
    model, _ = frame.field(entry, 0x3CD70A7D, 5)
    item, _ = frame.field(entry, 0x391FBD45, 5)
    skinned, _ = frame.field(entry, 0x931C6921, 5)
    quantities = Counter()
    # short_update 的委托查主马和临时马；player_horse 将腐烂尸体从该表移除。
    for horse_field in (0x823E6C75, 0x15F493E3):
        horse = child(horses, 0x41D6F8A3, horse_field, 0x41D6F8A4)
        cargo = child(horse, 0x41D6F8A4, 0xD5291462, 0x41D6F8A5)
        for slot in (0x794B7BFA, 0x46AE16C8, 0x546CB245):
            at = child(cargo, 0x41D6F8A5, slot, entry)
            if u32(save.data, at + model) and not u32(save.data, at + skinned):
                animal = MOUNTED.get(u32(save.data, at + item))
                if animal:
                    quantities[animal] += 1
    return quantities


def request_parts(save, exotic, orders):
    qty = Counter()
    mounted = horse_carcasses(save)
    character, = [item for item in save.items if item.id == 0x4F31C2D3 and item.slot == 0xDEA71BFA and item.quantity > 0]
    for item in save.items:
        if item.slot == name_id('SLOTID_SATCHEL') and item.parent == character.guid:
            qty[item.id] += item.quantity
    rows = []
    for number, parts in enumerate(EXOTICS, 1):
        for key, suffix, target in parts:
            held = qty[name_id('PROVISION_' + suffix)]
            done = exotic[number-1]
            value = True if done or held >= target else (False if done is not None else None)
            rows.append((f'du{number}_{key}', value, held, target, '已交付该批珍品' if done else '角色背包现存数量'))
    for number, parts in enumerate(CARCASSES, 1):
        for key in parts:
            sid = f'hr{number}_{key}'
            if orders[number-1] == 2:
                rows.append((sid, True, 1, 1, '该批狩猎订单已寄出'))
                continue
            if key in MOUNTED.values():
                held, source = mounted[key], '两匹随行马六个货位中的完整完美尸体'
            else:
                animal = 'CEDARWAXWING' if key == 'waxwing' else key.upper()
                held = qty[name_id('PROVISION_ANIMAL_CARCASS_' + animal + '_PERFECT')]
                source = '角色背包现存完美尸体'
            value = True if held > 0 else (False if orders[number-1] is not None else None)
            rows.append((sid, value, held, 1, source))
    return rows
