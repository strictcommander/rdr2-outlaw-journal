"""从当前游戏档案的 PRDR 照片容器读取游戏相机原图。"""

import json
import re
import struct
from pathlib import Path


PHOTO_NAME = re.compile(r"PRDR[0-9]+(?:_[0-9]+)?", re.ASCII)


def _section(stream, offset, end, tag):
    stream.seek(offset)
    header = stream.read(8)
    if header[:4] != tag or len(header) != 8:
        raise ValueError("照片缺少 " + tag.decode("ascii") + " 段")
    length = int.from_bytes(header[4:], "little")
    if offset + 8 + length != end:
        raise ValueError("照片段长度有误")
    return stream.read(length).partition(b"\0")[0].decode("utf-8")


def read_photo(path, with_image=False):
    with path.open("rb") as stream:
        size = stream.seek(0, 2)
        stream.seek(0)
        header = stream.read(300)
        if (len(header) != 300 or header[:4] != b"\0\0\0\x04"
                or header[264:268] != bytes(4) or header[288:292] != b"JPEG"):
            raise ValueError("无法识别游戏照片格式")
        end, meta, title, desc = (272 + n for n in struct.unpack_from("<4I", header, 272))
        capacity, length = struct.unpack_from("<2I", header, 292)
        if not (4 <= length <= capacity and 300 + capacity == meta
                and meta < title < desc < end == size):
            raise ValueError("游戏照片长度有误")
        stream.seek(end - 4)
        if stream.read(4) != b"JEND":
            raise ValueError("游戏照片不完整")
        metadata = json.loads(_section(stream, meta, title, b"JSON"))
        if not isinstance(metadata, dict) or type(metadata.get("inphotomode")) is not bool:
            raise ValueError("无法辨认照片的拍摄模式")
        if metadata["inphotomode"]:
            return None
        label = _section(stream, title, desc, b"TITL")
        if with_image:
            stream.seek(300)
            jpeg = stream.read(length)
            if len(jpeg) != length or not jpeg.startswith(b"\xff\xd8") or not jpeg.endswith(b"\xff\xd9"):
                raise ValueError("游戏照片图像不完整")
            return jpeg
        taken = metadata.get("creat")
        return {"id": path.name, "title": label, "taken": taken if type(taken) is int else None}


def _photo_path(folder, name):
    if not PHOTO_NAME.fullmatch(name):
        raise ValueError("无效的游戏照片名称")
    path = folder / name
    if path.resolve().parent != folder or not path.is_file():
        raise FileNotFoundError("找不到这张游戏照片")
    return path


def gallery(save):
    folder = Path(save).resolve().parent
    photos, errors = [], []
    for path in folder.glob("PRDR*"):
        if not PHOTO_NAME.fullmatch(path.name):
            continue
        try:
            item = read_photo(_photo_path(folder, path.name))
        except (ValueError, OSError) as exc:
            errors.append({"id": path.name, "reason": str(exc)})
        else:
            if item is not None:
                photos.append(item)
    photos.sort(key=lambda item: (item["taken"] or 0, item["id"]), reverse=True)
    return {"photos": photos, "errors": errors}


def original(save, name):
    jpeg = read_photo(_photo_path(Path(save).resolve().parent, name), with_image=True)
    if jpeg is None:
        raise ValueError("这张图片来自拍照模式")
    return jpeg
