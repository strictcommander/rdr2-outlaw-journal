// 逐像素检查地图绘制边界；主动控制瓦片到达顺序，复现总览、父图和目标图混用。
const assert = require("node:assert/strict");
const {test} = require("node:test");
const {create} = require("./web/assets/js/map-renderer.js");

function fixture() {
  const images = new Map();
  let frame, draws;
  class Bitmap {
    set src(url) {
      this.path = url.split("?")[0];
      if (this.path) images.set(this.path, this);
    }
  }
  const env = {
    Image: Bitmap, devicePixelRatio: 1.5,
    requestAnimationFrame(fn) { frame = fn; return 1; },
    cancelAnimationFrame() { frame = undefined; }
  };
  const ctx = {
    fillRect(...rect) { draws.push({path: "paper", rect}); },
    drawImage(bitmap, ...args) { draws.push({path: bitmap.path, crop: args.slice(0, 4), rect: args.slice(4)}); }
  };
  const canvas = {getContext: () => ctx, addEventListener() {}, removeEventListener() {}};
  const image = {width: 21617, height: 16785, overview: "overview",
    tiles: {tileSize: 1024, minZoom: 0, maxZoom: 5, detailMinZoom: 3, root: "tiles", extension: "jpg"}};
  const renderer = create(canvas, image, 5, env);
  function load(path) {
    const bmp = images.get(path);
    assert.ok(bmp, path);
    bmp.naturalWidth = path === "overview" ? 1600 : 1024;
    bmp.naturalHeight = path === "overview" ? 1242 : 1024;
    bmp.onload();
  }
  function paint() {
    draws = [];
    assert.ok(frame);
    const fn = frame; frame = undefined; fn();
    const pixels = new Uint8Array(canvas.width * canvas.height);
    for (const {rect: [x, y, w, h]} of draws) {
      assert.ok(x >= 0 && y >= 0 && x+w <= canvas.width && y+h <= canvas.height);
      for (let row = y; row < y+h; row++)
        for (let col = x; col < x+w; col++) pixels[row*canvas.width+col]++;
    }
    assert.ok(pixels.every(n => n === 1), "每个物理像素应恰好绘制一次");
    return draws;
  }
  return {set: (x,y,scale) => renderer.update({x,y,scale}, 600, 410), load, paint, images};
}

test("最接近的已加载来源，逐步替换总览和父瓦片", () => {
  const f = fixture();
  f.load("overview");
  f.set(-575, -100, 0.15);
  assert.deepEqual(f.paint().map(x => x.path), ["overview"]);
  f.load("tiles/3/0/0.jpg");
  f.set(-1040, -200, 0.3);
  assert.deepEqual(new Set(f.paint().map(x => x.path)), new Set(["overview", "tiles/3/0/0.jpg"]));
  f.load("tiles/4/0/2.jpg");
  const mixed = f.paint();
  assert.deepEqual(new Set(mixed.map(x => x.path)), new Set(["tiles/3/0/0.jpg","tiles/4/0/2.jpg"]));
  for (const path of f.images.keys()) if (path.startsWith("tiles/4/")) f.load(path);
  assert.ok(f.paint().every(x => x.path.startsWith("tiles/4/")));
});

test("低倍、地图右下边缘及完全移出地图时无空隙和重复", () => {
  const f = fixture();
  f.load("overview");
  f.set(55.3, 15.3, 0.0201);
  assert.equal(f.paint().filter(x => x.path === "overview").length, 1);
  f.set(70.35 - 21100*0.7, 40.2 - 16400*0.7, 0.7);
  f.paint();
  for (const path of f.images.keys()) if (path.startsWith("tiles/5/")) f.load(path);
  const edge = f.paint();
  const last = edge.find(x => x.path === "tiles/5/16/21.jpg");
  assert.ok(last);
  assert.equal(last.crop[0]+last.crop[2], 21617%1024);
  assert.equal(last.crop[1]+last.crop[3], 16785%1024);
  assert.ok(edge.some(x => x.path === "paper"));
  f.set(900, 900, 1);
  assert.deepEqual(f.paint().map(x => x.path), ["paper"]);
});
