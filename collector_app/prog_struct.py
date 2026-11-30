"""按存档自身的类型表和活动数组读取字段。"""
from functools import lru_cache
from struct import unpack_from


@lru_cache(maxsize=4096)
def name_id(text, *, literal=False):
    """把游戏名称转换为游戏使用的对象编号，结构名称保留大小写。"""
    value = 0
    for char in (text if literal else text.lower()).encode("ascii"):
        value = (value + char) & 0xffffffff
        value = (value + (value << 10)) & 0xffffffff
        value ^= value >> 6
    value = (value + (value << 3)) & 0xffffffff
    value ^= value >> 11
    return (value + (value << 15)) & 0xffffffff


def type_id(name):
    return name_id(name, literal=True) if isinstance(name, str) else name


class RecordReader:
    formats = {0: '>B', 2: '>B', 4: '>H', 5: '>i', 6: '>I', 7: '>f',
               11: '>I', 14: '>I', 31: '>q'}

    def __init__(self, save):
        self.data = save.data
        self.frames = save.frames

    def blocks(self, ident):
        ident = type_id(ident)
        for frame in self.frames:
            for block_id, offset, length in frame.blocks:
                if block_id == ident:
                    yield frame, offset, length

    def offsets(self, frame, ident, fields):
        size, layout = frame.structures[type_id(ident)]
        result = {}
        for key, (kind, sub) in fields.items():
            matches = [off + ((flags & 0x40) << 10)
                       for member, typ, flags, off, ref in layout
                       if member == type_id(key) and typ == kind and flags & 0xbf == sub]
            if len(matches) != 1 or not 0 <= matches[0] < size:
                raise ValueError(f'未识别的存档字段 {ident}.{key}')
            result[key] = matches[0]
        return result

    def record(self, frame, at, fields, offsets):
        row = {'_base': at, '_frame': frame}
        for key, (kind, _) in fields.items():
            address = at + offsets[key]
            row[key] = (address if kind in (12, 13) else
                        unpack_from(self.formats[kind], self.data, address)[0])
            if kind == 0 and row[key] not in (0, 1):
                raise ValueError(f'无效的存档布尔值 {key}')
        return row

    def records(self, ident, fields):
        ident = type_id(ident)
        for frame, base, length in self.blocks(ident):
            size = frame.structures[ident][0]
            if not size or length % size:
                raise ValueError('存档记录边界不符')
            offsets = self.offsets(frame, ident, fields)
            for at in range(base, base + length, size):
                yield self.record(frame, at, fields, offsets)

    def array(self, frame, address, ident, fields):
        ident = type_id(ident)
        count, capacity = unpack_from('>HH', self.data, address + 8)
        if count > capacity:
            raise ValueError('存档数组长度无效')
        if count == 0:
            return
        word = unpack_from('>I', self.data, address)[0]
        index = (word & 0xfff) - 1
        offset = (word >> 20) | (unpack_from('<I', self.data, address + 4)[0] << 12)
        if word & 0xff000 or not 0 <= index < len(frame.blocks):
            raise ValueError('存档数组指针无效')
        block, base, length = frame.blocks[index]
        stride = frame.structures[ident][0]
        if block != ident or not stride or offset % stride or offset + count * stride > length:
            raise ValueError('存档数组超出所属数据块')
        offsets = self.offsets(frame, ident, fields)
        for i in range(count):
            yield self.record(frame, base + offset + i * stride, fields, offsets)
