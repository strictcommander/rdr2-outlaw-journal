"""营地请求完成标志。short_update.c 的 func_1342 与 func_1347。"""
from prog_struct import RecordReader


# 阿比盖尔交钱的剧情 cv_itm_abi_01 在接受分支写入同一字段的第零位。
_REQUESTS = {
    0: "a6", 1: "a14", 2: "a17", 3: "a16", 4: "a15", 5: "a18", 6: "a20", 7: "a19",
    8: "a10", 9: "a11", 10: "a8", 11: "a23", 12: "a21", 13: "a9", 14: "a22",
    15: "a12", 16: "a13", 17: "a24", 18: "a25", 19: "a26", 20: "a27", 21: "a28",
}


def camp_checks(save):
    reader = RecordReader(save)
    field, completed = 0x96279F07, 0xB9175A87
    root, = reader.records(0x41D6F894, {field: (12, 0)})
    frame = root["_frame"]
    if frame.structures[0x41D6F894][1].count((field, 12, 0, 6563 * 8, 0x41D6F8FB)) != 1:
        raise ValueError("无法识别该存档的营地请求结构")
    offsets = reader.offsets(frame, 0x41D6F8FB, {completed: (5, 0)})
    if offsets[completed] != 271 * 8:
        raise ValueError("营地请求标志位置与支持版本不同")
    record = reader.record(frame, root[field], {completed: (5, 0)}, offsets)
    return {sid: bool(record[completed] & (1 << bit)) for bit, sid in _REQUESTS.items()}
