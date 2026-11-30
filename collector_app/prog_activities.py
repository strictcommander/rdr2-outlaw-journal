"""营地同伴活动的原版任务登记与完成状态。"""
from prog_rules import deed_records
from prog_struct import RecordReader, name_id


# act_camp_dominoes_light 的登记编号与 generic_companion_activity 的日志标题。
# 旧版本可能将活动名称或界面的日志标题保存在同一栏。
ACTIVITIES = {
    1: ('ca_charles_hunt', 'HAI_HUNTING_02', 'CAHT02'),
    2: ('ca_javier_fish', 'HAI_FISHING_01', 'CAFS01'),
    3: ('ca_kieran_fish', 'HAI_FISHING_02', 'CAFS02'),
    4: ('ca_lenny_fff', 'HAI_FIVE_FINGER_FILLET_01', 'CAFF01'),
    5: ('ca_pearson_hunt', 'HAI_HUNTING_06', 'CAHT06'),
    6: ('ca_tilly_dominoes', 'HAI_DOMINOES_01', 'CADM01'),
    7: ('ca_sean_coach', 'HAI_COACH_ROBBERY_01', 'CACR02'),
    8: ('ca_bill_coach', 'HAI_COACH_ROBBERY_02', 'CACR03'),
    9: ('ca_micah_fff', 'HAI_FIVE_FINGER_FILLET_02'),
    10: ('ca_charles_bank', 'HAI_BANK_ROBBERY_01', 'CABR01'),
    11: ('ca_micah_coach', 'HAI_COACH_ROBBERY_03', 'CACR01'),
    12: ('ca_lenny_coach', 'HAI_COACH_ROBBERY_04', 'CACR04'),
    13: ('ca_uncle_rustling', 'HAI_RUSTLING_02', 'CARS02'),
    14: ('ca_javier_home', 'HAI_HOME_ROBBERY_01', 'PRHM6'),
}
ACTIVITY_ROWS = {index: (key, {name_id(label) for label in labels})
                 for index, (key, *labels) in ACTIVITIES.items()}


def activity_checks(save):
    result = {}
    for code, state, _, _, _, title, _ in deed_records(RecordReader(save)):
        # 肖恩的入室抢劫属于独立任务 HOMEROB01，见 init_all_sp 的原版登记。
        if code == (52 << 15 | 95 << 5 | 8) and title == name_id('RHMRB'):
            key = 'a29'
        else:
            activity = ACTIVITY_ROWS.get(code >> 15)
            if code & 0x7FFF != 11 or not activity:
                continue
            key, titles = activity
            if title not in titles:
                continue
        if key in result:
            raise ValueError('存档中有重复的同伴活动记录')
        result[key] = state in (5, 6)
    return result
