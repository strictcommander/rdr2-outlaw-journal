(() => {
  "use strict";
  let catalog;
  const types = {
    trinket: ["黑市制作 · 小饰品", "Fence · Trinket"],
    talisman: ["黑市制作 · 护身符", "Fence · Talisman"],
    pickup: ["野外拾取", "World pickup"],
    treasure: ["藏宝奖励", "Treasure reward"],
    mission: ["任务奖励", "Mission reward"],
    edition: ["版本奖励", "Edition bonus"]
  };
  const node = (tag, text, cls) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (cls) element.className = cls;
    return element;
  };
  const sourceLink = (url, english) => {
    const link = node("a", english ? "Source" : "出处", "fence-source");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  };

  async function load() {
    const response = await fetch("assets/fence.json");
    if (!response.ok) throw Error("无法加载黑市配方（" + response.status + "）");
    catalog = await response.json();
  }

  function searchText(id) {
    const item = catalog.items[id];
    if (!item) return "";
    return [...types[item.type], item.zh, item.en, ...Object.keys(item.recipe || {}).flatMap(key => {
      const m = catalog.materials[key];
      return [m.zh, m.en, ...(m.aliases || []), m.whereZh, m.whereEn];
    })].filter(Boolean).join(" ");
  }

  function render(id, english) {
    const item = catalog.items[id];
    if (!item) return "";
    const L = (zh, en) => english ? en : zh;
    const state = window.collectorState;
    const progress = state?.snapshot?.progress;
    const fence = progress?.details?.fence;
    const title = types[item.type][english ? 1 : 0];
    if (!item.recipe) {
      const p = node("p", title + " · " + L(item.zh, item.en), "fence-pickup");
      p.append(" ", sourceLink(item.source, english));
      return p.outerHTML;
    }
    const parts = Object.entries(item.recipe);
    const fee = "$" + (item.feeCents / 100).toFixed(2);
    const made = progress?.checks?.[id];
    let status = "";
    if (made === true) status = L("已制成", "Crafted");
    else if (fence) {
      const missing = parts.filter(([key, need]) => fence.stock[key] < need).length;
      status = missing ? L("背包缺 " + missing + " 种材料", missing + " material types short in satchel")
                       : L("背包材料已齐", "Satchel materials ready");
    } else status = state?.path ? L("更新后可查看背包", "Update to read satchel") : L("选档后可查看背包", "Choose a save for satchel counts");
    const box = node("details", "", "fence-recipe");
    box.append(node("summary", [title, status, L("标准加工费 ", "Base fee ") + fee].join(" · ")));
    const table = node("table");
    const head = table.createTHead().insertRow();
    for (const label of [L("材料", "Material"), L("消耗", "Required"), L("背包现有", "In satchel"), L("获取地点", "Where to get it")]) {
      const th = node("th", label);
      th.scope = "col";
      head.append(th);
    }
    const body = table.createTBody();
    for (const [key, need] of parts) {
      const material = catalog.materials[key];
      const row = body.insertRow();
      row.insertCell().textContent = L(material.zh, material.en);
      row.insertCell().textContent = String(need);
      row.insertCell().textContent = fence ? String(fence.stock[key]) : "—";
      const where = row.insertCell();
      if (material.marker?.startsWith("la")) where.append(L("剥取传说动物。", "Skin the legendary animal. "));
      where.append(L(material.whereZh, material.whereEn), " ");
      if (material.marker) {
        const map = node("a", L("看地图", "Show on map"), "map-location-link");
        map.href = "map.html?marker=" + encodeURIComponent(material.marker);
        where.append(map, " ");
      }
      where.append(sourceLink(material.source, english));
    }
    box.append(table);
    const foot = node("div", L("黑市加工费 ", "Fence fee ") + fee, "fence-cost");
    if (fence) foot.append(L(" · 当前现金 ", " · Cash on hand ") + "$" + (fence.cashCents / 100).toFixed(2));
    foot.append(" ", sourceLink(item.source, english));
    box.append(foot);
    return box.outerHTML;
  }

  window.RDR2Fence = {load, render, searchText, get catalog() { return catalog; }};
})();
