const assert = require("node:assert/strict");

// 实际进入材料链接后测试。临时状态仅在测试窗口内存中模拟，不写回存档。
module.exports = async function checkHabitatSearch(evaluate) {
  const results = await evaluate("(" + async function () {
    const el = selector => document.querySelector(selector);
    const all = selector => Array.from(document.querySelectorAll(selector));
    const choices = () => all("[data-animal]").map(node => node.dataset.animal);
    const pins = () => all(".marker").map(node => node.dataset.markerId);
    function type(term) { const input=el("#map-search");input.value=term;input.dispatchEvent(new Event("input",{bubbles:true})); }
    function open(id) { el('[data-animal="'+id+'"]').click(); }
    async function previous() {
      const restored=new Promise(resolve=>window.addEventListener("popstate",resolve,{once:true}));
      el(".map-animal-back").click();await restored;
    }
    function category(id) { const select=el("#map-category");select.value=id;select.dispatchEvent(new Event("change",{bubbles:true})); }
    const catalog=window.RDR2AnimalCatalog, native=window.collectorState, map=window.RDR2MapData;
    const found=catalog.filter(a=>native.snapshot?.progress?.compendium?.[a.id]===true).length;
    const label=()=>el("#map-species-progress").textContent;
    const result={};
    const sourceMaterial=new URLSearchParams(location.search).get("animal");
    const holders=catalog.filter(a=>a.materialId===sourceMaterial);
    result.entry=el("#map-category").value==="species-habitats" && (holders.length===1 ?
      el(".map-animal-heading h3")?.textContent===holders[0].zh :
      choices().join()===holders.map(a=>a.id).join() || holders.some(a=>a.zh===el(".map-animal-heading h3")?.textContent));
    category("species-habitats");
    result.oneCategory=el('option[value="species-habitats"]').textContent==="动物栖息地[178]" &&
      !el('option[value="hunting-habitats"]') && !el(".map-foot");
    for(const [id,title] of [["stranger-missions","陌生人任务"],["optional-story-missions","可选剧情任务"]]){
      category(id);
      const sites=map.markers.filter(m=>m.category===id), ids=new Set(sites.map(m=>m.missionId));
      const options=all("#map-subcategory optgroup option").map(o=>o.value);
      result[id]=ids.size<sites.length && ids.size===new Set(options).size && ids.size===options.length && options.every(m=>ids.has(m)) &&
        all('#map-category option[value="'+id+'"]').length===1 && el('#map-category option:checked').textContent===title+"["+ids.size+"]";
    }
    category("species-habitats");
    result.order=choices().join()===Array.from({length:178},(_,i)=>"animals-"+(i+1)).join();
    result.saveCount=label().includes(found+" / 178");
    result.searchControls=!el("#map-location-tools").hidden && el("#map-search").getBoundingClientRect().bottom<=el("#map-category").getBoundingClientRect().top && all('input[type="search"]').length===1;
    result.exact=["animals-1","animals-14","animals-60","animals-61","animals-69","animals-79","animals-80"].every(id=>{
      const a=catalog.find(a=>a.id===id);return [a.zh,a.en].every(word=>{type(word);return choices().join()===id;});
    });
    result.aliases=["西猯","西貒","佩卡里","JAVELINA","完美的西貒皮","perfect collared peccary pelt"].every(term=>{
      type(term);return choices().join()===catalog.filter(a=>a.materialId==="7508ca92").map(a=>a.id).join();
    });
    result.pelts=[["完美的落基山脉公麋鹿皮","animals-60"],["Perfect Western Moose Pelt","animals-80"]].every(([q,id])=>{
      type(q);return choices().join()===id;
    });
    type("#069");result.byNumber=choices().join()==="animals-69" && el(".map-species-number").textContent==="069";
    el("#map-search").dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}));
    result.keyboard=el(".map-animal-heading h3").textContent==="红尾鹰";
    type("NoSuchAnimal-308");result.noMatch=!choices().length && !pins().length && !!el(".map-empty");
    type("");result.clear=choices().length===178;
    const islandIds=[93,94,95,124,132,133,134].map(n=>"animals-"+n);
    el("#map-guarma-filter").click();
    result.guarmalist=choices().join()===islandIds.join() && label().includes(" / 7") && !choices().includes("animals-136");
    type("Macaw");result.guarmasearch=choices().join()===islandIds.slice(0,3).join();
    open("animals-94");result.guarmamap=el("#map-canvas").dataset.region==="guarma" && el(".map-animal-heading h3").textContent==="大绿金刚鹦鹉";
    await previous();result.guarmaback=choices().join()===islandIds.slice(0,3).join() && el("#map-guarma-filter").getAttribute("aria-pressed")==="true";
    type("矛头蝮");result.guarmano136=choices().length===0;
    type("");el("#map-guarma-filter").click();
    // 完整178项由数据测试逐项检查。窗口覆盖本土、瓜玛、双地图和传奇动物等不同显示方式。
    // 连续打开所有条目会把数百次导航挤进一秒，超出浏览器的历史写入频率。
    result.entryViews=true;
    for (const number of [1,5,60,69,93,94,124,132,136,163,178]) {
      const a=catalog[number-1];
      open(a.id);
      const g=window.RDR2SpeciesHabitats[a.id],m=window.RDR2HuntingMethods[a.id];
      const actual=all(".map-animal-sources a").map(link=>link.href);
      const guidePins=a.markerIds.filter(id=>map.markers.find(pin=>pin.id===id).guideImage);
      const ok=el(".map-animal-heading h3").textContent===a.zh && el(".map-habitat-text").textContent===g.zh &&
        el(".map-hunting-method").textContent===m.zh && all(".map-animal-guide h4").some(h=>h.textContent==="推荐猎杀方式") &&
        actual.join()===g.sources.map(s=>new URL(s.url).href).join() && actual.some(h=>h.includes("powerpyx.com")) &&
        !actual.some(h=>h.includes("gamefaqs.gamespot.com")) && !el(".co-map-source") &&
        a.markerIds.filter(id=>(map.markers.find(pin=>pin.id===id).region||"mainland")===g.guideRegion).join()===pins().join() &&
        el("#map-canvas").dataset.region===g.guideRegion && !el("#map-detail").hidden &&
        (a.materialId ? el("[data-material]")?.textContent===window.RDR2MaterialLabels[a.materialId].zh : !el("[data-material]")) &&
        guidePins.length===1 && guidePins[0]===el(".marker.is-selected")?.dataset.markerId && label().includes(found+" / 178");
      result.entryViews &&= ok; await previous();
    }
    const m=window.RDR2HuntingMethods;
    result.specialMethods=m["animals-5"].zh.includes("小型猎物箭") && m["animals-36"].zh.includes("伸手") &&
      m["animals-51"].zh.includes("研究") && m["animals-178"].zh.includes("品质固定");
    open("animals-5");
    result.batText=el(".map-habitat-text").textContent.includes("拉纳赫奇河岸") && el(".map-habitat-text").textContent.includes("极乐池");
    result.batFirst=el(".marker.is-selected").dataset.markerId==="powerpyx-species-5" && el("#map-detail").textContent.includes("拉纳赫奇河岸");
    el("#lang-toggle").click();
    result.english=el('option[value="species-habitats"]').textContent==="Animal habitats[178]" &&
      el(".map-hunting-method").textContent===m["animals-5"].en && el(".map-habitat-text").textContent===window.RDR2SpeciesHabitats["animals-5"].en;
    result.missionEnglish=[["stranger-missions","Stranger Missions"],["optional-story-missions","Optional Story Missions"]].every(([id,title])=>{
      const n=new Set(map.markers.filter(pin=>pin.category===id).map(pin=>pin.missionId)).size;
      return el('#map-category option[value="'+id+'"]').textContent===title+"["+n+"]";
    });
    el("#lang-toggle").click();
    await previous();
    open("animals-136");
    const islandPin=el(".marker.is-selected").dataset.markerId;
    const offsets=all(".map-list-focus").map(b=>b.getBoundingClientRect().left-b.parentElement.getBoundingClientRect().left);
    result.locationRows=offsets.length>1 && Math.max(...offsets)-Math.min(...offsets)<1 && !el("#map-list input[type=checkbox]") &&
      el(".map-list-title").textContent==="位置一・对应攻略图" && all(".map-list-title")[1].textContent==="位置二";
    result.islandFirst=el("#map-canvas").dataset.region==="guarma" && el(".map-pin-note").textContent.includes("静水溪小屋") &&
      el(".map-animal-sources a").textContent.includes("瓜玛");
    el('#map-regions [data-region="mainland"]').click();
    result.guarmacross=el("#map-canvas").dataset.region==="mainland" && el("#map-detail").textContent.includes("静水溪小屋") && !pins().includes(islandPin);
    el('.map-list-focus[data-marker-id="'+islandPin+'"]').click();
    el("#reset-view").click();
    const left=()=>parseFloat(el(".marker.is-selected").style.left), original=left();
    el("#zoom-in").click();
    result.islandZoom=el("#map-canvas").dataset.region==="guarma" && pins().join()===islandPin && Math.abs(left()-original)>1;
    const canvas=el("#map-canvas");
    result.islandImage=false;
    for(let n=0;n<80 && !result.islandImage;n++){
      await new Promise(resolve=>setTimeout(resolve,25));
      if (!performance.getEntriesByType("resource").some(r=>r.name.includes("/guarma.webp") && r.responseEnd>0)) continue;
      const pixels=canvas.getContext("2d").getImageData(0,Math.floor(canvas.height*.52),canvas.width,1).data;
      const reds=new Set();for(let i=0;i<pixels.length;i+=8)reds.add(pixels[i]);
      result.islandImage=reds.size>20;
    }
    category("species-habitats");
    try {
      const [one,two,three]=catalog;
      window.collectorState={...native,path:"test",snapshot:{progress:{compendium:{[one.id]:true,[two.id]:false}}},manual:{compendium:{[three.id]:true}}};
      window.dispatchEvent(new Event("storage"));
      result.partial=label().includes("1 / 178") && label().includes("176 种无存档数据") && el('#map-species-filter option[value="unknown"]').textContent==="无存档数据";
      const picker=el("#map-species-filter");
      function pick(s){picker.value=s;picker.dispatchEvent(new Event("change",{bubbles:true}));return choices();}
      result.status=pick("found").join()===one.id && pick("missing").join()===two.id && pick("unknown").length===176;
      open(three.id);result.manual=el(".map-species-meta .map-discovery").dataset.status==="unknown" && !!el(".map-species-manual") && label().includes("1 / 178");
      window.collectorState.snapshot.progress.compendium={"animals-93":true,"animals-94":false,"animals-136":true};
      el("#map-guarma-filter").click();
      result.guarmastatus=pick("found").join()==="animals-93" && pick("missing").join()==="animals-94" && pick("unknown").length===5 && label().includes("1 / 7");
    } finally {window.collectorState=native;window.dispatchEvent(new Event("storage"));}
    category("cigarette-cards");
    const card=el(".map-list-title").textContent, q=el("#map-search");q.value=card;q.dispatchEvent(new Event("input",{bubbles:true}));
    result.otherCategories=el(".map-list-title").textContent===card && !el("#map-location-tools").hidden && !el("#map-animal-search");
    result.collectibleCheck=el(".map-list-check").getBoundingClientRect().width>0 && !el(".map-list-check").disabled &&
      el(".map-list-focus").getBoundingClientRect().left>el(".map-list-check").getBoundingClientRect().right;
    async function visit(search,verify){
      const frame=document.createElement("iframe");frame.style.cssText="width:320px;height:200px;position:fixed;left:-1000px";
      frame.src="/map.html"+search;document.body.append(frame);
      try{
        for(let n=0;n<200;n++){const d=frame.contentDocument;if(d?.querySelector("#map-category"))return verify(d);await new Promise(r=>setTimeout(r,25));}
        return false;
      }finally{frame.remove();}
    }
    result.default=await visit("",d=>d.querySelector("#map-category").value==="species-habitats" && d.querySelectorAll("[data-animal]").length===178);
    result.oneProvider=await visit("?animal=7508ca92",d=>d.querySelector(".map-animal-heading h3")?.textContent===catalog.find(a=>a.materialId==="7508ca92").zh &&
      d.querySelector(".map-back").getAttribute("href")==="index.html");
    result.multipleProviders=await visit("?animal=fcd328d3",d=>{
      const buttons=()=>Array.from(d.querySelectorAll("[data-animal]"));
      if(buttons().map(x=>x.dataset.animal).join()!=="animals-14,animals-15,animals-16" || d.querySelectorAll(".marker").length!==0)return false;
      for(const a of catalog.filter(e=>e.materialId==="fcd328d3")){
        buttons().find(b=>b.dataset.animal===a.id).click();
        if(d.querySelector(".map-animal-heading h3").textContent!==a.zh ||
          Array.from(d.querySelectorAll(".marker"),p=>p.dataset.markerId).join()!==a.markerIds.join())return false;
        d.querySelector("[data-material]").click();
        if(buttons().length!==3)return false;
      }
      const input=d.querySelector("#map-search");input.value="红尾鹰";input.dispatchEvent(new Event("input",{bubbles:true}));
      return buttons().map(b=>b.dataset.animal).join()==="animals-69" && d.querySelector(".map-back").getAttribute("href")==="index.html";
    });
    result.journalReturn=await visit("?species=animals-69",d=>{
      if(d.querySelector(".map-animal-heading h3").textContent!=="红尾鹰")return false;
      d.querySelector("[data-material]").click();return d.querySelectorAll("[data-animal]").length===3 &&
        d.querySelector(".map-back").getAttribute("href")==="index.html" && d.querySelector(".map-material-subset .map-step-back").textContent==="返回上一步";
    });
    result.islandDirect=await visit("?species=animals-136",d=>
      d.querySelector("#map-canvas").dataset.region==="guarma" && d.querySelector("#map-regions [aria-pressed=true]")?.dataset.region==="guarma" &&
      d.querySelector(".marker.is-selected")?.dataset.markerId==="powerpyx-guarma-136");
    return result;
  }.toString()+")()");
  for(const [name,ok] of Object.entries(results))assert.equal(ok,true,"动物地图验收失败 "+name);
  return Object.keys(results).length;
};
