(function () {
  "use strict";
  const entries = window.RDR2PlantCatalog;
  const plants = new Map(entries.map(e => [e.id,e]));
  const categories = [
    {id:"plant-habitats", zh:"普通植物", en:"Common plants", exotic:false},
    {id:"orchid-habitats", zh:"稀有植物（异宝兰花）", en:"Rare plants (exotic orchids)", exotic:true}
  ];
  for (const category of categories) category.count = entries.filter(p=>p.exotic===category.exotic).length;
  const isCategory = id => categories.some(c=>c.id===id);
  const categoryFor = plant => categories.find(c=>c.exotic===plant.exotic).id;
  const search = (id,query) => window.RDR2Plants.search(query).filter(plant=>categoryFor(plant)===id);
  const label = (zh,en) => document.documentElement.dataset.lang === "en" ? en : zh;
  const localized = entry => label(entry.zh, entry.en);

  function element(tag, css, text) {
    const node = document.createElement(tag);
    if (css) node.className = css;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(css, text, fn) {
    const node = element("button", css, text);
    node.type = "button";
    node.onclick = fn;
    return node;
  }
  function statusTag(key, text) {
    const node = element("span","map-discovery",text);
    node.dataset.status = key;
    return node;
  }
  function controls(host) {
    host.hidden = false;
    const count = element("output"); count.id = "map-plant-count"; count.setAttribute("aria-live","polite");
    host.replaceChildren(count);
  }
  function choices(list, layer, category, query, status, statusLabel, choose) {
    const matches = search(category,query), count = document.getElementById("map-plant-count");
    count.hidden = false; count.textContent = matches.length + label(" 种植物 · 图鉴顺序"," plants · compendium order");
    layer.replaceChildren();
    list.replaceChildren(...matches.map(plant => {
      const name = element("span","map-species-name");
      name.append(element("strong",null,localized(plant)),element("small",null,label(plant.en,plant.zh)));
      const recipes = window.RDR2Plants.matchingRecipes(plant,query);
      if (recipes.length) {
        const shown = recipes.slice(0,2).map(localized).join(label("、",", "));
        name.append(element("small",null,shown+(recipes.length>2 ? " +"+(recipes.length-2) : "")));
      }
      const row = button("map-animal-choice map-species-choice",null,()=>choose(plant.id));
      row.dataset.plant = plant.id;
      const state = status(plant.id);
      row.append(element("span","map-species-number",String(plant.number).padStart(2,"0")),name,statusTag(state,statusLabel(state)));
      return row;
    }));
    if (!matches.length) list.append(element("p","map-empty",label("没有匹配的植物或可制物品","No matching plants or products")));
  }
  function guide(plant, state, statusLabel, back, query) {
    document.getElementById("map-plant-count").hidden = true;
    const box = element("section","map-animal-guide map-plant-guide");
    const heading = element("div","map-animal-heading"), title = element("h3",null,localized(plant));
    title.tabIndex = -1;
    heading.append(title,button("map-plant-back map-step-back",label("返回上一步","Back"),back));
    const meta = element("div","map-species-meta");
    meta.append(element("span",null,label("图鉴 ","Entry ")+String(plant.number).padStart(2,"0")+" · "+label(plant.en,plant.zh)),statusTag(state,statusLabel(state)));
    box.append(heading,meta,element("h4",null,label("去哪找","Where to look")),element("p","map-habitat-text",localized(plant.location)));
    const refs = element("div","map-animal-sources");
    const a = element("a",null,label("采集点原图","Original location map"));
    a.href=plant.map; a.target="_blank"; a.rel="noopener"; refs.append(a);
    box.append(refs,element("h4",null,label("游戏内功效与用途","In-game effects and uses")),element("p",null,localized(plant.effects)));
    if (plant.recipes.length) {
      box.append(element("h4",null,label("可制作的物品","Craftable items")));
      const list = element("ul","map-plant-recipes");
      const matches = window.RDR2Plants.matchingRecipes(plant,query);
      for (const recipe of [...matches,...plant.recipes.filter(r=>!matches.includes(r))]) {
        const row = element("li");
        row.append(element("strong",null,localized(recipe)),element("small",null,window.RDR2Plants.ingredients(recipe,label("zh","en"))));
        list.append(row);
      }
      box.append(list);
    }
    box.append(element("h4",null,label("可定位的采集点","Mapped collection sites")+" ("+plant.points.length+")"));
    return box;
  }
  window.RDR2MapData.categories.push(...categories);
  for (const plant of entries) {
    const guidePoints=plant.points.filter(point=>point.guideImage).length;
    for (const [i, point] of plant.points.entries()) {
      window.RDR2MapData.markers.push({...point,category:categoryFor(plant),subgroupId:plant.id,navigationOnly:true,
        ...window.RDR2MapData.locationName(i+1, i===0 && guidePoints===1 && point.guideImage),
        detailZh:point.zh || "",detailEn:point.en || ""});
    }
  }
  window.RDR2PlantMap = {categories,isCategory,categoryFor,plants,controls,choices,guide,search};
})();
