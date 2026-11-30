(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RDR2MapRenderer = factory();
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  // World coordinates are numbers only. Never allocate a world-sized DOM element,
  // bitmap or transformed layer: the 21617 x 16785 source is drawn in small crops.
  var MAX_PIXELS = 4 * 1024 * 1024;
  var MAX_SIDE = 4096;
  var MAX_CACHE = 48;
  var MAX_REQUESTS = 6;

  function create(canvas, image, version, environment) {
    var env = environment || window;
    // Software 2D avoids repeatedly rasterizing a giant GPU-transformed texture.
    var context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!context) throw new Error("2D map rendering is unavailable");
    var cache = new Map();
    var wanted = [];
    var wantedKeys = new Set();
    var active = 0;
    var frame = null;
    var destroyed = false;
    var sequence = 0;
    var current = null;
    var overview = new env.Image();
    var overviewReady = false;
    var overviewSource = { bitmap: overview, left: 0, top: 0, width: image.width, height: image.height };
    var tiles = image.tiles;

    function schedule() {
      if (!destroyed && frame === null) frame = env.requestAnimationFrame(paint);
    }

    function update(view, width, height) {
      if (destroyed || width <= 0 || height <= 0 || view.scale <= 0) return;
      // Copy the view: a queued image callback must never restore an old view.
      current = { x: view.x, y: view.y, scale: view.scale, width: width, height: height };
      schedule();
    }

    function surfaceSize() {
      var ratio = Math.min(env.devicePixelRatio || 1, 2,
        MAX_SIDE / current.width, MAX_SIDE / current.height,
        Math.sqrt(MAX_PIXELS / (current.width * current.height)));
      var width = Math.max(1, Math.floor(current.width * ratio));
      var height = Math.max(1, Math.floor(current.height * ratio));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      return Math.min(width / current.width, height / current.height);
    }

    function zoomForScale(ratio) {
      var zoom = Math.ceil(tiles.maxZoom + Math.log(current.scale * ratio) / Math.LN2);
      return Math.max(tiles.minZoom, Math.min(tiles.maxZoom, zoom));
    }

    function visibleTiles(zoom, left, top, right, bottom) {
      if (overviewReady && zoom < tiles.detailMinZoom) return [];
      var span = tiles.tileSize * Math.pow(2, tiles.maxZoom - zoom);
      if (right <= left || bottom <= top) return [];
      var list = [];
      for (var y = Math.floor(top / span); y < Math.ceil(bottom / span); y += 1) {
        for (var x = Math.floor(left / span); x < Math.ceil(right / span); x += 1) {
          list.push({ key: zoom + ":" + x + ":" + y, zoom: zoom, x: x, y: y, span: span });
        }
      }
      var centerX = (left + right) / (2 * span), centerY = (top + bottom) / (2 * span);
      return list.sort(function (a, b) {
        return Math.hypot(a.x + .5 - centerX, a.y + .5 - centerY) - Math.hypot(b.x + .5 - centerX, b.y + .5 - centerY);
      });
    }

    function pixelX(x) {
      return Math.max(0, Math.min(canvas.width, Math.round((current.x + x * current.scale) * (canvas.width / current.width))));
    }

    function pixelY(y) {
      return Math.max(0, Math.min(canvas.height, Math.round((current.y + y * current.scale) * (canvas.height / current.height))));
    }

    function drawRegion(left, top, right, bottom, source) {
      // 相邻区域共用相同的物理像素边界；父瓦片和总览都按各自的世界坐标裁剪。
      var dx = pixelX(left), dy = pixelY(top), dr = pixelX(right), db = pixelY(bottom);
      if (dr <= dx || db <= dy) return;
      if (!source) {
        context.fillRect(dx, dy, dr - dx, db - dy);
        return;
      }
      var bitmap = source.bitmap;
      var sourceX = bitmap.naturalWidth / source.width, sourceY = bitmap.naturalHeight / source.height;
      context.drawImage(bitmap, (left - source.left) * sourceX, (top - source.top) * sourceY,
        (right - left) * sourceX, (bottom - top) * sourceY, dx, dy, dr - dx, db - dy);
    }

    function sourceFor(tile) {
      var x = tile.x, y = tile.y;
      for (var zoom = tile.zoom; zoom >= tiles.minZoom; zoom -= 1) {
        var source = cache.get(zoom + ":" + x + ":" + y);
        if (source && source.state === "ready") {
          source.used = sequence;
          return source;
        }
        x = Math.floor(x / 2);
        y = Math.floor(y / 2);
      }
      return overviewReady ? overviewSource : null;
    }

    function makeRoom() {
      if (cache.size < MAX_CACHE) return true;
      var oldest = null;
      cache.forEach(function (entry) {
        if (entry.state !== "loading" && !wantedKeys.has(entry.key) && (!oldest || entry.used < oldest.used)) oldest = entry;
      });
      if (!oldest) return false;
      cache.delete(oldest.key);
      oldest.bitmap.onload = oldest.bitmap.onerror = null;
      oldest.bitmap.src = "";
      return true;
    }

    function load(entry) {
      var bitmap = new env.Image();
      entry.bitmap = bitmap;
      entry.left = entry.x * entry.span;
      entry.top = entry.y * entry.span;
      entry.width = entry.height = entry.span;
      entry.state = "loading";
      entry.used = sequence;
      cache.set(entry.key, entry);
      active += 1;
      bitmap.onload = function () {
        if (destroyed) return;
        entry.state = "ready";
        active -= 1;
        schedule();
      };
      bitmap.onerror = function () {
        if (destroyed) return;
        entry.state = "error";
        entry.retryAt = Date.now() + 10000;
        active -= 1;
        schedule();
      };
      bitmap.src = tiles.root + "/" + entry.zoom + "/" + entry.y + "/" + entry.x + "." + tiles.extension + "?v=" + version;
    }

    function requestTiles() {
      wanted.forEach(function (tile) {
        var entry = cache.get(tile.key);
        if (entry) entry.used = sequence;
        if (active >= MAX_REQUESTS || (entry && (entry.state !== "error" || Date.now() < entry.retryAt))) return;
        if (!entry && !makeRoom()) return;
        load(tile);
      });
    }

    function paint() {
      frame = null;
      if (destroyed || !current) return;
      var ratio = surfaceSize();
      sequence += 1;
      var left = Math.max(0, -current.x / current.scale), top = Math.max(0, -current.y / current.scale);
      var right = Math.min(image.width, (current.width - current.x) / current.scale);
      var bottom = Math.min(image.height, (current.height - current.y) / current.scale);
      // 瓜玛底图本身就是完整分辨率；大陆地图在同一视口内按需切换瓦片。
      wanted = tiles ? visibleTiles(zoomForScale(ratio), left, top, right, bottom) : [];
      wantedKeys = new Set(wanted.map(function (entry) { return entry.key; }));
      context.fillStyle = "#d9bc8e";
      if (right <= left || bottom <= top) {
        context.fillRect(0, 0, canvas.width, canvas.height);
        return;
      }
      var x0 = pixelX(left), x1 = pixelX(right), y0 = pixelY(top), y1 = pixelY(bottom);
      // 移动地图后，只需给地图外的四条边补底色。
      if (y0 > 0) context.fillRect(0, 0, canvas.width, y0);
      if (y1 < canvas.height) context.fillRect(0, y1, canvas.width, canvas.height - y1);
      if (x0 > 0) context.fillRect(0, y0, x0, y1 - y0);
      if (x1 < canvas.width) context.fillRect(x1, y0, canvas.width - x1, y1 - y0);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      var sources = wanted.map(sourceFor);
      var first = sources.length ? sources[0] : (overviewReady ? overviewSource : null);
      if (sources.every(function (source) { return source === first; })) {
        drawRegion(left, top, right, bottom, first);
      } else {
        wanted.forEach(function (tile, i) {
          var x = tile.x * tile.span, y = tile.y * tile.span;
          drawRegion(Math.max(left, x), Math.max(top, y), Math.min(right, x + tile.span),
            Math.min(bottom, y + tile.span), sources[i]);
        });
      }
      requestTiles();
    }

    function contextLost(event) { event.preventDefault(); }
    function contextRestored() { schedule(); }
    canvas.addEventListener("contextlost", contextLost);
    canvas.addEventListener("contextrestored", contextRestored);
    overview.onload = function () { if (!destroyed) { overviewReady = true; schedule(); } };
    overview.onerror = function () { if (!destroyed) { overviewReady = false; schedule(); } };
    overview.src = image.overview + "?v=" + version;

    function destroy() {
      destroyed = true;
      if (frame !== null) env.cancelAnimationFrame(frame);
      overview.onload = overview.onerror = null;
      overview.src = "";
      cache.forEach(function (entry) {
        entry.bitmap.onload = entry.bitmap.onerror = null;
        entry.bitmap.src = "";
      });
      cache.clear();
      canvas.removeEventListener("contextlost", contextLost);
      canvas.removeEventListener("contextrestored", contextRestored);
    }

    return { update: update, destroy: destroy };
  }

  return { create: create };
});
