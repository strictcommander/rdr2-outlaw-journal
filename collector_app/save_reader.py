"""PC 故事模式存档读取。所有偏移均以解密后的 RSAV 开头为基准。"""
from dataclasses import dataclass
from pathlib import Path
import struct

from Crypto.Cipher import AES


class SaveError(ValueError):
    """存档的结构与支持的格式不一致。"""


def require(condition, message):
    if not condition:
        raise SaveError(message)


def u32(data, offset):
    return struct.unpack_from(">I", data, offset)[0]


_KEY = bytes.fromhex("46ed8d3f9435e4ec122cb2e2af97c57e4c5a8c3092c7844e11c686ff41df410f")
_ROOT = 0x9C3D1239
_PLAYER, _BACKUP, _USE_BACKUP = 0x174FAA10, 0xF131AF23, 0xE2C2F025
_ITEMS = 0xC53812FF
_GUID, _PARENT, _ITEM_ID = 0xD8CBE729, 0x53385A19, 0xF50C1B43
_QUANTITY, _SLOT = 0x02B6478E, 0x72F3252E


class PsoFrame:
    def __init__(self, data, start, limit):
        self.start = start
        self.blocks = []
        self.structures = {}
        parts = {}
        at = start
        for tag in (b"PSIN", b"PMAP", b"PSCH", b"PSIG"):
            require(at + 8 <= limit and data[at:at + 4] == tag, "存档区段缺失或顺序不符")
            size = u32(data, at + 4)
            require(8 <= size <= limit - at, "存档区段长度越界")
            parts[tag] = (at, size)
            at += size
        self.end = at
        self.data_start = start + 8
        self.data_end = start + parts[b"PSIN"][1]
        pos, size = parts[b"PMAP"]
        require(size >= 16, "数据块目录不完整")
        n = struct.unpack_from(">H", data, pos + 12)[0]
        header = 16
        if n == 0:
            require(size >= 24, "扩展数据块目录不完整")
            n = struct.unpack_from(">H", data, pos + 16)[0]
            header = 24
        require(1 <= u32(data, pos + 8) <= n <= 8192 and header + n*16 == size, "数据块目录无效")
        for i in range(n):
            typ, off, _, length = struct.unpack_from(">4I", data, pos + header + i*16)
            require(8 <= off and start + off + length <= self.data_end, "数据块位置越界")
            self.blocks.append((typ, start + off, length))
        pos, size = parts[b"PSCH"]
        require(size >= 12, "结构目录不完整")
        n = u32(data, pos + 8)
        require(n <= 4096 and 12 + n*8 <= size, "结构目录长度无效")
        for i in range(n):
            typ, offset = struct.unpack_from(">2I", data, pos + 12 + i*8)
            require(12 + n*8 <= offset <= size - 12, "结构描述位置越界")
            descriptor, width = struct.unpack_from(">2I", data, pos + offset)
            if descriptor >> 24:
                continue
            count = descriptor & 0xffff
            require(count <= 2048 and offset + 12 + count*12 <= size and typ not in self.structures, "结构描述无效")
            fields = tuple(struct.unpack_from(">IBBHI", data, pos + offset + 12 + j*12) for j in range(count))
            self.structures[typ] = (width, fields)

    def field(self, typ, name, kind, subtype=0):
        width, fields = self.structures.get(typ, (0, ()))
        matches = [(off + ((sub & 64) << 10), ref) for key, k, sub, off, ref in fields
                   if key == name and k == kind and sub & 0xbf == subtype]
        require(len(matches) == 1, "存档缺少可唯一识别的字段")
        off, ref = matches[0]
        nbytes = {0: 1, 2: 1, 4: 2, 5: 4, 6: 4, 7: 4, 11: 4, 12: 8, 13: 16, 31: 8}.get(kind, 1)
        require(off + nbytes <= width, "存档字段越界")
        return off, ref

    def pointer(self, data, at, needed):
        word = u32(data, at)
        block = word & 0xfff
        require(1 <= block <= len(self.blocks) and word & 0xff000 == 0, "库存指针无效")
        typ, start, size = self.blocks[block - 1]
        offset = (word >> 20) | (struct.unpack_from("<I", data, at + 4)[0] << 12)
        require(needed <= size - offset, "库存指针超出数据块")
        return typ, start + offset, offset, size


def _frames(data):
    require(len(data) >= 36 and data[:4] == b"RSAV" and struct.unpack_from("<I", data, 4)[0] == 3, "不支持此故事存档格式")
    n = struct.unpack_from("<I", data, 16)[0]
    require(n <= 63 and 20 + n*16 <= len(data), "存档分区目录无效")
    entries = [struct.unpack_from("<II", data, 8)]
    entries += [struct.unpack_from("<II", data, 28 + i*16) for i in range(n)]
    prev_end = 20 + n*16
    frames = []
    for i, (offset, size) in enumerate(entries):
        tag = b"CODE" if i == 0 else f"S{i-1:03}".encode("ascii")
        start = offset + 16
        limit = start + size
        require(prev_end <= offset and limit <= len(data) and data[offset:offset + 4] == tag, "存档分区名称或范围异常")
        frame = PsoFrame(data, start, limit)
        at = frame.end
        if data[at:at + 4] == b"STFN":
            require(at + 8 <= limit and 8 <= u32(data, at + 4) <= limit - at, "名称表长度无效")
            at += u32(data, at + 4)
        require(at + 20 <= limit and limit - (at + 20) < 16 and data[at:at + 8] == b"CHKS\0\0\0\x14"
                and u32(data, at + 8) == at + 20 - start, "存档分区尾部不完整")
        frames.append(frame)
        prev_end = limit
    return frames


@dataclass(frozen=True)
class InventoryItem:
    id: int
    slot: int
    quantity: int
    guid: bytes
    parent: bytes


def _inventory(data, frames):
    roots = [(f, base, size) for f in frames for typ, base, size in f.blocks if typ == _ROOT]
    require(len(roots) == 1, "存档没有唯一的活动库存")
    f, base, size = roots[0]
    require(_ROOT in f.structures and f.structures[_ROOT][0] == size, "库存结构无效")
    flag = data[base + f.field(_ROOT, _USE_BACKUP, 0)[0]]
    require(flag in (0, 1), "活动库存标记无效")
    offset, child = f.field(_ROOT, _BACKUP if flag else _PLAYER, 12)
    array_offset, _ = f.field(child, _ITEMS, 13)
    at = base + offset + array_offset
    require(at + 16 <= base + size, "库存数组位置越界")
    count, capacity = struct.unpack_from(">HH", data, at + 8)
    require(0 < count <= capacity <= 4096, "库存数量无效")
    typ, array, _, _ = f.pointer(data, at, count * 8)
    require(typ == 12, "库存指针数组的类型有误")
    items = []
    seen = set()
    offsets = {}
    for i in range(count):
        typ, item, relative, length = f.pointer(data, array + i*8, 48)
        width = f.structures.get(typ, (0, ()))[0]
        require(width >= 48 and length % width == 0 and relative % width == 0 and relative + width <= length, "库存项目未对齐")
        if typ not in offsets:
            offsets[typ] = [f.field(typ, key, kind, sub)[0] for key, kind, sub in
                            ((_ITEM_ID,11,7), (_SLOT,6,0), (_QUANTITY,31,0), (_GUID,31,0), (_PARENT,31,0))]
        it, sl, q, g, p = offsets[typ]
        guid = data[item+g:item+g+8]
        require(guid not in seen, "库存中有重复的物品标识")
        seen.add(guid)
        items.append(InventoryItem(u32(data,item+it), u32(data,item+sl), struct.unpack_from(">q",data,item+q)[0],
                                   guid, data[item+p:item+p+8]))
    return tuple(items)


@dataclass(frozen=True)
class SaveData:
    path: Path
    data: bytes
    frames: list
    items: tuple


def read_save(path):
    """读取本次选择的存档，发现游戏正在改写时要求重新更新。"""
    path = Path(path)
    before = path.stat()
    require(0x130 <= before.st_size <= 64*1024*1024 and (before.st_size - 0x110) % 16 == 0, "存档长度无效")
    with path.open("rb") as stream:
        raw = stream.read(before.st_size + 1)
    after = path.stat()
    require((before.st_size, before.st_mtime_ns, before.st_ino) == (after.st_size, after.st_mtime_ns, after.st_ino)
            and len(raw) == before.st_size, "游戏正在写入此存档，请稍后再点更新")
    require(u32(raw, 0) == 4, "请选择 PC 版荒野大镖客 2 故事存档（SRDR 开头）")
    data = AES.new(_KEY, AES.MODE_ECB).decrypt(raw[0x110:])
    frames = _frames(data)
    return SaveData(path, data, frames, _inventory(data, frames))
