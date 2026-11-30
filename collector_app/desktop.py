"""桌面入口与只对本窗口提供服务的本地接口。"""
import argparse
import ctypes
import json
import mimetypes
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, unquote, urlsplit

from library import Library, list_saves
from photos import gallery, original

ROOT = Path(__file__).resolve().parent


def make_server(library, port=0):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def output(self, code, content, mime, private_photo=False):
            self.send_response(code)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(content)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "no-store" if private_photo or mime.startswith("application/json") else "private, max-age=3600")
            self.end_headers()
            try:
                self.wfile.write(content)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def reply(self, value, code=200):
            self.output(code, json.dumps(value, ensure_ascii=False, allow_nan=False).encode("utf-8"), "application/json; charset=utf-8")

        def serve(self, post):
            host = f"127.0.0.1:{self.server.server_port}"
            if self.headers.get("Host") != host or self.headers.get("Origin", f"http://{host}") != f"http://{host}":
                return self.reply({"error":"仅允许本机窗口访问"}, 403)
            parsed = urlsplit(self.path)
            path = unquote(parsed.path)
            if not path.startswith("/api/"):
                if post:
                    return self.reply({"error":"无效操作"}, 405)
                base = ROOT / "web"
                target = (base / (path.strip("/") or "index.html")).resolve()
                if not target.is_relative_to(base.resolve()) or not target.is_file():
                    return self.reply({"error":"找不到该资源"}, 404)
                mime = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
                if mime.startswith("text/"):
                    mime += "; charset=utf-8"
                return self.output(200, target.read_bytes(), mime)
            body = {}
            if post:
                if self.headers.get_content_type() != "application/json":
                    return self.reply({"error":"请求格式应为 JSON"}, 415)
                length = int(self.headers.get("Content-Length", 0))
                if not 0 <= length <= 2_000_000:
                    return self.reply({"error":"请求过大"}, 413)
                body = json.loads(self.rfile.read(length) or b"{}")
                if not isinstance(body, dict):
                    raise ValueError("请求格式错误")
            if not post and path == "/api/saves":
                return self.reply(list_saves())
            if not post and (path == "/api/photos" or path.startswith("/api/photos/")):
                with library.lock:
                    save = library.data["current"]
                if not save or parse_qs(parsed.query).get("save") != [save]:
                    return self.reply({"error": "当前存档已改变，请重新打开照片"}, 409)
                if path == "/api/photos":
                    return self.reply(gallery(save))
                return self.output(200, original(save, path[len("/api/photos/"):]), "image/jpeg", private_photo=True)
            with library.lock:
                if not post and path == "/api/state":
                    value = library.state()
                elif post and path in ("/api/select", "/api/update"):
                    if path.endswith("update") and body.get("path") and body["path"] != library.data["current"]:
                        raise ValueError("当前存档已改变")
                    dest = body.get("path") if path.endswith("select") else library.data["current"]
                    value = library.refresh(dest, body.get("account"))
                elif post and path == "/api/resolve":
                    value = library.resolve(body["choices"])
                elif post and path == "/api/cancel":
                    value = library.cancel()
                elif post and path in ("/api/manual","/api/notes"):
                    value = library.edit(body, note=path.endswith("notes"))
                elif not post and path == "/api/materials":
                    from trapper import summarize
                    state = library.state()
                    params = parse_qs(parsed.query)
                    merchant = params.get("merchant", ["trapper"])[0]
                    if merchant not in ("trapper", "pearson"):
                        raise ValueError("未知的制作人")
                    trap = state["snapshot"].get(merchant)
                    scope = params.get("scope", ["all"])[0]
                    selected = params.get("item")
                    if selected and (scope != "all" or not trap or not set(selected) <= {row["id"] for row in trap["items"]}):
                        raise ValueError("未知的制作范围")
                    if selected is None and trap and scope != "all":
                        groups = {g["id"]:g["items"] for g in trap["groups"]}
                        selected = groups.get(scope)
                        if selected is None:
                            if scope not in {r["id"] for r in trap["items"]}:
                                raise ValueError("未知的制作范围")
                            selected = [scope]
                    value = {"materials": summarize(trap, selected, state["effective"]["checks"]) if trap else []}
                else:
                    return self.reply({"error":"未知接口"}, 404)
            self.reply(value)

        def dispatch(self, post):
            try:
                self.serve(post)
            except (OSError, ValueError, KeyError, TypeError, IndexError, RuntimeError) as err:
                self.reply({"error":str(err) or type(err).__name__}, 400)

        def do_GET(self):
            self.dispatch(False)

        def do_POST(self):
            self.dispatch(True)

    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.daemon_threads = False
    return server


def open_host_pipe():
    # 无控制台的 Windows 服务也能读取桌面窗口传入的标准输入管道。
    import msvcrt
    get_handle = ctypes.windll.kernel32.GetStdHandle
    get_handle.restype = ctypes.c_void_p
    handle = get_handle(-10)
    if not handle or ctypes.windll.kernel32.GetFileType(ctypes.c_void_p(handle)) != 3:
        raise ValueError("启动服务时缺少桌面窗口管道")
    return os.fdopen(msvcrt.open_osfhandle(handle, os.O_RDONLY | os.O_BINARY), "rb", buffering=0)


def stop_with_window(pipe, server):
    try:
        with pipe:
            while pipe.read(1):
                pass
    finally:
        server.shutdown()


def publish_ready(path, payload):
    staging = path.with_suffix(".writing")
    with staging.open("x", encoding="utf-8") as stream:
        json.dump(payload, stream, ensure_ascii=False)
    staging.rename(path)


def main():
    cmd = argparse.ArgumentParser()
    cmd.add_argument("--state-dir", type=Path, required=True)
    cmd.add_argument("--serve", action="store_true", required=True)
    cmd.add_argument("--port", type=int, default=0)
    cmd.add_argument("--ready-file", type=Path)
    args = cmd.parse_args()
    try:
        from PySide6.QtCore import QLockFile
        args.state_dir.mkdir(parents=True, exist_ok=True)
        lock = QLockFile(str(args.state_dir / "application.lock"))
        if not lock.tryLock(0):
            raise ValueError("此进度库已在另一个窗口打开，请先关闭原窗口")
        try:
            with make_server(Library(args.state_dir), args.port) as server:
                if args.ready_file:
                    pipe = open_host_pipe()
                    publish_ready(args.ready_file, {"port": server.server_port})
                    Thread(target=stop_with_window, args=(pipe, server), daemon=True).start()
                server.serve_forever()
        finally:
            lock.unlock()
    except Exception as error:
        if args.ready_file and not args.ready_file.exists():
            publish_ready(args.ready_file, {"error": str(error)})
            raise SystemExit(1) from error
        raise


if __name__ == "__main__":
    main()
