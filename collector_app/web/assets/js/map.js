(function () {
  "use strict";

  var DATA = window.RDR2MapData;
  var embedded = new URLSearchParams(window.location.search).get("embed") === "1";
  var compact = new URLSearchParams(window.location.search).get("compact") === "1";
  var embedExpanded = !compact;
  var LANG_KEY = "rdr2-full-checklist-lang";
  var THEME_KEY = "rdr2-full-checklist-theme";
  var CHECKLIST_KEY = "rdr2-full-checklist-v2";
  var COMPENDIUM_KEY = "rdr2-compendium-v1";
  var root = document.getElementById("map-root");
  var lang = readSetting(LANG_KEY, "zh") === "en" ? "en" : "zh";
  var theme = readSetting(THEME_KEY, "");
  var requestedAnimal = new URLSearchParams(location.search).get("animal") || "";
  var requestedSpecies = new URLSearchParams(location.search).get("species") || "";
  var parameters = new URLSearchParams(location.search);
  var plantMap = window.RDR2PlantMap;
  var requestedPlant = parameters.get("plant");
  var fishMap = window.RDR2FishMap, fishCategory = fishMap.category.id;
  var requestedFish = parameters.get("fish");
  var speciesCategory = "species-habitats";
  var filter = embedded ? "" : speciesCategory;
  var subfilter = requestedSpecies;
  if (!embedded && requestedFish) {
    filter = fishCategory;
    subfilter = fishMap.fish.has(requestedFish) ? requestedFish : "";
  }
  if (!embedded && requestedPlant) {
    subfilter = plantMap.plants.has(requestedPlant) ? requestedPlant : "";
    filter = subfilter ? plantMap.categoryFor(plantMap.plants.get(subfilter)) : "plant-habitats";
  }
  var materialFilter = "";
  var query = "";
  var discoveryFilter = "";
  var guarmaOnly = false;
  var animalSearch = window.collectorAnimalSearch;
  var materialTerms = animalSearch.build(window.collectorHabitatAnimals, window.collectorMaterialNames);
  var recipeNames = new Map(), speciesByMaterial = new Map();
  Object.entries(window.collectorMaterialNames).forEach(function ([name, id]) {
    if (name === id) return;
    if (!recipeNames.has(id)) recipeNames.set(id, []);
    recipeNames.get(id).push(name);
  });
  window.RDR2AnimalCatalog.forEach(function (entry) {
    if (!entry.materialId) return;
    if (!speciesByMaterial.has(entry.materialId)) speciesByMaterial.set(entry.materialId, []);
    speciesByMaterial.get(entry.materialId).push(entry.id);
  });
  if (!requestedSpecies && speciesByMaterial.has(requestedAnimal)) {
    var providers = speciesByMaterial.get(requestedAnimal);
    if (providers.length === 1) subfilter = providers[0];
    else materialFilter = requestedAnimal;
  }
  var species = new Map(window.RDR2AnimalCatalog.map(function (entry, index) {
    var names = [entry.zh, entry.en].map(animalSearch.normalize);
    var material = materialTerms.get(entry.materialId);
    var terms = new Set(names), exact = new Set(names);
    if (material) {
      // 多个物种交同一种皮，只共享配方原名。性别、品种等具体名称属于各自的图鉴条目。
      var rawNames = recipeNames.get(entry.materialId);
      var shared = speciesByMaterial.get(entry.materialId).length === 1 ? material.terms : [material.zh, material.en].concat(rawNames);
      shared.forEach(function (name) { terms.add(animalSearch.normalize(name)); });
      rawNames.forEach(function (name) {
        var chinese = /[\u3400-\u9fff]/.test(name);
        var base = chinese ? material.zh : material.en, full = chinese ? entry.zh : entry.en;
        if (name.includes(base)) {
          var specific = animalSearch.normalize(name.replace(base, full));
          terms.add(specific); exact.add(specific);
        }
      });
    }
    return [entry.id, Object.assign({}, entry, {number: index + 1, names: names, exact: exact, terms: Array.from(terms)})];
  }));
  var exactMarkers = new Map(DATA.markers.map(function (marker) { return [marker.id, marker]; }));
  var selectedId = "";
  var requestedMarker = exactMarkers.get(parameters.get("marker"));
  if (!embedded && requestedMarker) {
    filter = requestedMarker.category;
    subfilter = requestedMarker.subgroupId || "";
    selectedId = requestedMarker.id;
  }
  var requestedPlace = exactMarkers.get(new URLSearchParams(location.search).get("place"));
  if (requestedPlace && requestedPlace.navigationOnly) {
    filter = requestedPlace.category;
    subfilter = requestedPlace.subgroupId || "";
    selectedId = requestedPlace.id;
  }
  var activeRegion = "mainland";
  var activeImage = DATA.image;
  var view = { scale: 1, fit: 1, x: 0, y: 0 };
  var pointers = {};
  var drag = null;
  var renderer = null;
  var viewportObserver;
  var checklistState = readJson(CHECKLIST_KEY);
  var compendiumState = readJson(COMPENDIUM_KEY);
  var COMPENDIUM_LINKS = {
    la1:"animals-165",la2:"animals-164",la3:"animals-177",la4:"animals-168",la5:"animals-169",la6:"animals-171",la7:"animals-173",la8:"animals-172",la9:"animals-174",la10:"animals-166",la11:"animals-178",la12:"animals-175",la13:"animals-163",la14:"animals-170",la15:"animals-176",la16:"animals-167",
    lf1:"fish-25",lf2:"fish-22",lf3:"fish-27",lf4:"fish-28",lf5:"fish-18",lf6:"fish-23",lf7:"fish-16",lf8:"fish-17",lf9:"fish-30",lf10:"fish-21",lf11:"fish-20",lf12:"fish-19",lf13:"fish-24",lf14:"fish-26",
    tk1:"equipment-23",tk2:"equipment-24",tk3:"equipment-25",tk4:"equipment-26",tk5:"equipment-27",tk6:"equipment-28",tk7:"equipment-29",tk8:"equipment-38",tk9:"equipment-31",tk10:"equipment-32",tk11:"equipment-22",tk12:"equipment-36",tk13:"equipment-18",tk14:"equipment-21",tk15:"equipment-19",tk16:"equipment-20",tk17:"equipment-34",tk18:"equipment-40",tk19:"equipment-41",tk20:"equipment-43",tk21:"equipment-39",tk22:"equipment-42",tk23:"equipment-37",tk24:"equipment-30",tk25:"equipment-35",tk26:"equipment-33"
  };

  function readSetting(key, fallback) {
    try { return window.collectorStore.getItem(key) || fallback; } catch (error) { return fallback; }
  }

  function readJson(key) {
    try { return JSON.parse(window.collectorStore.getItem(key) || "{}"); } catch (error) { return {}; }
  }

  function writeJson(key, value) {
    try { window.collectorStore.setItem(key, JSON.stringify(value)); } catch (error) {}
  }

  function L(zh, en) { return lang === "en" ? en : zh; }
  function markerName(marker) {
    if (filter !== speciesCategory || !subfilter) return categoryName(marker);
    var ids = species.get(subfilter).markerIds, number = ids.indexOf(marker.id) + 1;
    var soleGuide = number === 1 && marker.guideImage && ids.filter(id=>exactMarkers.get(id).guideImage).length === 1;
    return categoryName(DATA.locationName(number,soleGuide));
  }
  function markerDetail(marker) {
    var text = lang === "en" ? marker.detailEn : marker.detailZh;
    if (marker.missionId) return text + " · " + missionPhase(marker);
    if (!marker.fenceMaterial) return text;
    var progress = window.collectorState.snapshot?.progress;
    var held = progress?.details?.fence?.stock[marker.fenceMaterial];
    if (held == null) return text + L(" · 更新存档可查看背包数量", " · Update the save for satchel counts");
    var made = progress.checks[marker.fenceProduct];
    return text + L(" · 背包现有 ", " · In satchel: ") + held
      + (made === true ? L(" · 护身符已制成", " · Talisman crafted") : made === false ? L(" · 护身符未制成", " · Talisman not crafted") : "");
  }
  function categoryName(category) { return lang === "en" ? category.en : category.zh; }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, function (char) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]; }); }

  function discovery(id) {
    var value = window.collectorState.snapshot?.progress?.compendium?.[id];
    return value === true ? "found" : value === false ? "missing" : "unknown";
  }

  function discoveryLabel(status) {
    if (status === "found") return L("已发现", "Discovered");
    if (status === "missing") return L("未发现", "Undiscovered");
    return L("无存档数据", "No save data");
  }

  function renderDiscoveryTotal() {
    var output = document.getElementById("map-species-progress");
    if (!output) return;
    if (!window.collectorState.path) {
      output.textContent = L("选择存档后可查看已发现数", "Choose a save to see discoveries");
      return;
    }
    var tally = window.rdr2AnimalDiscovery(window.collectorState.snapshot?.progress?.compendium);
    output.textContent = L("存档已发现 ", "Discovered in save: ") + tally.found + " / " + tally.total +
      (tally.unknown ? " · " + tally.unknown + L(" 种无存档数据", " without save data") : "");
    if (guarmaOnly) {
      var island = Array.from(species.values()).filter(a=>window.RDR2SpeciesHabitats[a.id].guarmaExclusive);
      var found = island.filter(a=>discovery(a.id)==="found").length, unknown = island.filter(a=>discovery(a.id)==="unknown").length;
      output.textContent = L("瓜玛已发现 ", "Guarma discovered: ") + found + " / " + island.length +
        (unknown ? " · "+unknown+L(" 种无存档数据"," without save data") : "") + " · "+L("全图 ","All ")+tally.found+" / "+tally.total;
    }
  }

  function matchingAnimals() {
    var term = animalSearch.normalize(query);
    var number = /^(?:#|图鉴\s*)?\d{1,3}$/.test(term) ? Number(term.match(/\d+$/)[0]) : null;
    var choices = materialFilter ? speciesByMaterial.get(materialFilter).map(id => species.get(id)) : Array.from(species.values());
    if (guarmaOnly) choices = choices.filter(animal => window.RDR2SpeciesHabitats[animal.id].guarmaExclusive);
    if (term) {
      var exact = choices.filter(function (animal) { return animal.exact.has(term); });
      if (exact.length) choices = exact;
    }
    return choices.filter(function (animal) {
      return (!discoveryFilter || discovery(animal.id) === discoveryFilter) &&
        (number === null ? animalSearch.matches(animal, term) : animal.number === number);
    });
  }

  function flagIcon(code) {
    if (code === "cn") return '<svg class="map-flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" rx="1" fill="#de2910"/><path d="m5 3 .7 2.1h2.2L6.1 6.4l.7 2.1L5 7.2 3.2 8.5l.7-2.1-1.8-1.3h2.2z" fill="#ffde00"/></svg>';
    return '<svg class="map-flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" rx="1" fill="#012169"/><path d="M0 0 30 20M30 0 0 20" stroke="#fff" stroke-width="4"/><path d="M0 0 30 20M30 0 0 20" stroke="#c8102e" stroke-width="2"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.2"/></svg>';
  }

  function checklistId(marker) { return (marker.sourceIds && marker.sourceIds[0]) || marker.groupId || marker.id; }

  function compendiumId(id) {
    if (/^(la|lf)\d+$/.test(id)) return "";
    return COMPENDIUM_LINKS[id] || (/^cards-\d+$/.test(id) ? id : "");
  }

  function isComplete(marker) {
    if (marker.missionId) {
      var phase = window.RDR2SideMissions.progressFor(marker,window.collectorState);
      return phase.total > 0 && phase.count === phase.total;
    }
    if (marker.navigationOnly) return false;
    var id = checklistId(marker);
    var linked = compendiumId(id);
    return linked ? !!compendiumState[linked] : !!(checklistState[id] && checklistState[id].c);
  }

  function setComplete(marker, complete) {
    if (marker.navigationOnly) return;
    var id = checklistId(marker);
    var linked = compendiumId(id);
    if (!linked) {
      var previous = checklistState[id] || {};
      checklistState[id] = { c: !!complete, m: typeof previous.m === "string" ? previous.m : "" };
      writeJson(CHECKLIST_KEY, checklistState);
    }
    if (linked) {
      if (complete) compendiumState[linked] = true;
      else delete compendiumState[linked];
      writeJson(COMPENDIUM_KEY, compendiumState);
    }
  }

  function missionLabel(progress) {
    var whole = progress.whole === true ? L("整项已完成","Mission complete") : progress.whole === false
      ? (progress.inProgress && !progress.manual ? L("任务进行中","Mission in progress") : L("整项未完成","Mission incomplete")) : L("整项未识别","Mission status unknown");
    return whole + (progress.manual ? L("（手动）"," (manual)") : "");
  }

  function missionPhase(marker) {
    var progress = window.RDR2SideMissions.progressFor(marker,window.collectorState);
    if (!progress) return "";
    var phase;
    if (!progress.total) phase = L("此地点没有独立阶段记录","No separate record for this location");
    else if (progress.known < progress.total) phase = L("本档快照没有完整的地点记录","Location record unavailable in this snapshot");
    else if (progress.total === 1) phase = progress.count ? L("此阶段已完成","This stage is complete") : L("此阶段未完成","This stage is incomplete");
    else phase = L("此处阶段 ","Stages here: ")+progress.count+" / "+progress.total;
    var collection = progress.collection;
    if (collection) {
      var nouns = {bones:["已发现恐龙骨","Bones found"],rocks:["已发现岩刻","Carvings found"],
        fish:["已钓传说鱼","Legendary fish caught"],orders:["已领狩猎订单","Requests received"],cards:["已收集香烟卡","Cards found"]};
      if (Number.isInteger(collection.found)) phase += " · "+categoryName({zh:nouns[collection.unit][0],en:nouns[collection.unit][1]})+" "+collection.found+" / "+collection.total;
      if (Number.isInteger(collection.delivered)) phase += (collection.unit === "cards" ? L(" · 已寄出卡组 "," · Card sets mailed: ") : L(" · 已寄出 "," · Mailed: "))+collection.delivered+" / "+collection.deliveryTarget;
    }
    return missionLabel(progress) + " · " + phase;
  }

  function applyPreferences() {
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
    document.documentElement.dataset.lang = lang;
    if (embedded) document.documentElement.dataset.embed = "true";
    else document.documentElement.removeAttribute("data-embed");
    if (embedded) document.documentElement.dataset.embedView = embedExpanded ? "expanded" : "compact";
    else document.documentElement.removeAttribute("data-embed-view");
    if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
    else document.documentElement.removeAttribute("data-theme");
    document.title = L("互动地图 · RDR2 亡命手记", "Interactive Map · RDR2 Outlaw Journal");
  }

  function mapIsInteractive() {
    return !embedded || embedExpanded;
  }

  function syncEmbeddedInteractionState() {
    if (!embedded) return;
    var viewport = document.getElementById("map-viewport");
    if (!viewport) return;
    viewport.tabIndex = embedExpanded ? 0 : -1;
    viewport.setAttribute("aria-label", embedExpanded
      ? L("可拖动和缩放的高清游戏地图", "Draggable high-resolution game map")
      : L("地图位置缩略图", "Map location preview"));
  }

  function visibleMarkers() {
    if (embedded) {
      var selectedMarker = markerById(selectedId);
      return selectedMarker ? [selectedMarker] : [];
    }
    if (filter === speciesCategory) {
      return subfilter ? species.get(subfilter).markerIds.map(function (id) { return exactMarkers.get(id); }) : [];
    }
    if (plantMap.isCategory(filter)) {
      return subfilter ? plantMap.plants.get(subfilter).points.map(point => exactMarkers.get(point.id)) : [];
    }
    if (filter === fishCategory) return subfilter ? fishMap.fish.get(subfilter).points : [];
    if (!filter) return [];
    var normalized = query.trim().toLocaleLowerCase();
    return DATA.markers.filter(function (marker) {
      var categoryMatch = marker.category === filter && (!subfilter || marker.subgroupId === subfilter);
      var haystack = [marker.zh, marker.en, marker.detailZh, marker.detailEn].concat(marker.aliases || []).join(" ").toLocaleLowerCase();
      return categoryMatch && (!normalized || haystack.indexOf(normalized) !== -1);
    });
  }

  function icon() {
    return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 6 5-3 8 3 5-3v15l-5 3-8-3-5 3z"/><path d="M8 3v15M16 6v15"/></svg>';
  }

  function render() {
    var before = lastViewport && cameraState();
    var previousTop = document.getElementById("map-list")?.scrollTop || 0;
    applyPreferences();
    if (renderer) renderer.destroy();
    if (viewportObserver) viewportObserver.disconnect();
    pointers = {};
    drag = null;
    root.innerHTML =
      '<main class="map-page">' +
        '<header class="map-topbar"><div class="map-brand">' + icon() + '<h1>' + L("互动地图", "Interactive Map") + '</h1></div>' +
          '<div class="map-actions"><button class="map-button map-icon-button" id="theme-toggle" type="button" title="' + (theme === "light" ? L("切换至深色模式", "Switch to dark mode") : L("切换至浅色模式", "Switch to light mode")) + '" aria-label="' + (theme === "light" ? L("切换至深色模式", "Switch to dark mode") : L("切换至浅色模式", "Switch to light mode")) + '">' + (theme === "light" ? "🌙" : "☀️") + '</button><button class="map-button map-icon-button" id="lang-toggle" type="button" title="' + (lang === "en" ? "切换至中文" : "Switch to English") + '" aria-label="' + (lang === "en" ? "切换至中文" : "Switch to English") + '">' + flagIcon(lang === "en" ? "cn" : "gb") + '</button><a class="map-back" href="index.html">' + L("返回", "Back") + '</a></div></header>' +
        '<section class="map-shell">' +
          '<aside class="map-panel"><div class="map-panel-head"><h2>' + L("西部世界", "The Frontier") + '</h2><button class="map-step-back" id="panel-step-back" type="button">' + L("返回上一步","Back") + '</button></div>' +
            '<div class="map-tools" id="map-location-tools"><input class="map-search" id="map-search" type="search" autocomplete="off" placeholder="' + L("搜索地点或物品", "Search locations or items") + '" aria-label="' + L("搜索地点或物品", "Search locations or items") + '" value="' + escapeHtml(query) + '"></div>' +
            '<div class="map-categories" id="map-categories"></div><div class="map-subcategories" id="map-subcategories" hidden></div><div class="map-list" id="map-list"></div></aside>' +
          '<section class="map-stage"><div class="map-viewport" id="map-viewport" tabindex="0" aria-label="' + L("可拖动和缩放的高清游戏地图", "Draggable high-resolution game map") + '"><canvas class="map-canvas" id="map-canvas" aria-hidden="true"></canvas><div class="marker-layer" id="marker-layer"></div></div>' +
            '<div class="map-regions" id="map-regions" hidden></div><div class="map-controls" aria-label="' + L("地图缩放", "Map zoom") + '"><button id="zoom-in" type="button" aria-label="' + L("放大", "Zoom in") + '">+</button><button id="zoom-out" type="button" aria-label="' + L("缩小", "Zoom out") + '">−</button><button id="reset-view" type="button" aria-label="' + L("重置视图", "Reset view") + '">⌂</button></div>' +
            '<article class="map-detail" id="map-detail" hidden></article></section>' +
        '</section>' +
      '</main>';
    renderer = window.RDR2MapRenderer.create(document.getElementById("map-canvas"), activeImage, DATA.version);
    var back = root.querySelector(".map-back");
    back.target = "_self";
    back.textContent = L("返回主页", "Home");
    document.getElementById("panel-step-back").onclick = previousStep;
    bindControls();
    syncEmbeddedInteractionState();
    renderCategories();
    renderMarkerViews();
    if(before) restoreCamera(before); else resetView();
    document.getElementById("map-list").scrollTop=previousTop;
    viewportObserver = new ResizeObserver(handleResize);
    viewportObserver.observe(document.getElementById("map-viewport"));
  }

  function renderCategories() {
    var host = document.getElementById("map-categories");
    var html = '<label><span>' + L("选择分类", "Choose a category") + '</span><select id="map-category"><option value="">' + L("请选择分类", "Choose a category") + '</option>';
    var others = DATA.categories.filter(c => c.id !== speciesCategory && !plantMap.isCategory(c.id) && c.id !== "hunting-habitats");
    var categories = [{id:speciesCategory, zh:"动物栖息地", en:"Animal habitats", count:species.size}, ...plantMap.categories,
      ...others.filter(c => c.id === "fish-habitats"), ...others.filter(c => c.id !== "fish-habitats")];
    categories.forEach(function (category) {
      const count=category.count ?? DATA.markers.filter(marker=>marker.category===category.id).length;
      const suffix=category.count!=null || category.id==="trinkets" ? "["+count+"]" : " ("+count+")";
      html += '<option value="' + escapeHtml(category.id) + '"' + (filter === category.id ? ' selected' : '') + '>' + escapeHtml(categoryName(category)) + suffix + '</option>';
    });
    host.innerHTML = html + '</select></label>';
    document.getElementById("map-category").addEventListener("change", function (event) {
      chooseCategory(event.target.value);
    });
    renderSubcategories();
  }

  function chooseCategory(id) {
    filter = id;
    subfilter = ""; selectedId = ""; query = ""; discoveryFilter = ""; guarmaOnly = false; materialFilter = "";
    document.getElementById("map-category").value = id;
    document.getElementById("map-search").value = "";
    renderSubcategories();
    renderMarkerViews(); resetView();
  }

  function renderSubcategories() {
    var host = document.getElementById("map-subcategories");
    if (!host) return;
    var search = document.getElementById("map-search");
    search.value = query;
    search.placeholder = filter === speciesCategory ? L("图鉴编号、动物名或材料名", "Entry number, animal or material")
      : plantMap.isCategory(filter) ? L("编号、植物、原料或产物，如生命药剂", "Number, plant, ingredient or product")
      : L("搜索地点或物品", "Search locations or items");
    search.setAttribute("aria-label",search.placeholder);
    if (filter === fishCategory) {
      fishMap.controls(host, search, discoveryFilter, function (value) {
        discoveryFilter = value;
        searchFish(query);
      });
      return;
    }
    if (plantMap.isCategory(filter)) {
      plantMap.controls(host);
      return;
    }
    if (filter === speciesCategory) {
      host.hidden = false;
      if (!species.has(subfilter)) subfilter = "";
      host.innerHTML = '<div class="map-species-filter"><select id="map-species-filter" aria-label="' + L("按存档发现状态筛选", "Filter by discovery in save") + '"><option value="">' + L("全部发现状态", "All discovery states") + '</option>'
          + ["found", "missing", "unknown"].map(function (key) { return '<option value="'+key+'"'+(discoveryFilter === key ? " selected" : "")+'>'+discoveryLabel(key)+'</option>'; }).join("")
          + '</select><button type="button" class="map-guarma-filter" id="map-guarma-filter" aria-pressed="' + guarmaOnly + '">'+ L("瓜玛限定（7种）","Guarma exclusives (7)") + '</button><output id="map-species-progress"></output></div>'
        + '<output id="map-animal-count" aria-live="polite"></output>';
      document.getElementById("map-species-filter").addEventListener("change",function () {
        discoveryFilter = document.getElementById("map-species-filter").value;
        showFilteredList();
      });
      document.getElementById("map-guarma-filter").addEventListener("click",function (event) {
        guarmaOnly = !guarmaOnly;
        event.currentTarget.setAttribute("aria-pressed",String(guarmaOnly));
        showFilteredList();
      });
      return;
    }
    var groups = [];
    DATA.markers.forEach(function (marker) {
      if (marker.category !== filter || !marker.subgroupId || groups.some(function (group) { return group.id === marker.subgroupId; })) return;
      groups.push({ id: marker.subgroupId, zh: marker.subgroupZh, en: marker.subgroupEn, mission:marker.missionId ? marker : null });
    });
    if (!groups.length) { host.hidden = true; host.innerHTML = ""; subfilter = ""; return; }
    host.hidden = false;
    var isCards = filter === "cigarette-cards";
    var label = isCards ? L("选择香烟卡套组", "Choose a cigarette card set") : L("选择藏宝图", "Choose a treasure map");
    if (filter === "stranger-missions" || filter === "optional-story-missions") label = L("选择任务", "Choose a mission");
    var options = groups.map(function (group) {
      var progress = group.mission && window.RDR2SideMissions.progressFor(group.mission,window.collectorState);
      var suffix = "";
      if (progress && progress.manual) {
        suffix = progress.whole ? L("（手动勾选）", " (checked manually)") : L("（手动取消）", " (unchecked manually)");
      }
      var text = (lang === "en" ? group.en : group.zh) + suffix;
      return {progress:progress, html:'<option value="' + escapeHtml(group.id) + '"' + (subfilter === group.id ? ' selected' : '') + '>' + escapeHtml(text) + '</option>'};
    });
    var optionHtml;
    if (filter === "stranger-missions" || filter === "optional-story-missions") {
      var active = [], done = [], other = [];
      options.forEach(function (option) {
        var status = option.progress;
        if (status.whole === true) done.push(option.html);
        else if (status.inProgress && !status.manual) active.push(option.html);
        else other.push(option.html);
      });
      optionHtml = [[L("进行中", "In progress"),active],[L("已完成", "Completed"),done],[L("其余任务", "Other missions"),other]]
        .filter(function (group) { return group[1].length; })
        .map(function (group) { return '<optgroup label="'+group[0]+' ('+group[1].length+')">'+group[1].join("")+'</optgroup>'; }).join("");
    } else {
      optionHtml = options.map(function (option) { return option.html; }).join("");
    }
    host.innerHTML = '<label><span>' + label + '</span><select id="map-subcategory"><option value="">' + L("全部", "All") + '</option>' + optionHtml + '</select></label>';
    document.getElementById("map-subcategory").addEventListener("change", function (event) {
      subfilter = event.target.value;
      selectedId = "";
      renderMarkerViews();
      resetView();
    });
  }

  function showAnimalChoices(list, layer) {
    var choices = matchingAnimals();
    var count = document.getElementById("map-animal-count");
    count.hidden = !choices.length;
    count.textContent = choices.length + L(" 种动物 · 图鉴顺序", " species · compendium order");
    layer.replaceChildren();
    list.innerHTML = choices.length ? choices.map(function (a) {
      var name = escapeHtml(categoryName(a)), alternate = escapeHtml(lang === "en" ? a.zh : a.en);
      var status = discovery(a.id);
      return '<button type="button" class="map-animal-choice map-species-choice" data-animal="' + escapeHtml(a.id) + '"><span class="map-species-number">'+String(a.number).padStart(3, "0")+'</span><span class="map-species-name"><strong>'
        + name + '</strong><small>' + alternate + '</small></span><span class="map-discovery" data-status="'+status+'">' + discoveryLabel(status) + '</span></button>';
    }).join("") : '<p class="map-empty" role="status">' + L("没有匹配的动物或材料", "No matching animals or materials") + '</p>';
    if (materialFilter) {
      var head = document.createElement("div");
      head.className = "map-animal-heading map-material-subset";
      head.innerHTML = '<strong>' + escapeHtml(categoryName(window.RDR2MaterialLabels[materialFilter])) + '</strong><button type="button" class="map-animal-back map-step-back">' + L("返回上一步", "Back") + '</button>';
      list.prepend(head);
    }
    renderDetail();
  }

  function chooseAnimal(id) {
    subfilter = id;
    selectedId = "";
    var search = document.getElementById("map-search");
    var first = visibleMarkers()[0];
    if (first) selectMarker(first.id, false);
    else renderMarkerViews();
    document.getElementById("map-list").scrollTop = 0;
    var focus = id ? document.querySelector(".map-animal-heading h3") : search;
    focus.focus({preventScroll: true});
  }

  function choosePlant(id) {
    subfilter = id; selectedId = "";
    var first = visibleMarkers()[0];
    if (first) selectMarker(first.id,false);
    else renderMarkerViews();
    document.getElementById("map-list").scrollTop = 0;
    (id ? document.querySelector(".map-plant-guide h3") : document.getElementById("map-search")).focus({preventScroll:true});
  }

  function searchFish(value) {
    query = value;
    subfilter = ""; selectedId = "";
    renderMarkerViews();
    document.getElementById("map-list").scrollTop = 0;
  }
  function enterFish(event) {
    const results = fishMap.match(query, discoveryFilter);
    if (results.length === 1) {
      event.preventDefault();
      recordStep();
      chooseFish(results[0].id);
    }
  }
  function chooseFish(id) {
    subfilter = id; selectedId = "";
    renderMarkerViews();
    document.getElementById("map-list").scrollTop = 0;
    (id ? document.querySelector(".map-fish-guide h3") : document.getElementById("map-search")).focus({preventScroll:true});
  }

  function animalGuide(animal) {
    var section = document.createElement("section");
    section.className = "map-animal-guide";
    var place = window.RDR2SpeciesHabitats[animal.id], method = window.RDR2HuntingMethods[animal.id];
    var status = discovery(animal.id), manual = window.collectorState.manual?.compendium?.[animal.id];
    section.innerHTML = '<div class="map-animal-heading"><h3 tabindex="-1">' + escapeHtml(categoryName(animal))
      + '</h3><button type="button" class="map-animal-back map-step-back">' + L("返回上一步", "Back") + '</button></div>'
      + '<div class="map-species-meta"><span>' + L("图鉴 ", "Entry ") + String(animal.number).padStart(3,"0") + ' · ' + escapeHtml(lang === "en" ? animal.zh : animal.en)
      + '</span><span class="map-discovery" data-status="'+status+'">'+discoveryLabel(status)+'</span></div>';
    if (typeof manual === "boolean") {
      var manualLine = document.createElement("small");
      manualLine.className = "map-species-manual";
      manualLine.textContent = manual ? L("手动记录：已勾选","Manually checked") : L("手动记录：未勾选","Manually unchecked");
      section.append(manualLine);
    }
    section.insertAdjacentHTML("beforeend", '<h4>'+L("去哪找", "Where to look") + '</h4><p class="map-habitat-text">' + escapeHtml(categoryName(place)) + '</p>');
    var sources = document.createElement("div");
    sources.className = "map-animal-sources";
    place.sources.forEach(function (item) {
      var link = document.createElement("a");
      link.href = item.url; link.target = "_blank"; link.rel = "noopener";
      link.textContent = lang === "en" && item.titleEn ? item.titleEn : item.title;
      sources.append(link);
    });
    section.append(sources);
    if (place.guideRegion === "guarma") {
      var note = document.createElement("small");
      note.className = "map-pin-note";
      note.textContent = animal.id === "animals-136"
        ? L("攻略原图标在瓜玛。切换到本土可查看另一处地点的参照地标——静水溪小屋。", "The guide image shows Guarma. Switch to the mainland to see Stillwater Cabin, the landmark for the other habitat.")
        : L("岛上图钉对应攻略原图的标记。", "The island pin matches the marker in the guide image.");
      section.append(note);
    }
    section.insertAdjacentHTML("beforeend", '<h4>'+L("推荐猎杀方式", "Recommended hunting method") + '</h4><p class="map-hunting-method">' + escapeHtml(categoryName(method)) + '</p>');
    if (animal.materialId) {
      var heading = document.createElement("h4");
      heading.textContent = L("可提供的制衣材料","Garment material");
      var links = document.createElement("div");
      links.className = "map-animal-relations";
      var related = document.createElement("button");
      related.type = "button"; related.dataset.material = animal.materialId;
      related.textContent = categoryName(window.RDR2MaterialLabels[animal.materialId]);
      links.append(related);
      section.append(heading, links);
    }
    return section;
  }

  function renderMarkerViews() {
    var markers = visibleMarkers();
    var list = document.getElementById("map-list");
    var layer = document.getElementById("marker-layer");
    if (!embedded && (filter !== speciesCategory || !subfilter)) setMapRegion("mainland");
    renderMapRegions(markers);
    renderDiscoveryTotal();
    var guideBack = (filter===speciesCategory && (subfilter || materialFilter)) ||
      ((plantMap.isCategory(filter) || filter===fishCategory) && subfilter);
    document.getElementById("panel-step-back").hidden = embedded || Boolean(guideBack);
    if (filter === fishCategory && !subfilter && !embedded) {
      fishMap.choices(list,layer,query,discoveryFilter,chooseFish);
      renderDetail(); return;
    }
    if (filter === speciesCategory && !subfilter && !embedded) { showAnimalChoices(list, layer); return; }
    if (plantMap.isCategory(filter) && !subfilter && !embedded) {
      plantMap.choices(list,layer,filter,query,discovery,discoveryLabel,choosePlant);
      renderDetail(); return;
    }
    if (!markers.length) list.innerHTML = '<div class="map-empty">' + (!embedded && !filter
      ? L("请选择一个类别以显示标点", "Choose a category to show its markers")
      : filter === speciesCategory ? L("此物种暂无已核实的地图标记。","No verified map markers for this species.") : L("没有符合条件的地点", "No matching locations")) + '</div>';
    else list.innerHTML = markers.map(function (marker, index) {
      var locationOnly=marker.navigationOnly || marker.habitat || filter===speciesCategory;
      var complete = isComplete(marker);
      var check = locationOnly ? '' : '<input class="map-list-check" type="checkbox" data-checklist-id="' + escapeHtml(checklistId(marker)) + '" data-checklist-marker="' + escapeHtml(marker.id) + '" aria-label="' + escapeHtml(L("标记为已完成：", "Mark complete: ") + markerName(marker)) + '"' + (complete ? ' checked' : '') + '>';
      return '<div class="map-list-item' + (locationOnly ? ' is-location' : '') + (selectedId === marker.id ? ' is-selected' : '') + (complete ? ' is-complete' : '') + '">' + check + '<button class="map-list-focus" type="button" data-marker-id="' + marker.id + '"><span class="map-list-pin">' + (index + 1) + '</span><span class="map-list-copy"><strong class="map-list-title">' + escapeHtml(markerName(marker)) + '</strong><small class="map-list-detail">' + escapeHtml(markerDetail(marker)) + '</small></span></button></div>';
    }).join("");
    layer.innerHTML = markers.map(function (marker, index) {
      if ((marker.region || "mainland") !== activeRegion) return "";
      var mission = marker.missionId && window.RDR2SideMissions.progressFor(marker,window.collectorState);
      var name = markerName(marker) + (mission ? ' · ' + missionPhase(marker) : '');
      var wholeBadge = mission && mission.whole === true ? '<span class="mission-checked" aria-hidden="true">✓</span>' : '';
      return '<button class="marker' + (selectedId === marker.id ? ' is-selected' : '') + (isComplete(marker) ? ' is-complete' : '') + '" type="button" data-marker-id="' + marker.id + '" title="' + escapeHtml(name) + '" aria-label="' + escapeHtml(name) + '">' + (index + 1) + wholeBadge + '</button>';
    }).join("");
    if (filter === speciesCategory && subfilter && !embedded) {
      document.getElementById("map-animal-count").hidden = true;
      list.prepend(animalGuide(species.get(subfilter)));
    }
    if (filter === fishCategory && subfilter && !embedded)
      list.prepend(fishMap.guide(fishMap.fish.get(subfilter),previousStep));
    if (plantMap.isCategory(filter) && subfilter && !embedded) {
      list.prepend(plantMap.guide(plantMap.plants.get(subfilter),discovery(subfilter),discoveryLabel,previousStep,query));
    }
    layer.querySelectorAll(filter === speciesCategory ? "[data-marker-id]" : '[data-marker-id^="hab-"]').forEach(function(pin){pin.classList.add("co-habitat");});
    document.querySelectorAll("[data-marker-id]").forEach(function (button) { button.addEventListener("click", function () {
      if (embedded && !mapIsInteractive()) return;
      var point = filter === speciesCategory || plantMap.isCategory(filter) || filter === "fish-habitats";
      selectMarker(button.dataset.markerId, point || button.classList.contains("marker"));
    }); });
    document.querySelectorAll("[data-checklist-marker]").forEach(function (checkbox) { checkbox.addEventListener("change", function () {
      var marker = markerById(checkbox.dataset.checklistMarker);
      if (!marker || marker.habitat || filter === speciesCategory) return;
      setComplete(marker, checkbox.checked);
      renderMarkerViews();
    }); });
    updateMarkerPositions();
    renderDetail();
  }

  function markerById(id) { return exactMarkers.get(id) || (id && DATA.markers.find(function (marker) { return (marker.sourceIds || []).includes(id); })); }

  function setMapRegion(region) {
    if (activeRegion === region) return;
    activeRegion = region;
    activeImage = region === "guarma" ? DATA.guarmaImage : DATA.image;
    renderer.destroy();
    renderer = window.RDR2MapRenderer.create(document.getElementById("map-canvas"), activeImage, DATA.version);
    resetView();
  }

  function renderMapRegions(markers) {
    var host = document.getElementById("map-regions");
    document.getElementById("map-canvas").dataset.region = activeRegion;
    var regions = Array.from(new Set(markers.map(marker => marker.region || "mainland")));
    host.hidden = !regions.includes("guarma");
    if (host.hidden) { host.replaceChildren(); return; }
    host.replaceChildren();
    regions.forEach(function (region) {
      var label = region === "guarma" ? L("瓜玛", "Guarma") : L("本土", "Mainland");
      if (regions.length === 1) { host.textContent = label; return; }
      var button = document.createElement("button");
      button.type = "button"; button.textContent = label; button.dataset.region = region;
      button.setAttribute("aria-pressed", String(activeRegion === region));
      button.onclick = function () { selectMarker(markers.find(marker => (marker.region || "mainland") === region).id,true); };
      host.append(button);
    });
  }

  function selectMarker(id, center) {
    selectedId = id;
    var marker = markerById(id);
    if (marker) setMapRegion(marker.region || "mainland");
    if (center && marker) centerMarker(marker);
    renderMarkerViews();
  }

  function renderDetail() {
    var detail = document.getElementById("map-detail");
    var marker = markerById(selectedId);
    if (!marker) { detail.hidden = true; detail.innerHTML = ""; return; }
    var category = filter === speciesCategory || marker.category === speciesCategory ? {zh:"动物栖息地",en:"Animal habitats"} : DATA.categories.find(function (item) { return item.id === marker.category; });
    var entry = filter === speciesCategory ? species.get(subfilter) : plantMap.isCategory(filter) ? plantMap.plants.get(subfilter) : null;
    var caption = categoryName(category) + (entry ? " · "+categoryName(entry) : "");
    detail.hidden = false;
    detail.innerHTML = '<button class="map-detail-close" id="detail-close" type="button" aria-label="' + L("关闭", "Close") + '">×</button><p class="map-detail-type">' + escapeHtml(caption) + '</p><h3>' + escapeHtml(markerName(marker)) + '</h3><p class="map-detail-location">' + escapeHtml(markerDetail(marker)) + '</p>';
    document.getElementById("detail-close").addEventListener("click", function () { selectedId = ""; renderMarkerViews(); });
    if (marker.missionId && !embedded) {
      var control = document.createElement("label"), checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.dataset.id = marker.missionId;
      checkbox.dataset.missionCheck = marker.missionId;
      var progress = window.RDR2SideMissions.progressFor(marker,window.collectorState);
      checkbox.checked = progress.whole === true;
      checkbox.indeterminate = progress.whole == null;
      control.append(checkbox, document.createTextNode(L("标记整个任务完成","Mark the whole mission complete")));
      detail.append(control);
      var nextId = window.RDR2SideMissions.nextCollectible(marker.missionId,window.collectorState?.snapshot?.progress);
      var next = exactMarkers.get(nextId);
      if (next) {
        var entry = document.createElement("p"), link = document.createElement("a");
        link.href = "map.html?marker="+encodeURIComponent(nextId);
        link.textContent = L("查看存档中尚缺的地点 · ","Show a missing collectible · ")+categoryName(next);
        entry.append(link); detail.append(entry);
      }
      checkbox.addEventListener("change", function(){
        window.collectorSet([{section:"checks",id:marker.missionId,value:checkbox.checked}]);
        refreshCompletionState();
      });
    }
  }

  function showFilteredList() {
    subfilter = ""; selectedId = "";
    renderMarkerViews();
    document.getElementById("map-list").scrollTop = 0;
  }

  function bindControls() {
    document.getElementById("map-list").addEventListener("click", function (event) {
      var related = event.target.closest("[data-material]");
      if (related) {
        materialFilter = related.dataset.material;
        subfilter = ""; selectedId = ""; query = ""; discoveryFilter = ""; guarmaOnly = false;
        renderSubcategories(); renderMarkerViews();
        document.getElementById("map-list").scrollTop = 0;
        document.querySelector(".map-material-subset .map-animal-back").focus({preventScroll:true});
        return;
      }
      if (event.target.closest(".map-animal-back")) { previousStep(); return; }
      var choice = event.target.closest("[data-animal]");
      if (choice?.closest(".map-material-subset")) materialFilter = "";
      if (choice) chooseAnimal(choice.dataset.animal || "");
    });
    document.getElementById("theme-toggle").addEventListener("click", function () { theme = theme === "light" ? "dark" : "light"; try { window.collectorStore.setItem(THEME_KEY, theme); } catch (error) {} render(); });
    document.getElementById("lang-toggle").addEventListener("click", function () { lang = lang === "en" ? "zh" : "en"; try { window.collectorStore.setItem(LANG_KEY, lang); } catch (error) {} render(); });
    var search = document.getElementById("map-search");
    search.addEventListener("input", function (event) {
      query = event.target.value;
      if (filter === "fish-habitats") { searchFish(query); return; }
      if (filter === speciesCategory || plantMap.isCategory(filter)) {
        materialFilter = ""; showFilteredList();
      } else renderMarkerViews();
    });
    search.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" || event.isComposing || !query.trim()) return;
      if (filter === "fish-habitats") { enterFish(event); return; }
      if (filter !== speciesCategory && !plantMap.isCategory(filter)) return;
      var animal = filter === speciesCategory;
      var matches = animal ? matchingAnimals() : plantMap.search(filter,query);
      if (matches.length === 1) {
        event.preventDefault();
        recordStep();
        if (animal) chooseAnimal(matches[0].id); else choosePlant(matches[0].id);
      }
    });
    document.getElementById("zoom-in").addEventListener("click", function () { if (mapIsInteractive()) zoomAt(1.32); });
    document.getElementById("zoom-out").addEventListener("click", function () { if (mapIsInteractive()) zoomAt(1 / 1.32); });
    document.getElementById("reset-view").addEventListener("click", function () { if (mapIsInteractive()) resetView(); });
    var viewport = document.getElementById("map-viewport");
    viewport.addEventListener("wheel", function (event) { if (!mapIsInteractive()) return; event.preventDefault(); var rect = viewport.getBoundingClientRect(); zoomAt(event.deltaY < 0 ? 1.18 : 1 / 1.18, event.clientX - rect.left, event.clientY - rect.top); }, { passive: false });
    viewport.addEventListener("pointerdown", pointerDown);
    viewport.addEventListener("pointermove", pointerMove);
    viewport.addEventListener("pointerup", pointerUp);
    viewport.addEventListener("pointercancel", pointerUp);
    viewport.addEventListener("dblclick", function (event) { if (!mapIsInteractive()) return; var rect = viewport.getBoundingClientRect(); zoomAt(1.45, event.clientX - rect.left, event.clientY - rect.top); });
    viewport.addEventListener("keydown", function (event) { if (!mapIsInteractive()) return; var step = 44; if (event.key === "+" || event.key === "=") zoomAt(1.25); else if (event.key === "-") zoomAt(.8); else if (event.key === "0") resetView(); else if (event.key === "ArrowLeft") view.x += step; else if (event.key === "ArrowRight") view.x -= step; else if (event.key === "ArrowUp") view.y += step; else if (event.key === "ArrowDown") view.y -= step; else return; event.preventDefault(); clampView(); applyView(); });
  }

  function handleResize() {
    var viewport=document.getElementById("map-viewport");
    if (!viewport.clientWidth || !viewport.clientHeight) return;
    if (lastViewport && viewport.clientWidth===lastViewport.width && viewport.clientHeight===lastViewport.height) return;
    if (!lastViewport) return resetView();
    restoreCamera(cameraState());
  }

  // 视图以底图中心坐标和相对全图的倍率保存，窗口变大后也能回到原处。
  var lastViewport;
  function cameraState() {
    return {zoom:view.scale/view.fit, x:(lastViewport.width/2-view.x)/view.scale,
      y:(lastViewport.height/2-view.y)/view.scale};
  }
  function restoreCamera(camera) {
    var viewport = document.getElementById("map-viewport");
    view.fit = Math.min(viewport.clientWidth/activeImage.width, viewport.clientHeight/activeImage.height);
    view.scale = view.fit * camera.zoom;
    view.x = viewport.clientWidth/2 - camera.x*view.scale;
    view.y = viewport.clientHeight/2 - camera.y*view.scale;
    applyView();
  }
  function recordStep() {
    if (embedded) return;
    saveMapStep();
    history.pushState({mapStep:true,mapView:history.state.mapView}, "");
    requestAnimationFrame(saveMapStep);
  }
  function previousStep() {
    if (history.state?.mapStep || (history.length>1 && document.referrer && new URL(document.referrer).origin===location.origin)) {
      saveMapStep();
      history.back();
    } else if (parameters.get("from")==="compendium") {
      location.assign("compendium.html"+(requestedPlant ? "?category=plants" : requestedFish ? "?category=fish" : ""));
    } else if (subfilter || materialFilter || selectedId) {
      chooseCategory(filter);
      history.replaceState(history.state,"",location.pathname);
      saveMapStep();
    } else {
      location.assign("index.html");
    }
  }
  function saveMapStep() {
    if (embedded || !lastViewport || !view.scale) return;
    var list = document.getElementById("map-list");
    var snapshot = {filter, subfilter, materialFilter, query, discoveryFilter, guarmaOnly, selectedId,
      region:activeRegion, camera:cameraState(), top:list.scrollTop, page:window.scrollY};
    history.replaceState({...history.state, mapView:snapshot}, "");
  }
  function restoreMapStep(saved) {
    filter=saved.filter; subfilter=saved.subfilter; materialFilter=saved.materialFilter; query=saved.query;
    discoveryFilter=saved.discoveryFilter; guarmaOnly=saved.guarmaOnly; selectedId=saved.selectedId;
    setMapRegion(saved.region);
    renderCategories();
    renderMarkerViews();
    restoreCamera(saved.camera);
    document.getElementById("map-list").scrollTop=saved.top;
    window.scrollTo(0,saved.page);
  }

  window.addEventListener("message", function (event) {
    var message = event.data || {};
    if (!embedded || typeof message !== "object") return;
    if (message.type === "rdr2-map-layout") {
      embedExpanded = !!message.expanded;
      document.documentElement.dataset.embedView = embedExpanded ? "expanded" : "compact";
      syncEmbeddedInteractionState();
      requestAnimationFrame(handleResize);
      return;
    }
    if (message.type === "rdr2-map-focus" && message.markerId) {
      var marker = markerById(message.markerId);
      if (!marker) return;
      selectedId = marker.id;
      renderMarkerViews();
      requestAnimationFrame(function () { centerMarker(marker); });
    }
  });

  function pointerDown(event) {
    if (!mapIsInteractive()) return;
    if (event.target.closest(".marker")) return;
    var viewport = document.getElementById("map-viewport");
    viewport.setPointerCapture(event.pointerId);
    pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
    drag = { x: event.clientX, y: event.clientY, mapX: view.x, mapY: view.y };
    viewport.classList.add("is-dragging");
  }

  function pointerMove(event) {
    if (!mapIsInteractive()) return;
    if (!pointers[event.pointerId] || !drag) return;
    pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
    view.x = drag.mapX + event.clientX - drag.x;
    view.y = drag.mapY + event.clientY - drag.y;
    clampView(); applyView();
  }

  function pointerUp(event) {
    delete pointers[event.pointerId]; drag = null;
    var viewport = document.getElementById("map-viewport");
    viewport.classList.remove("is-dragging");
    if (viewport.hasPointerCapture && viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
  }

  function resetView() {
    var viewport = document.getElementById("map-viewport");
    if (!viewport || !viewport.clientWidth || !viewport.clientHeight) return;
    var width = viewport.clientWidth, height = viewport.clientHeight;
    view.fit = Math.min(width / activeImage.width, height / activeImage.height);
    view.scale = view.fit;
    view.x = (width - activeImage.width * view.scale) / 2;
    view.y = (height - activeImage.height * view.scale) / 2;
    applyView();
  }

  function zoomAt(factor, pointX, pointY) {
    var viewport = document.getElementById("map-viewport");
    if (!viewport) return;
    pointX = pointX == null ? viewport.clientWidth / 2 : pointX;
    pointY = pointY == null ? viewport.clientHeight / 2 : pointY;
    var oldScale = view.scale;
    var next = Math.max(view.fit, Math.min(view.fit * (activeImage.maxScaleFactor || Math.pow(2, activeImage.tiles.maxZoom)), oldScale * factor));
    var mapX = (pointX - view.x) / oldScale;
    var mapY = (pointY - view.y) / oldScale;
    view.scale = next;
    view.x = pointX - mapX * next;
    view.y = pointY - mapY * next;
    clampView(); applyView();
  }

  function centerMarker(marker) {
    var viewport = document.getElementById("map-viewport");
    if (!viewport) return;
    view.scale = view.fit * (marker.habitat ? 3 : (activeImage.maxScaleFactor || Math.pow(2, activeImage.tiles.maxZoom)));
    view.x = viewport.clientWidth / 2 - activeImage.width * marker.x / 100 * view.scale;
    view.y = viewport.clientHeight / 2 - activeImage.height * marker.y / 100 * view.scale;
    applyView();
  }

  function clampView() {
    var viewport = document.getElementById("map-viewport");
    if (!viewport) return;
    var scaledWidth = activeImage.width * view.scale;
    var scaledHeight = activeImage.height * view.scale;
    var margin = 70;
    view.x = scaledWidth <= viewport.clientWidth ? (viewport.clientWidth - scaledWidth) / 2 : Math.min(margin, Math.max(viewport.clientWidth - scaledWidth - margin, view.x));
    view.y = scaledHeight <= viewport.clientHeight ? (viewport.clientHeight - scaledHeight) / 2 : Math.min(margin, Math.max(viewport.clientHeight - scaledHeight - margin, view.y));
  }

  function applyView() {
    var viewport = document.getElementById("map-viewport");
    if (!viewport || !renderer) return;
    lastViewport = {width:viewport.clientWidth, height:viewport.clientHeight};
    renderer.update(view, viewport.clientWidth, viewport.clientHeight);
    updateMarkerPositions();
  }

  function updateMarkerPositions() {
    var viewport = document.getElementById("map-viewport");
    if (!viewport) return;
    document.querySelectorAll(".marker").forEach(function (button) {
      var marker = markerById(button.dataset.markerId);
      var x = view.x + activeImage.width * marker.x / 100 * view.scale;
      var y = view.y + activeImage.height * marker.y / 100 * view.scale;
      button.hidden = x < -18 || y < -18 || x > viewport.clientWidth + 18 || y > viewport.clientHeight + 18;
      // Off-screen markers must not expand the overlay's paintable bounds.
      button.style.left = (button.hidden ? 0 : x) + "px";
      button.style.top = (button.hidden ? 0 : y) + "px";
    });
  }

  function refreshCompletionState() {
    checklistState = readJson(CHECKLIST_KEY);
    compendiumState = readJson(COMPENDIUM_KEY);
    if (filter === "stranger-missions" || filter === "optional-story-missions") renderSubcategories();
    renderMarkerViews();
  }

  window.addEventListener("storage", function (event) {
    if (!event.key || event.key === CHECKLIST_KEY || event.key === COMPENDIUM_KEY) refreshCompletionState();
  });
  window.addEventListener("pageshow", refreshCompletionState);
  window.addEventListener("focus", refreshCompletionState);

  render();
  if(!embedded && history.state?.mapView) {
    restoreMapStep(history.state.mapView);
  } else if(requestedMarker || requestedPlace) {
    selectMarker(selectedId,true);
  } else if(requestedAnimal || requestedSpecies || requestedPlant){
    var first=visibleMarkers()[0];
    if(first)selectMarker(first.id,false);
  }
  if (!embedded) {
    // 每次进入新的详情或结果集前保存上一步，输入和拖动只更新当前这一步。
    root.addEventListener("click", function (event) {
      if (event.target.closest("[data-animal],[data-material],[data-plant],[data-fish],[data-marker-id],#map-guarma-filter,#map-regions button,#detail-close")) recordStep();
    }, true);
    root.addEventListener("change", function (event) {
      if (event.target.matches("select")) recordStep();
    },true);
    root.addEventListener("input",function (event) {
      if (event.target.id === "map-search" && (subfilter || materialFilter) &&
          (filter === speciesCategory || plantMap.isCategory(filter) || filter === fishCategory)) recordStep();
    },true);
    window.addEventListener("popstate", function (event) {
      if (event.state?.mapView) restoreMapStep(event.state.mapView);
    });
    window.addEventListener("pagehide",saveMapStep);
    saveMapStep();
  }
})();
