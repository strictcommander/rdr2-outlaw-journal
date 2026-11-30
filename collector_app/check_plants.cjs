"use strict";
const assert = require("node:assert/strict");

// 使用正在运行的隔离测试窗口；只操作地图页面，不写存档或清单。
module.exports = async function checkPlants(evaluate) {
  const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
  async function waitFor(path, ready) {
    for (let i=0; i<100; i++) {
      try {
        if (await evaluate("location.pathname+location.search === "+JSON.stringify(path)+" && ("+ready+")")) return;
      } catch {}
      await delay(80);
    }
    throw new Error("等待地图失败 "+path);
  }
  async function open(path, ready) {
    await evaluate("location.assign("+JSON.stringify(path)+");true");
    await waitFor(path,ready);
  }
  await open("/map.html?plant=plants-31&from=compendium","document.querySelector('.map-plant-guide')");
  const checks = await evaluate("("+async function () {
    const entries=window.RDR2PlantCatalog, query=window.RDR2Plants.search;
    const el=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
    const rendered=()=>all("[data-plant]").map(n=>n.dataset.plant).join();
    function type(s) {
      const input=el("#map-search"); input.value=s; input.dispatchEvent(new Event("input"));
    }
    const results={};
    results.deepLink=el("#map-category").value==="orchid-habitats" && el(".map-plant-guide h3").textContent==="阿库纳星兰" &&
      el(".map-detail h3").textContent==="位置一" && el(".map-detail-location").textContent.includes("拉格拉斯") && el(".map-back").textContent==="返回主页" && el(".map-plant-back").textContent==="返回上一步";
    results.searchLayout=all('input[type="search"]').length===1 && el("#map-search").getBoundingClientRect().bottom<=el("#map-category").getBoundingClientRect().top;
    results.links=all(".map-plant-guide a").length===1 && el(".map-plant-guide a").href===entries[30].map;
    results.pins=all(".marker").length===entries[30].points.length && !el("#map-list input[type=checkbox]");
    results.data=entries.length===43 && entries.every((p,i)=>p.id==="plants-"+(i+1) && p.location.zh && p.location.en && p.effects.zh && p.effects.en && p.sources.every(s=>s.url.startsWith("https://")));
    const allPoints=entries.flatMap(p=>p.points);
    results.coordinates=allPoints.length===246 && new Set(allPoints.map(p=>p.id)).size===246 &&
      allPoints.every(p=>p.x>0&&p.x<100&&p.y>0&&p.y<100&&window.RDR2MapData.markers.some(m=>m.id===p.id&&m.x===p.x&&m.y===p.y));
    const mace=entries[10].points;
    results.mace=mace.length===3 && mace.some(p=>p.zh.includes("普莱恩维尤")&&p.x<30&&p.y>80) && mace.some(p=>p.zh.includes("四岔路口")&&p.x>81&&p.x<82&&p.y>23&&p.y<24);
    results.ordinaryCoverage=entries.every(p=>p.points.some(s=>s.zh&&s.en)) && entries.slice(0,30).every(p=>p.points.some(s=>s.sourceUrl!==p.map));
    const ids=raw=>query(raw).map(p=>p.number).join();
    results.health=ids("生命药剂")==="1,2,11,16,30" && ids("Health Cure")==="1,2,11,16,30" && ids("特效生命药剂")==="1,2,11,16,30" && ids("强效生命药剂")==="1,2,30";
    results.bait=ids("Potent Herbivore Bait")==="3,7,19,21,24,25";
    results.horse=ids("Special Horse Reviver")==="1,2,19,26";
    results.aliases=ids("印第安烟草")==="15" && ids("甜菜")==="5,13" && ids("图鉴043")==="43" && ids("香叶蓍")==="11" && ids("香叶耆")==="11";
    results.stew=ids("大块猎物肉")==="9,18,28" && entries[8].recipes.length===11 && entries[27].recipes.length===11;
    results.orders=entries[30].effects.zh.includes("3株") && entries[31].effects.zh.includes("7株") && entries[42].recipes.length===0;
    el("#map-category").value="orchid-habitats";el("#map-category").dispatchEvent(new Event("change",{bubbles:true}));
    results.browse=all("[data-plant]").length===13 && rendered()===entries.slice(30).map(p=>p.id).join() && !el("#map-detail h3");
    type("生命药剂");results.isolated=!el("[data-plant]");type("");
    el("#map-category").value="plant-habitats";el("#map-category").dispatchEvent(new Event("change"));
    results.ordinary=all("[data-plant]").length===30 && rendered()===entries.slice(0,30).map(p=>p.id).join() && el("#map-search").value==="";
    type("生命药剂"); results.search=rendered()==="plants-1,plants-2,plants-11,plants-16,plants-30";
    el('[data-plant="plants-16"]').click();
    results.optional=el(".map-plant-recipes").textContent.includes("(香叶耆或乳草) × 2") && el(".map-plant-guide h3").textContent==="乳草" && all(".marker").length===entries[15].points.length;
    const previous=new Promise(resolve=>window.addEventListener("popstate",resolve,{once:true}));
    el(".map-plant-back").click();await previous;
    results.retain=el("#map-search").value==="生命药剂" && all("[data-plant]").length===5;
    type("no-such-herb");results.none=!!el(".map-empty") && !el(".marker") && !el(".map-plant-guide") && !el("[data-plant]");
    type("");results.clear=all("[data-plant]").length===30;
    type("英文不存在");type("Parasol Mushroom");el("#map-search").dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}));
    el("#lang-toggle").click();
    results.english=el(".map-plant-guide h3").textContent==="Parasol Mushroom" && el(".map-plant-recipes").textContent.includes("Parasol Mushroom × 2") && el(".map-plant-guide").textContent.includes("Where to look");
    el("#lang-toggle").click();
    const selector=el("#map-category");selector.value="cigarette-cards";selector.dispatchEvent(new Event("change"));
    results.independent=!el("#map-plant-search")&&!el("#map-location-tools").hidden && all("#map-list [data-marker-id]").length===144;
    return results;
  }+")()");
  await open("/map.html?marker=map-cards-85&from=compendium","document.querySelector('#map-detail h3')");
  checks.card=await evaluate("document.querySelector('#map-category').value==='cigarette-cards' && document.querySelector('.marker.is-selected').dataset.markerId==='map-cards-85' && !!document.querySelector('#map-subcategory').value");
  await open("/map.html?marker=lf4&from=compendium","document.querySelector('#map-detail h3')");
  checks.fish=await evaluate("document.querySelector('.marker.is-selected').dataset.markerId==='lf4' && document.querySelector('#panel-step-back').textContent==='返回上一步'");
  const compendium="/compendium.html?category=plants", plant="/map.html?plant=plants-16&from=compendium";
  await open(compendium,"document.querySelector('[data-cat=plants]')");
  await evaluate("document.querySelector('#search').value='乳草';document.querySelector('#search').dispatchEvent(new Event('input'));document.querySelector('[data-id=\"plants-16\"] details').open=true;true");
  for (const name of ["returnButton","browserBack"]) {
    await evaluate("document.querySelector('a[href*=\"plant=plants-16&\"]').click();true");
    await waitFor(plant,"document.querySelector('.map-plant-guide')");
    await evaluate(name==="returnButton"?"document.querySelector('.map-plant-back').click();true":"history.back();true");
    await waitFor(compendium,"document.querySelector('[data-id=\"plants-16\"] details')");
    checks[name]=await evaluate("document.querySelector('#search').value==='乳草' && document.querySelector('[data-id=\"plants-16\"] details').open");
  }
  for (const [name,pass] of Object.entries(checks)) assert.equal(pass,true,name);
  return Object.keys(checks).length;
};
