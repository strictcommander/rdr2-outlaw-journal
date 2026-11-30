"""验收读档、冲突和跨存档保存。以独立临时进度库运行。"""
import json
from pathlib import Path
import tempfile
from threading import Thread
import unittest
from unittest.mock import patch
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from desktop import make_server
from library import Library, list_saves, read_snapshot, save_title, stamp
from save_reader import read_save
from steam_account import accounts, read_steam
from trapper import read_trapper, summarize
from photos import gallery, original


class Acceptance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.paths = [Path(row["path"]) for row in list_saves()["saves"]]

    @property
    def a(self):
        if not self.paths:
            self.skipTest("本机未发现用于读档验收的故事存档")
        return self.paths[0]

    @property
    def b(self):
        if len(self.paths) < 2:
            self.skipTest("跨存档验收需要两个实际存档")
        return self.paths[1]

    def setUp(self):
        self.root = Path(tempfile.mkdtemp(prefix="rdr2-check-"))
        self.lib = Library(self.root)

    def test_slots(self):
        self.assertEqual(len(set(self.paths)), len(self.paths))
        self.assertTrue(all(s["title"] for s in list_saves()["saves"]))
        self.assertFalse(self.lib.file.exists())

    def test_save_title_spacing(self):
        def header(title):
            return bytes(4) + (title + "\0").encode("utf-16-le")
        name = "地质学入门：第\u00a02\u00a0部分"
        self.assertEqual(save_title(header(name)), name)
        self.assertEqual(save_title(header("第一章\u3000尾声")), "第一章\u3000尾声")
        self.assertEqual(save_title(header("任务\x01名称")), "")

    def test_save_inventory(self):
        if not self.paths:
            self.skipTest("本机未发现用于读档验收的故事存档")
        for path in self.paths[:3]:
            save = read_save(path)
            t = read_trapper(save)
            self.assertEqual(len(t["items"]), 116)
            owner, = [row.guid for row in save.items if row.id == 0x4F31C2D3 and row.slot == 0xDEA71BFA and row.quantity > 0]
            stock = {row.id:row.quantity for row in save.items if row.parent == owner and row.slot == 0xAEEE1782}
            self.assertEqual(t["stockKinds"], sum(qty > 0 for qty in stock.values()))
            for key, material in t["materials"].items():
                self.assertEqual(material["stock"], stock.get(int(key, 16), 0))

    def test_set_missing(self):
        t = read_trapper(read_save(self.a))
        group = next(g for g in t["groups"] if g["id"] == "trc1")
        # 给这组配方指定固定测试库存，不随玩家后来卖皮或制作服装而改变预期值。
        for material in t["materials"].values():
            material["stock"] = 0 if material["nameEn"] in ("Perfect Rabbit Pelt", "Perfect Bull Hide") else 10
        unowned = dict.fromkeys(group["items"], False)
        short = {(m["nameEn"],m["missing"]) for m in summarize(t, group["items"], unowned) if m["missing"]}
        self.assertEqual(short, {("Perfect Rabbit Pelt", 2), ("Perfect Bull Hide", 1)})

    def test_pearson(self):
        snapshot, _ = read_snapshot(self.a, None)
        ledger = snapshot["pearson"]
        self.assertEqual((len(ledger["items"]), len(ledger["materials"])), (24, 28))
        save = read_save(self.a)
        owner, = [r.guid for r in save.items if r.id == 0x4F31C2D3 and r.slot == 0xDEA71BFA and r.quantity > 0]
        stock = {r.id: r.quantity for r in save.items if r.slot == 0x550898DE and r.parent == owner}
        for key, material in ledger["materials"].items():
            self.assertEqual(material["stock"], stock.get(int(key, 16), 0))
        all_missing = dict.fromkeys([r["id"] for r in ledger["items"]], False)
        bags = next(g["items"] for g in ledger["groups"] if g["id"] == "satchels")
        deer = next(r for r in summarize(ledger, bags, all_missing) if r["id"] == "c24749a2")
        self.assertEqual((deer["required"], deer["missing"]), (7, max(0, 7 - deer["stock"])))

    def test_camera_files(self):
        from struct import pack
        header = bytearray(300)
        header[:4] = bytes([0,0,0,4])
        picture = bytes.fromhex("ffd8ffdbffd9")
        def section(tag, data):
            return tag + pack("<I", len(data) + 1) + data + bytes(1)
        for index, mode in enumerate((False, True)):
            metadata = section(b"JSON", json.dumps({"inphotomode":mode, "creat":100}).encode())
            title = section(b"TITL", "瓦伦丁".encode())
            description = section(b"DESC", b"")
            meta = 300 + len(picture)
            end = meta + len(metadata) + len(title) + len(description) + 4
            header[272:288] = pack("<4I", end - 272, meta - 272, meta + len(metadata) - 272, meta + len(metadata) + len(title) - 272)
            header[288:] = b"JPEG" + pack("<2I", len(picture), len(picture))
            (self.root / f"PRDR{index}").write_bytes(header + picture + metadata + title + description + b"JEND")
        (self.root / "PRDR2").write_bytes(b"JPEG")
        slot = self.root / "SRDR30000"
        result = gallery(slot)
        self.assertEqual(result["photos"], [{"id":"PRDR0","title":"瓦伦丁","taken":100}])
        self.assertEqual([e["id"] for e in result["errors"]], ["PRDR2"])
        self.assertEqual(original(slot, "PRDR0"), picture)
        for name in ("PRDR1","../PRDR0","SRDR30000"):
            with self.assertRaises(ValueError):
                original(slot, name)

    def test_manual_scope_and_restart(self):
        b_original = self.lib.refresh(self.b)["effective"]["checks"]["trc1_1"]
        chosen = not self.lib.refresh(self.a)["effective"]["checks"]["trc1_1"]
        self.lib.edit({"section":"checks", "id":"trc1_1", "value":chosen})
        self.lib.edit({"section":"checks", "id":"trc1_1","value":"留给这套"},note=True)
        b = self.lib.refresh(self.b)
        self.assertEqual(b["effective"]["checks"]["trc1_1"], b_original)
        self.assertNotIn("trc1_1", b["notes"]["checks"])
        self.assertEqual(self.lib.refresh(self.a)["conflicts"][0]["id"], "trc1_1")
        self.lib.resolve({"checks:trc1_1":"manual"})
        reopened = Library(self.root).state()
        self.assertEqual(reopened["effective"]["checks"]["trc1_1"], chosen)
        self.assertEqual(reopened["notes"]["checks"]["trc1_1"], "留给这套")

    def test_reread_only_on_request(self):
        calls = []
        def reader(file, account):
            calls.append(file)
            return read_snapshot(file, account)
        lib = Library(self.root, reader)
        lib.refresh(self.a)
        lib.state()
        self.assertEqual(len(calls),1)
        lib.edit({"section":"compendium", "id":"animals-1", "value":not lib.state()["effective"]["compendium"]["animals-1"]})
        before = lib.state()["updated"]
        pending = lib.refresh(self.a)
        self.assertEqual(len(calls),3)
        self.assertEqual(pending["updated"], before)
        lib.cancel()
        self.assertEqual(lib.state()["updated"],before)
        lib.refresh(self.a)
        lib.resolve({"compendium:animals-1":"auto"})
        self.assertNotIn("animals-1", lib.state()["manual"]["compendium"])

    def test_bad_file_preserves_state(self):
        good = self.lib.refresh(self.a)
        raw = self.root/"broken-SRDR"
        raw.write_bytes(b"broken")
        with self.assertRaises(ValueError):
            self.lib.refresh(raw)
        self.assertEqual(self.lib.state(),good)

    def test_steam(self):
        local_accounts = accounts()
        if not local_accounts:
            self.skipTest("本机未发现可验证的 Steam 成就缓存")
        a = read_steam(local_accounts[0])
        self.assertTrue(a["available"])
        self.assertEqual(len(a["achievements"]), 51)
        self.assertEqual(sum(r["online"] for r in a["achievements"]),17)
        self.assertEqual(sum(bool(row["unlocked"]) for row in a["achievements"]),a["unlocked"])

    def test_steam_unavailable(self):
        with patch("steam_account.cache_dir", return_value=self.root):
            result = read_steam()
        self.assertFalse(result["available"])
        self.assertEqual(len(result["achievements"]),51)
        self.assertTrue(all(row["unlocked"] is None for row in result["achievements"]))

    def test_coats(self):
        state = self.lib.refresh(self.a)
        coats = {k:v for k, v in state["effective"]["compendium"].items() if k.startswith("horsecoat-")}
        self.assertEqual(len(coats), 72)
        expected = {key:value for horse in state["snapshot"]["progress"]["details"]["compendium"]
                    for key,value in horse.get("coats", {}).items()}
        self.assertEqual(coats, expected)

    def test_partial_choices_keep_previous_commit(self):
        initial = self.lib.refresh(self.a)["effective"]["checks"]
        choices = {item:not initial[item] for item in ("trc1_1", "trc1_2")}
        self.lib.edit({"changes":[{"section":"checks","id":item,"value":value} for item,value in choices.items()]})
        pending = self.lib.refresh(self.a)
        self.assertEqual(len(pending["conflicts"]),2)
        with self.assertRaises(ValueError):
            self.lib.resolve({"checks:trc1_1":"auto"})
        self.assertEqual(len(self.lib.state()["conflicts"]),2)
        self.assertEqual(Library(self.root).state()["effective"]["checks"]["trc1_1"], choices["trc1_1"])
        resolved = self.lib.resolve({"checks:trc1_1":"auto", "checks:trc1_2":"manual"})
        self.assertEqual(resolved["effective"]["checks"]["trc1_1"], initial["trc1_1"])
        self.assertEqual(resolved["effective"]["checks"]["trc1_2"], choices["trc1_2"])

    def test_stale_edit_rejected(self):
        self.lib.refresh(self.a)
        original = self.lib.refresh(self.b)["effective"]["checks"]["trc1_1"]
        with self.assertRaises(ValueError):
            self.lib.edit({"path":str(self.a),"section":"checks","id":"trc1_1","value":not original})
        self.assertEqual(self.lib.state()["effective"]["checks"]["trc1_1"], original)

    def test_http(self):
        svc = make_server(self.lib)
        thread = Thread(target=svc.serve_forever, daemon=True)
        thread.start()
        url = f"http://127.0.0.1:{svc.server_port}"
        try:
            start = stamp(self.a)
            with urlopen(url+"/api/state") as res:
                self.assertEqual(json.load(res)["path"],"")
            with urlopen(Request(url+"/api/select",data=json.dumps({"path":str(self.a)}).encode(),headers={"Content-Type":"application/json"})) as res:
                self.assertGreater(json.load(res)["snapshot"]["progress"]["coverage"]["compendiumKnown"],500)
            with urlopen(url+"/api/materials?scope=trc1_2") as res:
                self.assertTrue(json.load(res)["materials"])
            with self.assertRaises(HTTPError):
                urlopen(Request(url+"/api/state",headers={"Origin":"http://example.invalid"}))
            self.assertEqual(stamp(self.a),start)
        finally:
            svc.shutdown()
            svc.server_close()


if __name__ == "__main__":
    unittest.main()
