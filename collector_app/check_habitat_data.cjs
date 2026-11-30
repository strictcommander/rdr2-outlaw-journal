const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
const web = "web/assets/js/";
const materialIds = Object.keys(JSON.parse(read("data/trapper.json")).materials).sort();
const sources = ["habitat-land.js", "habitat-fauna.js", "habitat-legendary.js"];
const window = {RDR2MapData: {categories: [], markers: []}};
const context = vm.createContext({window});
test("每种动植物的地点都有说明，动物首个地点对应攻略原图", () => {
  const sandbox=vm.createContext({window:{}});
  const files=["web/animal-catalog.js", ...["map-markers","map-data","habitats","compendium-habitats",
    "species-markers","powerpyx-pins","animal-areas-east","plant-data","plant-map","animal-locations"].map(name=>web+name+".js")];
  for (const file of files) vm.runInContext(read(file),sandbox);
  const {RDR2MapData:data,RDR2AnimalCatalog:animals,RDR2PlantCatalog:plants}=sandbox.window;
  const markers=new Map(data.markers.map(marker=>[marker.id,marker]));
  for (const animal of animals) {
    assert.equal(markers.get(animal.markerIds[0]).guideImage,true,animal.id);
    for (const id of animal.markerIds) {
      const pin=markers.get(id);
      assert.ok(pin.detailZh && pin.detailEn,id);
      assert.doesNotMatch(pin.detailZh,/原图准星所在位置|的游戏地图栖息地图标/);
      assert.ok(pin.x>0 && pin.x<100 && pin.y>0 && pin.y<100,id);
    }
  }
  for (const plant of plants) {
    const originals=plant.points.filter(p=>p.sourceUrl===plant.map);
    for (const [i,point] of plant.points.entries()) {
      const pin=markers.get(point.id);
      assert.equal(Boolean(pin.guideImage),point.sourceUrl===plant.map);
      assert.equal(pin.zh.includes("・对应攻略图"),i===0 && originals.length===1);
      assert.equal(pin.en.includes("guide image"),i===0 && originals.length===1);
      assert.match(pin.zh,/^位置[一二三四五六七八九十]+/u);
      assert.ok(pin.detailZh && pin.detailEn,point.id);
    }
  }
  assert.equal(markers.get("plant-site-42-21").zh,"位置二十一");
  assert.equal(markers.get("plant-site-1-1").zh,"位置一・对应攻略图");
  assert.equal(markers.get(plants[0].points[1].id).zh,"位置二");
  assert.ok(animals[19].markerIds.map(id=>markers.get(id)).some(pin=>pin.detailZh.includes("华莱士车站东北")));
});
const allowedHosts = new Set(read("electron/main.cjs").match(/const referenceHosts = new Set\(\[([^\]]+)\]/)[1].match(/"[^"]+"/g).map(JSON.parse));

function verifySources(entry,id) {
  assert.ok(entry.zh.trim() && entry.en.trim() && entry.sources.length, id);
  for (const source of entry.sources) {
    const url = new URL(source.url);
    assert.ok(source.title.trim() && url.protocol === "https:" && allowedHosts.has(url.hostname), source.url);
  }
}

test("图鉴关联的材料名称与捕兽人配方一致", () => {
  const sandbox={window:{}};
  vm.runInNewContext(read("web/material-names.js"),sandbox);
  const {RDR2MaterialLabels: labels,collectorMaterialNames: lookup}=sandbox.window;
  assert.deepEqual(Object.keys(labels).sort(),materialIds);
  for (const [id,row] of Object.entries(JSON.parse(read("data/trapper.json")).materials)) {
    assert.equal(labels[id].zh,row.name);
    assert.equal(labels[id].en,row.nameEn);
    for(const key of [id,row.name,row.nameEn,row.animal,row.animalEn]) assert.equal(lookup[key],id);
  }
});

test("地图载入物种数据、狩猎提示和攻略原图图钉", () => {
  const page=read("web/map.html");
  const expected=["habitats.js","compendium-habitats.js","species-markers.js","hunting-methods.js","powerpyx-pins.js","map.js"];
  const scripts=Array.from(page.matchAll(/data-src="assets\/js\/([^"]+)"/g),match=>match[1]);
  assert.deepEqual(scripts.filter(name=>expected.includes(name)),expected);
  for(const old of sources) assert.ok(!scripts.includes(old));
});

test("178 个图鉴编号与存档、材料、该物种的地点一致", () => {
  const sandbox={window:{}};
  vm.createContext(sandbox);
  const mapFiles = ["web/animal-catalog.js", ...["map-markers.js","map-data.js","habitats.js","compendium-habitats.js","species-markers.js","hunting-methods.js","powerpyx-pins.js"].map(file=>web+file)];
  for (const file of mapFiles) vm.runInContext(read(file),sandbox);
  const {RDR2AnimalCatalog: catalog, RDR2SpeciesHabitats: guides, RDR2MapData: data} = sandbox.window;
  const map = new Map(data.markers.map(m=>[m.id,m]));
  const ids=Array.from(catalog,s=>s.id);
  assert.deepEqual(ids,Array.from({length:178},(_,i)=>"animals-"+(i+1)));
  assert.deepEqual(Object.keys(guides).sort(),[...ids].sort());
  assert.deepEqual(Object.values(JSON.parse(read("data/compendium_ids.json")).Animal).sort(),[...ids].sort());
  assert.deepEqual([...new Set(Array.from(catalog,s=>s.materialId).filter(Boolean))].sort(),materialIds);
  const methods=sandbox.window.RDR2HuntingMethods;
  assert.deepEqual(Object.keys(methods).sort(),[...ids].sort());
  const guarma = new Set([93,94,95,124,132,133,134,136]);
  const guidePoints=[...map.values()].filter(point=>point.guideImage);
  assert.equal(guidePoints.filter(point=>point.region==="guarma").length,8);
  assert.equal(guidePoints.filter(point=>point.region!=="guarma").length,170);
  for (const animal of catalog) {
    assert.ok(methods[animal.id].zh && methods[animal.id].en);
    assert.ok(guides[animal.id].sources.some(ref=>ref.url.includes("www.powerpyx.com/")));
    assert.ok(guides[animal.id].sources.every(ref=>!ref.url.includes("gamefaqs.gamespot.com")));
    verifySources(guides[animal.id],animal.id);
    const index=Number(animal.id.split("-")[1]);
    const image=guides[animal.id].sources.find(ref=>ref.url.includes("www.powerpyx.com/")).url;
    const guidePins=animal.markerIds.filter(id=>map.get(id).guideImage);
    if(guarma.has(index)){
      assert.equal(guides[animal.id].guideRegion,"guarma");
      assert.equal(map.get(guidePins[0]).region,"guarma");
    }else{
      assert.equal(guides[animal.id].guideRegion,"mainland");
      assert.notEqual(map.get(guidePins[0]).region,"guarma");
    }
    assert.equal(guidePins.length,1);
    assert.equal(guidePins[0],animal.markerIds[0]);
    assert.equal(map.get(guidePins[0]).sourceUrl,image);
    assert.equal(new Set(animal.markerIds).size,animal.markerIds.length,animal.id);
    for (const markerId of animal.markerIds) {
      const marker=map.get(markerId);
      assert.ok(marker && [marker.x,marker.y].every(v=>Number.isFinite(v) && v>=0 && v<=100),markerId);
    }
  }
  const bat=map.get(catalog[4].markerIds[0]);
  assert.equal(bat.x,80.34656); assert.equal(bat.y,63.29855);
  const island=data.guarmaImage;
  assert.equal(island.width,1296); assert.equal(island.height,1424);
  for (const [numbers,x,y] of [[[93,94,95],1030.62,915.31],[[124],1012.26,928.69],[[132,133,134,136],950.4,963.05]]) {
    for (const n of numbers) {
      const pin=map.get(catalog[n-1].markerIds[0]);
      assert.ok(Math.abs(pin.x * island.width / 100-x)<.01 && Math.abs(pin.y * island.height / 100-y)<.01);
    }
  }
});

test("材料入口和动物列表能定位到对应的地图标记", () => {
  vm.runInContext(read(web + "habitats.js"), context);
  assert.deepEqual(Object.keys(window.collectorHabitatAnimals).sort(), materialIds);
  const markers = window.RDR2MapData.markers;
  assert.equal(new Set(markers.map(m => m.id)).size, markers.length);
  assert.deepEqual([...new Set(markers.map(m => m.subgroupId))].sort(), materialIds);
  assert.ok(markers.every(m => [m.x, m.y].every(v => Number.isFinite(v) && v >= 0 && v <= 100)));
});
