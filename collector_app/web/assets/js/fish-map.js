(() => {
  "use strict";
  const {entries, locations, baits, references} = window.RDR2FishCatalog;
  const category = {id:"fish-habitats", zh:"鱼类钓点", en:"Fishing locations", count:entries.length};
  const fish = new Map(entries.map(item => [item.id, item]));
  const data = window.RDR2MapData;
  const existing = new Map(data.markers.map(marker => [marker.id, marker]));
  const label = (zh,en) => document.documentElement.dataset.lang === "en" ? en : zh;
  const local = item => label(item.zh,item.en);
  const node = (tag, cls, value) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value != null) n.textContent = value;
    return n;
  };
  // 普通鱼共享水域。定位到已核对的岸边地标，并在每个标点说明如何到达可抛竿的位置。
  for (const entry of entries) {
    entry.points = entry.sites.map((site, index) => {
      const info = locations[site];
      let anchor;
      if (info?.anchor === "@scene") {
        // rcm_collect_rare_fish2.c:2883，剧情结算中登记传说沟鲶的世界坐标。
        anchor = {x:63.47390016704903 + 0.009156614233224924 * -5071, y:40.17374108013517 - 0.011802865637486514 * -4137};
      } else {
        anchor = existing.get(info ? info.anchor : site);
      }
      if (!anchor) throw Error("缺少鱼类地图地标 " + site);
      const point = {id:entry.id+"-site-"+(index+1),category:category.id, subgroupId:entry.id,
        x:anchor.x,y:anchor.y,navigationOnly:true,
        zh:info ? info.zh : entry.zh+" · 钓点", en:info ? info.en : entry.en+" · Fishing spot",
        detailZh:info ? info.detailZh : entry.location.zh, detailEn:info ? info.detailEn : entry.location.en};
      data.markers.push(point);
      return point;
    });
  }
  data.categories.push(category);
  const normalize = window.collectorAnimalSearch.normalize;
  function state(id) {
    const progress = window.collectorState?.snapshot?.progress;
    const discovered = progress?.compendium?.[id];
    const row = progress?.details?.compendium?.find(r=>r.id===id);
    return {discovered, caught:Number.isInteger(row?.caught) ? row.caught : null};
  }
  function status(entry) {
    const {discovered, caught} = state(entry.id);
    const found = discovered===true ? label("已发现","Discovered") : discovered===false ? label("未发现","Undiscovered") : label("无发现记录数据","Discovery unavailable");
    const catchText = entry.number===26 ? label("剧情登记，无法钓获","Story entry, uncatchable") :
      caught===null ? label("钓获数未知","Catch count unavailable") : label("钓获 "+caught+" 条", "Caught "+caught);
    return found+" · "+catchText;
  }
  function match(text, condition) {
    const term=normalize(text), num=/^(?:#|图鉴)?(\d{1,2})$/.exec(term);
    return entries.filter(entry=>{
      if (condition) {
        const s=state(entry.id);
        if (condition==="found" && s.discovered!==true || condition==="missing" && s.discovered!==false ||
            condition==="unknown" && s.discovered!=null || condition==="caught" && !(s.caught>0 && entry.number!==26) ||
            condition==="uncaught" && !(s.caught===0 && entry.number!==26)) return false;
      }
      if (num) return entry.number===Number(num[1]);
      return [entry.zh,entry.en,entry.aliases,entry.location.zh,entry.location.en,...baits[entry.bait],...entry.points.flatMap(p=>[p.zh,p.en])].some(v=>normalize(v).includes(term));
    });
  }
  function controls(host, search, condition, change) {
    search.placeholder=label("鱼名、图鉴编号、水域或鱼饵","Fish, entry number, water or bait");
    search.setAttribute("aria-label",search.placeholder);
    const wrap=node("label"),select=node("select"); select.id="map-fish-filter";
    for(const [key,zh,en] of [["","全部","All"],["found","已发现","Discovered"],["missing","未发现","Undiscovered"],["caught","已钓获","Caught"],["uncaught","尚未钓获","Never caught"],["unknown","无发现记录数据","Discovery unavailable"]]) {
      const opt=node("option",null,label(zh,en));opt.value=key;select.append(opt);
    }
    select.value=condition;select.addEventListener("change",()=>change(select.value));
    wrap.append(node("span",null,label("存档记录","Save records")),select);
    host.replaceChildren(wrap);host.hidden=false;
  }
  function choices(list, layer, query, condition, choose) {
    const entries=match(query,condition);
    layer.replaceChildren();list.replaceChildren();
    list.append(node("p","map-species-meta",label("符合条件 "+entries.length+" 种","Matching species: "+entries.length)));
    for(const entry of entries) {
      const item=node("button","map-animal-choice map-species-choice");item.type="button";item.dataset.fish=entry.id;
      const name=node("span","map-species-name");name.append(node("strong",null,local(entry)),node("small",null,label(entry.en,entry.zh)));
      const meta=node("span","map-discovery",status(entry));meta.dataset.status=state(entry.id).discovered===true?"found":"";
      item.append(node("span","map-species-number",String(entry.number).padStart(2,"0")),name,meta);
      item.onclick=()=>choose(entry.id); list.append(item);
    }
  }
  function guide(entry, back) {
    const box=node("section","map-animal-guide map-fish-guide"), heading=node("div","map-animal-heading");
    const title=node("h3",null,local(entry));title.tabIndex=-1;
    const button=node("button","map-fish-back map-step-back",label("返回上一步","Back"));button.type="button";button.onclick=back;
    heading.append(title,button);
    box.append(heading,node("p","map-species-meta",label(entry.en,entry.zh)+" · "+status(entry)),
      node("h4",null,label("去哪找","Where to look")),node("p","map-habitat-text",local(entry.location)),
      node("h4",null,label("鱼饵","Bait or lure")),node("p",null,label(...baits[entry.bait])));
    if (entry.number>=16 && entry.number!==26 && entry.number!==29)
      box.append(node("p",null,label("第二章到熨斗湖东北岸见杰里米·吉尔后，可到拉格拉斯的鱼饵店购买特制拟饵。","Meet Jeremy Gill on northeastern Flat Iron Lake from Chapter 2, then buy special lures at the Lagras bait shop.")));
    const links=node("div","map-animal-sources");
    const sources=[[label("鱼种资料","Species guide"),entry.source],[label("地点与钓法","Location guide"),entry.number===29?references.veteran:entry.number<=15?references.normal:references.legendary]];
    if (entry.number===26) sources.push([label("剧情坐标","Story coordinates"),references.scene]);
    for(const [text,url] of sources) { const a=node("a",null,text);a.href=url;a.target="_blank";a.rel="noopener noreferrer";links.append(a); }
    box.append(links,node("h4",null,entry.number===26?label("剧情地点","Story location"):entry.number<=15?label("可前往的水域","Waters to visit"):label("任务与钓点","Mission or fishing location")));
    return box;
  }
  window.RDR2FishMap={category,fish,match,controls,choices,guide,state};
})();
