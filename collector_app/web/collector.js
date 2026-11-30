/* 亡命手记。游戏进度只使用当前存档的服务端快照。 */
(() => {
  "use strict";
  const langKey = "rdr2-full-checklist-lang";
  const L = (zh,en) => localStorage.getItem(langKey)==="en" ? en : zh;
  const embedded = new URLSearchParams(location.search).get("embed")==="1";
  const el = (tag, label, cls) => {
    const node=document.createElement(tag);
    if(label!=null) node.textContent=label;
    if(cls) node.className=cls;
    return node;
  };
  const button = (text,fn,cls) => {
    const b=el("button",text,cls); b.type="button";
    b.onclick=()=>Promise.resolve().then(fn).catch(showError);
    return b;
  };
  const peers=new BroadcastChannel("rdr2-collector-local-updates");
  let state, bar, veil, message, busy=false, pending=Promise.resolve(), seq=0;
  let materialRevision=0;
  async function api(url,body) {
    const res=await fetch("/api/"+url,body===undefined ? {cache:"no-store"} :
      {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
    let data;
    try {data=await res.json();} catch {throw Error(L("本机服务没有返回可读的结果","The local service returned an unreadable response")+" ("+res.status+")");}
    if(!res.ok || (data.error && !("effective" in data)))throw Error(data.error || ("HTTP "+res.status));
    return data;
  }
  function showError(error) {
    if(embedded) {parent.postMessage({type:"collector-error",reason:String(error.message||error)},location.origin);return;}
    if(!message) {message=el("aside",null,"co-message");message.setAttribute("role","alert");document.body.append(message);}
    message.replaceChildren(el("span",L("操作失败。","Action failed. ")+String(error.message||error)),button(L("关闭","Close"),()=>message.remove()));
    if(veil?.open)veil.append(message);else if(!message.isConnected)document.body.append(message);
  }
  function enqueue(url,body) {
    const intended=state.path;
    if(!intended){showError(Error(L("请先选择一个游戏存档。","Choose a save file first.")));return;}
    if(state.conflicts?.length){showError(Error(L("请先核对本次更新的差异。","Resolve the current update first.")));return;}
    const work=pending.then(()=>api(url,{...body,path:intended}));
    work.then(()=>peers.postMessage({path:intended}),()=>{});
    pending=work.catch(err=>{showError(err);});
    return work;
  }
  window.collectorSet = changes => {
    if(!state.path || state.conflicts?.length) {showError(Error(state.path?L("请先核对更新差异。","Review differences first."):L("请先选择存档。","Choose a save first."))); return;}
    const unique=new Map();
    for(const c of changes)unique.set(c.section+":"+c.id,{...c,value:!!c.value});
    const edits=[...unique.values()].filter(c=>state.effective[c.section]?.[c.id]!==c.value);
    if(!edits.length)return;
    for(const c of edits){state.effective[c.section][c.id]=c.value;if(state.manual?.[c.section])state.manual[c.section][c.id]=c.value;}
    enqueue("manual",{changes:edits})?.catch(()=>reloadConfirmed());
    if(edits.some(c=>c.section==="checks" && /^(trc|st\d+$|pearson-)/.test(c.id))){
      ++materialRevision;
      refreshLedger();
    }
  };
  window.collectorNote=(section,id,value)=>{
    if(!state.path){showError(Error(L("请先选择存档。","Choose a save first.")));return;}
    if((state.notes[section]?.[id]||"")===value)return;
    state.notes[section][id]=value;
    enqueue("notes",{section,id,value})?.catch(()=>reloadConfirmed());
  };
  async function reloadConfirmed(close=true){
    try{state=window.collectorState=await api("state");
      window.dispatchEvent(new Event("storage"));
      refreshLedger();
      if(close&&veil?.open)veil.close();
    }catch(err){showError(err);}
  }
  peers.onmessage=async e=>{
    if(state && state.path===e.data?.path){await pending;await reloadConfirmed(false);}
  };
  const mainKey="rdr2-full-checklist-v2",compKey="rdr2-compendium-v1",coatKey="rdr2-compendium-horse-coats-v1";
  function readPart(k) {
    if(k===mainKey){
      const values={};
      const notes=state.notes.checks;
      for(const id of new Set([...Object.keys(state.effective.checks),...Object.keys(notes)]))
        values[id]={c:!!state.effective.checks[id],m:notes[id]||""};
      return values;
    }
    if(k===compKey || k===coatKey){
      return Object.fromEntries(Object.entries(state.effective.compendium).filter(([id,on])=>on && id.startsWith("horsecoat-")===(k===coatKey)));
    }
    if(k==="rdr2-compendium-notes-v1")return state.notes.compendium;
    return null;
  }
  // 旧页继续使用自己的界面和勾选联动，存储接口在此改为当前所选档。
  window.collectorStore={
    getItem(k){const part=readPart(k);return part===null?localStorage.getItem(k):JSON.stringify(part);},
    setItem(k,text){
      const old=readPart(k);
      if(old===null){localStorage.setItem(k,text);if(k===langKey&&bar){bar.remove();toolbar();}return;}
      const next=JSON.parse(text), edits=[];
      for(const id of new Set([...Object.keys(next),...Object.keys(old)])){
        if(k===mainKey){if(!!next[id]?.c!==!!old[id]?.c)edits.push({section:"checks",id,value:!!next[id]?.c});}
        else if(k===compKey||k===coatKey){if(!!next[id]!==!!old[id])edits.push({section:"compendium",id,value:!!next[id]});}
      }
      window.collectorSet(edits);
    },
    removeItem(k){if(readPart(k)===null)localStorage.removeItem(k);}
  };
  window.addEventListener("message",e=>{
    if(e.origin===location.origin && e.data?.type==="collector-error")showError(Error(e.data.reason));
  });
  const baseName=p=>p?.split(/[\\/]/).pop()||"";
  function closePanel(){++seq;if(veil?.open)veil.close();}
  function sheet(title,wide=false) {
    ++seq;
    if(!veil){
      veil=el("dialog",null,"co-sheet");veil.setAttribute("aria-labelledby","co-heading");
      document.body.append(veil);
    }
    veil.classList.toggle("co-wide",wide);
    const head=el("header",null,"co-head");
    const h=el("h2",title);h.id="co-heading";
    const close=button("×",closePanel,"co-close");close.setAttribute("aria-label",L("关闭","Close"));
    head.append(h,close);
    const body=el("div",null,"co-content");
    veil.replaceChildren(head,body);
    if(!veil.open)veil.showModal();
    return body;
  }
  function navigate(url) {pending.then(()=>location.assign(url));}
  const fileDisplay=()=>state.path ? baseName(state.path) : L("请选择存档","Choose a save");
  async function sync(url,body) {
    if(busy)return;busy=true;
    document.body.classList.add("co-working");
    if(bar)bar.dataset.message=L("正在读取…","Reading…");
    try {
      await pending;
      const data=await api(url,body);
      state=window.collectorState=data.effective?data:await api("state");
      if(state.conflicts?.length){closePanel();if(bar){bar.remove();toolbar();}conflicts();}
      else location.reload();
    }finally{busy=false;document.body.classList.remove("co-working");if(bar)delete bar.dataset.message;}
  }
  async function selectSave(){
    const host=sheet(L("选择游戏存档","Select a game save"));
    const stamp=seq;
    const account=el("select");account.setAttribute("aria-label",L("Steam 成就账号","Steam achievements account"));
    const withAccount=path=>({path,...(account.value?{account:account.value}:{})});
    host.append(el("p",L("选择要追踪的存档槽，也可以从其他文件夹打开存档。","Choose the slot to track, or browse to another folder."),"co-muted"));
    const container=el("div",null,"co-saves");host.append(container);
    host.append(button(L("浏览本机文件…","Browse files…"),async()=>{
      const chosen=await window.rdr2Desktop.selectSave();
      if(chosen.path)await sync("select",withAccount(chosen.path));
    },"co-accent"));
    const info=await api("saves");if(seq!==stamp)return;
    if(info.steamAccounts?.length>1){
      const aLabel=el("label",L("Steam 成就账号 ","Steam achievements account "));
      const prompt=el("option",L("沿用上次选择","Use previous selection"));prompt.value="";account.append(prompt);
      for(const id of info.steamAccounts){const op=el("option",String(id));op.value=id;account.append(op);}
      account.value=state.snapshot?.steam?.account || "";
      aLabel.append(account);container.before(aLabel);
    }
    if(!info.saves?.length)container.append(el("p",L("常用存档目录中没有找到存档。","No saves found in the standard folders.")));
    function describe(row){
      let time=row.mtime;
      if(typeof time==="number")time=new Date(time<1e11?time*1000:time).toLocaleString();
      return [row.profile,row.name,time].filter(Boolean).join(" · ");
    }
    for(const row of info.saves||[]){
      const bt=button("",()=>sync("select",withAccount(row.path)),"co-save");
      bt.append(el("strong",row.title||row.name||baseName(row.path)),el("small",describe(row)));
      bt.title=row.path;container.append(bt);
    }
  }
  function labelFor(section,id){
    const garment=state.snapshot?.trapper?.items?.find(x=>x.id===id)||state.snapshot?.pearson?.items?.find(x=>x.id===id);
    const ach=state.snapshot?.steam?.achievements?.find(x=>x.id===id);
    const progressRow=state.snapshot?.progress?.details?.rows?.find(r=>r.id===id);
    return garment?.name||ach?.name||progressRow?.title||window.collectorLabels?.[section]?.[id]||id;
  }
  function conflicts(){
    const host=sheet(L("核对手动记录与读档差异","Review differences"),true);
    const target=state.pendingPath || state.path;
    const slot=el("strong",L("正在核对存档 ","Reviewing save ")+baseName(target));slot.title=target;host.append(slot);
    host.append(el("p",L("下列项目已经重新读取。请选择每项要保留的记录。","These results have been read again. Choose which value to keep for each item.")));
    const choices={}, table=el("div",null,"co-list"), picks=[];
    for(const c of state.conflicts){
      const row=el("div",null,"co-choice"),name=el("strong",labelFor(c.section,c.id));
      name.title=c.id;row.append(name);
      for(const [source,label,val] of [["manual",L("手动","Manual"),c.manual],["auto",L("读档","Save"),c.auto]]){
        const la=el("label"),radio=el("input");radio.type="radio";radio.name=c.key;radio.value=source;
        radio.onchange=()=>{choices[c.key]=source;};
        picks.push(radio);la.append(radio,document.createTextNode(label+" · "+(val?L("已完成","Complete"):L("未完成","Incomplete"))));
        row.append(la);
      }
      table.append(row);
    }
    const actions=el("div",null,"co-actions");
    for(const [value,label] of [["manual",L("全部保留手动","Keep all manual")],["auto",L("全部采用读档","Use all save values")]]){
      actions.append(button(label,()=>{for(const r of picks){r.checked=r.value===value;choices[r.name]=value;}}));
    }
    host.append(actions,table,button(L("保存所选结果","Apply choices"),()=>{
      if(Object.keys(choices).length!==state.conflicts.length)throw Error(L("每个差异都需要选择一个结果。","Choose a value for each difference."));
      return sync("resolve",{choices});
    },"co-accent"),button(L("取消本次更新","Cancel this update"),()=>sync("cancel",{})));
  }
  function scopeTitle(row){return L(row.name,row.nameEn||row.name)||row.id;}
  const materialIndexes=new WeakMap();
  function materialIndex(catalog){
    if(materialIndexes.has(catalog))return materialIndexes.get(catalog);
    const names=Object.fromEntries(Object.entries(catalog.materials).map(([id,m])=>[id,{zh:m.animal,en:m.animalEn}]));
    const index=window.collectorAnimalSearch.build(names,window.collectorMaterialNames,true);
    const animals=new Map(window.RDR2AnimalCatalog.map(a=>[a.id,a]));
    for(const [id,m] of Object.entries(catalog.materials)){
      const terms=[m.name,m.nameEn];
      for(const species of [m.species].flat()){
        const animal=animals.get(species);
        if(animal)terms.push(animal.zh,animal.en);
      }
      index.get(id).terms.push(...terms.filter(Boolean).map(window.collectorAnimalSearch.normalize));
    }
    materialIndexes.set(catalog,index);
    return index;
  }
  function materialSearchPlan(merchant,query,status,allowed,aliases){
    const t=state.snapshot?.[merchant];
    if(!t?.materials || !t?.items || t.error)return;
    const {normalize,matches}=window.collectorAnimalSearch;
    if(["捕兽人和皮尔森缺料","trapper and pearson materials"].includes(query))query="缺料";
    const crafter=query.match(/^(捕兽人|皮尔森|皮尔逊|trapper\b|pearson\b)[\s·：:的]*/u);
    if(crafter){
      if((/捕兽人|trapper/u.test(crafter[1]))!==(merchant==="trapper"))return;
      query=query.slice(crafter[0].length);
    }
    const missing=/^(?:缺皮|缺料|缺少的|只看缺料|missing\b)/u.test(query);
    if(query==="缺皮")query="皮";
    else query=query.replace(/^(?:缺少的|缺料|只看缺料|missing\b)\s*/u,"");
    if(["材料","制作材料","配方","materials","recipes"].includes(query))query="";
    if(merchant==="trapper" && ["服装","服饰","衣服","garments"].includes(query))query="";
    const canUse=item=>allowed(item.id) && (status==="all" || (status==="complete")===Boolean(state.effective.checks[item.id] ?? item.owned));
    const items=t.items.filter(canUse);
    if(!items.length)return;
    const index=materialIndex(t);
    const direct=new Set([...index.values()].filter(m=>matches(m,query)).map(m=>m.id));
    const groups=new Map(t.groups.map(g=>[g.id,g]));
    const terms=(row)=>[row.name,row.nameEn,...(aliases.get(row.id)||[])].filter(Boolean).map(normalize);
    const exact=items.filter(item=>terms(item).includes(query) || terms(groups.get(item.group)).includes(query));
    const byMaterial=items.filter(item=>Object.keys(item.recipe).some(id=>direct.has(id)));
    const recipes=exact.length ? exact : byMaterial.length ? [] : items.filter(item=>
      matches({terms:terms(item).concat(terms(groups.get(item.group)))},query));
    const selection=recipes.length ? recipes : byMaterial;
    if(selection.length)return {merchant,selection,materials:recipes.length ? null : direct,
      recipeNames:recipes.map(scopeTitle),missing};
  }
  window.collectorSearchMaterials=(host,term,status,chapter,allowed,aliases)=>{
    let results=host.nextElementSibling?.matches(".co-global-materials") ? host.nextElementSibling : null;
    const query=window.collectorAnimalSearch.normalize(term);
    host.hidden=Boolean(query);
    if(!query){
      results?.remove();
      if(history.state?.ledgerSearch)history.replaceState({...history.state,ledgerSearch:null},"");
      return false;
    }
    const key=JSON.stringify([query,status,chapter,L("zh","en")]);
    // 焦点和进度更新都会重新筛选；相同的结果保留原表、展开的配方和正在进行的读取。
    if(results?.searchKey===key && results.saveState===state && results.revision===materialRevision)
      return results.hasMatches;
    const oldMissing=results?.dataset.onlyMissing ??
      (history.state?.ledgerSearch?.save===state.path ? String(history.state.ledgerSearch.onlyMissing) : null);
    if(!results){results=el("div",null,"co-ledger co-global-materials");host.after(results);}
    const openRecipes=new Set(results.searchKey===key ?
      Array.from(results.querySelectorAll("details[open][data-material]"),d=>d.dataset.material) : []);
    const plans=["trapper","pearson"].map(key=>materialSearchPlan(key,query,status,allowed,aliases)).filter(Boolean);
    Object.assign(results,{searchKey:key,saveState:state,revision:materialRevision,hasMatches:plans.length>0,materialsReady:null});
    results.replaceChildren();
    results.refreshSearch=()=>window.collectorSearchMaterials(host,term,status,chapter,allowed,aliases);
    const container=el("div");results.append(container);
    if(!plans.length)return false;
    const localMissing=host.querySelector('.co-actions input[type="checkbox"]')?.checked ??
      (history.state?.ledger?.save===state.path ? history.state.ledger.onlyMissing : true);
    const onlyMissing=el("input");onlyMissing.type="checkbox";
    const forced=plans.some(plan=>plan.missing);
    onlyMissing.checked=forced || (oldMissing==null ? localMissing : oldMissing==="true");onlyMissing.disabled=forced;
    const flag=el("label");flag.append(onlyMissing,L("只看缺料","Missing only"));container.append(flag);
    const content=el("div");container.append(content);
    onlyMissing.onchange=()=>{
      openRecipes.clear();
      for(const d of content.querySelectorAll("details[open][data-material]"))openRecipes.add(d.dataset.material);
      results.dataset.onlyMissing=String(onlyMissing.checked);
      history.replaceState({...history.state,ledgerSearch:{save:state.path,onlyMissing:onlyMissing.checked}},"");
      draw();
    };
    let loaded;
    function draw(){
      if(!loaded || !container.isConnected)return;
      content.replaceChildren();
      for(const [i,plan] of plans.entries()){
        const wanted=loaded[i].materials.filter(m=>!plan.materials || plan.materials.has(m.id));
        const visible=wanted.filter(m=>!onlyMissing.checked || m.missing==null || m.missing>0);
        const section=el("section");section.dataset.crafter=plan.merchant;
        section.append(el("h3",plan.merchant==="trapper" ? L("捕兽人缺料","Trapper materials") : L("皮尔森缺料","Pearson materials")));
        if(plan.recipeNames.length)section.append(el("p",plan.recipeNames.join(L("、",", ")),"co-muted"));
        const uses=plan.selection.filter(i=>!onlyMissing.checked || !(state.effective.checks[i.id] ?? i.owned));
        if(visible.length)section.append(materialTable(plan.merchant,visible,uses));
        else section.append(el("p",L("当前范围没有材料缺口","No materials are missing in this selection")+
          (wanted.length===1 ? " · "+scopeTitle(wanted[0]) : "")));
        content.append(section);
      }
      for(const d of content.querySelectorAll("details[data-material]"))
        if(openRecipes.has(d.dataset.material))d.open=true;
    }
    async function load(){
      await pending;
      if(!container.isConnected)return;
      loaded=await Promise.all(plans.map(plan=>{
        const params=new URLSearchParams({merchant:plan.merchant});
        if(plan.selection.length!==state.snapshot[plan.merchant].items.length)
          for(const item of plan.selection)params.append("item",item.id);
        return api("materials?"+params);
      }));
      draw();
    }
    results.materialsReady=load().catch(error=>{
      if(container.isConnected){results.saveState=null;showError(error);}
    });
    return true;
  };
  function materialTable(merchant,materials,uses){
    const pearson=merchant==="pearson";
    const wrap=el("div",null,"co-table-wrap"),tab=el("table");const head=tab.createTHead().insertRow();
    [L("材料","Material"),L("待做需求","Needed"),pearson?L("营地余量","Camp stock"):L("店内余量","In stock"),L("还差","Missing"),L("狩猎地点","Hunting areas")].forEach(x=>head.append(el("th",x)));
    if(uses)head.append(el("th",pearson?L("用于哪些升级","Upgrades using this material"):L("用于哪些服饰","Garments using this material")));
    const tb=tab.createTBody();
    for(const m of materials){
      const r=tb.insertRow();
      r.insertCell().textContent=scopeTitle(m);
      r.insertCell().textContent=m.required??"—";
      r.insertCell().textContent=m.stock??L("未知","Unknown");
      const missing=r.insertCell();missing.textContent=m.missing==null?L("未知","Unknown"):String(m.missing);
      if(m.legendary && m.hunts!=null)missing.append(el("small",L("还需猎 ","Hunts left ")+m.hunts));
      if(m.legendary && m.huntStatus)missing.append(el("small",m.huntStatus));
      if(m.missing>0)missing.className="co-deficit";
      const cell=r.insertCell();
      const key=m.habitatMaterial || window.collectorAnimalKey(m.name,m.id);
      if(Array.isArray(m.species)){
        for(const id of m.species){
          const animal=window.RDR2AnimalCatalog.find(a=>a.id===id);
          cell.append(button(L(animal.zh,animal.en),()=>navigate("/map.html?species="+encodeURIComponent(id)),"co-link"));
        }
      }
      else if(m.species || key){
        const target=m.species?"species="+encodeURIComponent(m.species):"animal="+encodeURIComponent(key);
        cell.append(button(L("查看栖息地","Show habitats"),()=>navigate("/map.html?"+target),"co-link"));
      }
      else cell.textContent="—";
      if(uses){
        const items=uses.filter(i=>Object.hasOwn(i.recipe,m.id)),details=el("details",null,"co-recipe-uses");
        details.dataset.material=merchant+":"+m.id;
        details.append(el("summary",L("查看配方","View recipes")+" ("+items.length+")"));
        const recipes=el("ul");
        for(const item of items){
          const done=Boolean(state.effective.checks[item.id] ?? item.owned);
          const line=el("li",scopeTitle(item)+" × "+item.recipe[m.id]+(done?L("（已制作）"," (crafted)"):""));
          line.dataset.recipe=item.id;recipes.append(line);
        }
        details.append(recipes);r.insertCell().append(details);
      }
    }
    wrap.append(tab);return wrap;
  }
  function refreshLedger(){
    document.querySelector(".co-ledger-panel")?.dispatchEvent(new Event("ledger-update"));
    document.querySelector(".co-global-materials")?.refreshSearch?.();
  }
  window.collectorMountTrapper = host => {
    if(host.hidden || host.hasChildNodes())return;
    const merchants=el("div",null,"co-actions co-merchants");
    merchants.setAttribute("role","group");merchants.setAttribute("aria-label",L("选择制作人","Choose crafter"));
    const choices=[["trapper",L("捕兽人缺料","Trapper materials")],["pearson",L("皮尔森缺料","Pearson materials")]];
    const content=el("div");host.append(merchants,content);
    function select(key){
      for(const b of merchants.children)b.setAttribute("aria-pressed",String(b.dataset.merchant===key));
      const panel=el("div",null,"co-ledger-panel");content.replaceChildren(panel);
      host.materialsReady=craftingLedger(panel,key).catch(showError);
    }
    for(const [key,label] of choices){
      const b=button(label,()=>select(key));b.dataset.merchant=key;merchants.append(b);
    }
    const saved=history.state?.ledger;
    select(saved && saved.save===state.path ? saved.merchant : "trapper");
  };
  async function craftingLedger(host,merchant){
    const pearson=merchant==="pearson",t=state.snapshot?.[merchant];
    if(!t && state.path && pearson){
      host.append(button(L("更新存档以读取皮尔森材料","Update save to load Pearson’s materials"),()=>sync("update",{})));
      return;
    }
    if(!t){host.append(button(L("先选择存档","Select a save first"),selectSave));return;}
    if(t.error){host.append(el("p",t.error,"co-error"));return;}
    const filters=el("div",null,"co-actions"),group=el("select"),item=el("select");
    group.setAttribute("aria-label",pearson?L("升级分类","Upgrade group"):L("选择套装","Garment set"));
    item.setAttribute("aria-label",pearson?L("选择升级","Upgrade"):L("选择单件","Garment"));
    function opt(select,id,name){const op=el("option",name);op.value=id;select.append(op);}
    opt(group,"all",pearson?L("全部皮尔森升级","All Pearson upgrades"):L("全部捕兽人服装","All Trapper garments"));
    for(const g of t.groups)opt(group,g.id,scopeTitle(g));
    const onlyMissing=el("input");onlyMissing.type="checkbox";onlyMissing.checked=true;
    const flag=el("label");flag.append(onlyMissing,document.createTextNode(L("只看缺料","Missing only")));
    const search=el("input",null,"co-material-search");
    search.type="search";
    search.placeholder=L("搜索材料或动物","Search materials or animals");
    search.setAttribute("aria-label",search.placeholder);
    const animalIndex=materialIndex(t);
    filters.append(group,item,flag,search);host.append(filters);
    const result=el("div");host.append(result);
    let ticket=0, rows=null;
    async function loadScope(){
      const id=++ticket;
      rows=null;
      result.replaceChildren();
      const params=new URLSearchParams({merchant,scope:item.value||group.value});
      await pending;
      if(id!==ticket)return;
      const data=await api("materials?"+params);if(id!==ticket||!host.isConnected)return;
      rows=data.materials;
      draw();
    }
    function draw(){
      if(!rows)return;
      const scope=item.value||group.value;
      result.replaceChildren();
      const clothes=t.items.filter(x=>scope==="all"||scope===x.group||scope===x.id);
      const complete=clothes.filter(x=>state.effective.checks[x.id]).length;
      const header=el("div",null,"co-rule");header.append(el("h3",L("材料缺口","Materials needed")),el("span",(pearson?L("升级已完成 ","Upgrades complete "):L("服装已完成 ","Garments complete "))+complete+" / "+clothes.length));
      result.append(header);
      if(pearson && item.value){
        const done=el("input"),label=el("label");done.type="checkbox";done.dataset.id=item.value;
        done.checked=!!state.effective.checks[item.value];label.append(done,document.createTextNode(L(" 这项升级已完成"," Upgrade completed")));
        result.append(label);
      }
      const eligible=rows.filter(m=>!onlyMissing.checked||m.missing==null||m.missing>0);
      const materials=eligible.filter(m=>window.collectorAnimalSearch.matches(animalIndex.get(m.id),search.value));
      if(complete===clothes.length && onlyMissing.checked) result.append(el("p",pearson?L("这个范围的升级都已完成。","All upgrades in this selection are complete."):L("这个范围的服装都已制作。","All garments in this selection are complete.")));
      else if(!eligible.length && onlyMissing.checked) result.append(el("p",L("现有材料已足够。","No more materials are needed.")));
      else if(!materials.length && search.value.trim()) result.append(el("p",L("当前筛选条件下没有匹配的材料。","No materials match the current filters.")));
      else if(materials.length) {
        result.append(materialTable(merchant,materials));
        result.append(el("p",pearson?L("营地余量是交给皮尔森后仍可用于制作的材料。","Camp stock shows donations still available to Pearson."):L("库存由同一范围内的服装共用。传说动物只需猎一次。","Garments in this selection share the Trapper’s stock. Each legendary animal needs one hunt."),"co-muted"));
      }
    }
    function fillItems(){item.replaceChildren();opt(item,"",pearson?L("此范围全部升级","All upgrades in selection"):L("此范围全部服装","All garments in selection"));for(const x of t.items.filter(x=>group.value==="all"||x.group===group.value))opt(item,x.id,scopeTitle(x));}
    group.onchange=()=>{fillItems();loadScope().catch(showError);};item.onchange=()=>loadScope().catch(showError);
    onlyMissing.onchange=draw;
    search.oninput=draw;
    host.addEventListener("ledger-update",()=>loadScope().catch(showError));
    const saved=history.state?.ledgerViews?.[merchant] || history.state?.ledger;
    const restore=saved && saved.save===state.path && saved.merchant===merchant;
    if(restore){group.value=saved.group;onlyMissing.checked=saved.onlyMissing;search.value=saved.search;}
    fillItems();
    if(restore)item.value=saved.item;
    function remember(){
      if(!host.isConnected)return;
      const ledger={save:state.path,merchant,group:group.value,item:item.value,onlyMissing:onlyMissing.checked,search:search.value};
      history.replaceState({...history.state,ledger,ledgerViews:{...history.state?.ledgerViews,[merchant]:ledger}},"");
    }
    host.addEventListener("click",remember,true);
    host.addEventListener("input",remember);
    host.addEventListener("change",remember);
    remember();
    await loadScope();
  }
  async function photos(){
    const host=sheet(L("照片","Photos"),true);
    if(!state.path){host.append(button(L("先选择存档","Select a save first"),selectSave));return;}
    const save=state.path;
    const query="?"+new URLSearchParams({save});
    host.append(el("p",L("正在读取相机照片…","Reading camera photos…"),"co-muted"));
    const data=await api("photos"+query);
    if(!host.isConnected || !veil.open)return;
    const grid=el("div",null,"co-photo-grid");
    const heading=el("p",L("当前玩家档案 · 相机照片 ","Current profile · Camera photos ")+data.photos.length,"co-muted");
    const errors=el("div");
    for(const error of data.errors)errors.append(el("p",error.id+" · "+error.reason,"co-error"));
    function showGrid(){host.replaceChildren(heading,grid,errors);}
    for(const photo of data.photos){
      const url="/api/photos/"+encodeURIComponent(photo.id)+query;
      const label=photo.title||photo.id;
      const taken=photo.taken==null?"":new Date(photo.taken*1000).toLocaleString(L("zh-CN","en-US"));
      const card=button("",()=>{
        const top=host.scrollTop;
        const back=button(L("← 返回照片","← Back to photos"),()=>{
          showGrid();card.focus({preventScroll:true});host.scrollTop=top;
        });
        const full=el("img",null,"co-photo-original");full.src=url;full.alt=label;
        full.onerror=()=>full.replaceWith(el("p",L("照片无法打开","Unable to open photo"),"co-error"));
        const status=el("span");status.setAttribute("role","status");
        const copy=button(L("复制照片","Copy photo"),async()=>{
          await window.rdr2Desktop.copyPhoto(photo.id,save);
          status.textContent=L("已复制到剪贴板","Copied to clipboard");
        });
        host.replaceChildren(back,copy,status,el("h3",label),el("small",taken),full);
        host.scrollTop=0;back.focus();
      },"co-photo-card");
      const thumbnail=el("img");thumbnail.alt="";thumbnail.loading="lazy";thumbnail.decoding="async";thumbnail.src=url;
      thumbnail.onerror=()=>thumbnail.replaceWith(el("span",L("照片无法打开","Unable to open photo"),"co-error"));
      card.append(thumbnail,el("strong",label));if(taken)card.append(el("small",taken));grid.append(card);
    }
    if(!data.photos.length)grid.append(el("p",L("这个档案里没有相机照片。","There are no camera photos in this profile.")));
    showGrid();
  }
  function achievements(){
    const h=sheet(L("成就手册","Achievements"),true);
    const steam=state.snapshot?.steam;
    if(!steam){h.append(button(L("先选择存档","Select a save first"),selectSave));return;}
    h.append(el("p",steam.available?L("Steam 已解锁 ","Unlocked on Steam ")+(steam.unlocked??0)+" / "+(steam.total||steam.achievements?.length):L("Steam 解锁记录不可用。","Steam unlock records unavailable.")+" "+(steam.error||""),"co-muted"));
    if(steam.available && steam.updated)h.append(el("p",L("Steam 本机记录时间 · ","Steam record time · ")+new Date(steam.updated).toLocaleString(),"co-muted"));
    const sel=el("select");sel.setAttribute("aria-label",L("成就分类","Achievement category"));
    for(const [id,name] of [["all",L("全部成就","All achievements")],["sp",L("故事模式","Story mode")],["online",L("线上模式","Online")]]){let o=el("option",name);o.value=id;sel.append(o);}
    const rows=el("div",null,"co-list");
    const draw=()=>{rows.replaceChildren();
      for(const x of (steam.achievements||[]).filter(a=>sel.value==="all"||a.online===(sel.value==="online"))){
        const row=el("div",null,"co-ach"),la=el("label"),cb=el("input");cb.type="checkbox";cb.checked=!!state.effective.achievements[x.id];
        cb.setAttribute("aria-label",L("跟踪勾选 ","Track ")+x.name);cb.onchange=()=>window.collectorSet([{section:"achievements",id:x.id,value:cb.checked}]);
        la.append(cb,el("strong",x.name||x.id));row.append(la,el("span",x.unlocked===null||x.unlocked===undefined?L("Steam 未知","Steam unknown"):x.unlocked?L("Steam 已解锁","Steam unlocked"):L("Steam 未解锁","Steam locked")));
        if(x.description)row.append(el("small",x.description));
        // 旧快照中这些说明曾与数字保存在同一个字段里。
        const summary=(x.storyProgress||"").replace(/，(?:成就所需的物种范围尚未确认|单条最高重量尚未确认|未见历史极值达成记录|尚未确认发现结局|尚未确认松鼠标本的最终位置|未确认所有州持续悬赏的天数)$/,"");
        if(summary && summary!=="本档任务历史还没有记录这一剧情节点")row.append(el("small",L("当前故事存档 · ","Current story save · ")+summary));
        if(x.unlockTime)row.append(el("small",L("Steam 解锁时间 · ","Steam unlock time · ")+x.unlockTime));
        rows.append(row);
      }
    };sel.onchange=draw;h.append(sel,rows);draw();
  }
  function strangerMissions(snapshot){
    const box=el("details",null,"co-stranger-missions");
    box.append(el("summary",L("本档陌生人任务","Stranger missions in this save")));
    // 本页只列存档证实的经历。地图使用的手动勾选不参与分组。
    const saved={snapshot,effective:{checks:snapshot.progress?.checks || {}}};
    const byMission=new Map();
    for(const marker of window.RDR2VerifiedMapMarkers.markers){
      if(marker.category!=="stranger-missions" || !marker.missionId)continue;
      if(!byMission.has(marker.missionId))byMission.set(marker.missionId,[]);
      byMission.get(marker.missionId).push(marker);
    }
    const finished=[], ongoing=[];
    for(const [id,sites] of byMission){
      const steps=sites.map(site=>window.RDR2SideMissions.progressFor(site,saved));
      const first=steps[0], row=el("li",null,"co-stranger-row");
      if(first.whole!==true && !first.inProgress)continue;
      row.dataset.mission=id;
      row.append(el("strong",L(sites[0].zh,sites[0].en)));
      if(first.whole===true){finished.push(row);continue;}
      ongoing.push(row);
      const stages=snapshot.progress?.details?.summary?.[id];
      if(stages?.unit==="stages" && Number.isInteger(stages.current)){
        row.append(el("p",L("已完成阶段 ","Stages completed ")+stages.current+" / "+stages.target,"co-stranger-counts"));
      }
      if(id==="d5" && !first.count && snapshot.progress?.checks?.["d5-p1"]===true){
        row.append(el("p",L("已取得杰克霍尔帮第一张藏宝图","First Jack Hall Gang treasure map acquired"),"co-stranger-counts"));
      }
      const collection=first.collection;
      if(collection){
        const labels={
          bones:[L("已发现骨骼","Bones found"),L("已寄坐标","Locations mailed")],
          rocks:[L("已发现石雕","Carvings found"),L("已寄坐标","Locations mailed")],
          fish:[L("已捕获传说鱼","Legendary fish caught"),L("已寄传说鱼","Fish mailed")],
          orders:[L("已领取狩猎请求","Hunting requests received"),L("已寄狩猎请求","Requests mailed")],
          cards:[L("已发现香烟卡","Cards found"),L("已寄卡组","Sets mailed")]
        }[collection.unit];
        const counts=[];
        if(Number.isInteger(collection.found))counts.push(labels[0]+" "+collection.found+" / "+collection.total);
        if(Number.isInteger(collection.delivered))counts.push(labels[1]+" "+collection.delivered+" / "+collection.deliveryTarget);
        if(counts.length)row.append(el("p",counts.join(" · "),"co-stranger-counts"));
      }
      const records=el("ul",null,"co-stranger-stages");
      for(const [i,step] of steps.entries()){
        if(!step.count)continue;
        const site=sites[i], location=L(site.detailZh,site.detailEn);
        const label=step.total>1 ? L("此处已完成 ","Stages completed here ")+step.count+" / "+step.total : L("已完成","Completed");
        const item=el("li",label+" · "+location);item.dataset.site=site.id;records.append(item);
      }
      if(records.childElementCount)row.append(records);
    }
    for(const [key,name,rows] of [["completed",L("已完成","Completed"),finished],["ongoing",L("进行中","In progress"),ongoing]]){
      const section=el("section");section.dataset.missionGroup=key;
      section.append(el("h3",name+" ("+rows.length+")"));
      if(rows.length){const list=el("ul",null,"co-stranger-list");list.append(...rows);section.append(list);}
      else section.append(el("p",L("本档暂无相应记录。","No records in this save."),"co-muted"));
      box.append(section);
    }
    return box;
  }
  async function progress(){
    const h=sheet(L("存档识别明细","Save recognition"),true);
    const s=state.snapshot;
    if(!s){h.append(button(L("先选择存档","Select a save first"),selectSave));return;}
    const p=s.progress||{},cov=p.coverage||{},rows=p.details?.rows||[];
    const stats=el("dl",null,"co-stats");
    function line(label,val){stats.append(el("dt",label),el("dd",String(val)));}
    line(L("当前存档","Current save"),state.path);
    if(p.percent!=null)line(L("游戏总完成度","In-game completion"),Number(p.percent).toFixed(2)+"%");
    if(state.updated)line(L("最近更新","Last update"),state.updated);
    if(cov.checklistTotal!=null)line(L("主页项目已识别","Home entries recognized"),cov.checklistKnown+" / "+cov.checklistTotal);
    if(cov.compendiumTotal!=null)line(L("图鉴已识别","Compendium coverage"),cov.compendiumKnown+" / "+cov.compendiumTotal);
    h.append(stats,strangerMissions(s));
    if(rows.length){
      if(!progress.context){
        const response=await fetch("assets/progress-context.json");
        if(!response.ok)throw Error(L("无法加载任务说明","Could not load mission descriptions"));
        progress.context=await response.json();
      }
      const language=localStorage.getItem(langKey)==="en"?1:0;
      const entries=rows.map(row=>{
        const info=progress.context[row.id], text=pair=>pair?.[language] || pair?.[0] || "";
        const trail=info?.trail?.map(text) || [row.group||row.category].filter(Boolean);
        const title=text(info?.name)||row.title||row.id, goal=text(info?.goal);
        const alsoIn=text(info?.alsoIn);
        const terms=[row.id,row.title,row.evidence,info?.name,info?.trail,info?.goal,info?.alsoIn].flat(2).filter(Boolean).join(" ").toLowerCase();
        return {row,trail,title,goal,alsoIn,terms};
      });
      const tools=el("div",null,"co-actions"),search=el("input");
      search.type="search";search.placeholder=L("搜索任务、类别、目标或编号","Search tasks, categories, objectives or IDs");search.setAttribute("aria-label",search.placeholder);
      tools.append(search);h.append(tools);
      const columns=el("div",null,"co-progress-columns"),manual=el("details",null,"co-manual-list");
      h.append(columns,manual);
      function draw(){
        const words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const found=entries.filter(entry=>words.every(word=>entry.terms.includes(word)));
        columns.replaceChildren();
        for(const completed of [false,true]){
          const section=el("section"),items=found.filter(entry=>entry.row.checked===completed);
          section.append(el("h3",(completed?L("已完成","Complete"):L("未完成","Incomplete"))+" ("+items.length+")"));
          for(const {row:r,trail,title,goal,alsoIn} of items){
            const box=el("div",null,"co-progress-item"),label=el("strong",trail.length ? trail.at(-1)+" · "+title : title);
            box.dataset.id=r.id;label.title=r.id;box.append(label);
            const hasTarget=Number.isFinite(r.target) && r.target>0;
            if(!completed || hasTarget){
              const current=hasTarget?r.current:Number(completed),target=hasTarget?r.target:1;
              const known=Number.isFinite(current);
              const unit=r.unit==="stages"?L("阶段 ","Stages "):"";
              box.append(el("span",known ? unit+current+" / "+target : L("次数未记录 / 目标 ","Count unavailable / target ")+target));
              if(!completed){
                const meter=el("progress");meter.max=target;if(known)meter.value=current;
                meter.setAttribute("aria-label",label.textContent);box.append(meter);
              }
            }
            if(trail.length>1)box.append(el("small",trail.slice(0,-1).join(" › ")));
            if(alsoIn)box.append(el("small",alsoIn));
            if(goal)box.append(el("small",goal));
            if(r.delivered!=null)box.append(el("small",L("已交付 ","Delivered ")+r.delivered));
            section.append(box);
          }
          if(!items.length)section.append(el("p",L("没有符合条件的项目","No matching items"),"co-muted"));
          columns.append(section);
        }
        const other=found.filter(entry=>entry.row.checked==null);
        manual.hidden=!other.length;
        manual.replaceChildren(el("summary",L("手动记录项目","Manually tracked items")+" ("+other.length+")"));
        for(const {trail,title,goal} of other)manual.append(el("div",[...trail,title,goal].filter(Boolean).join(" › ")));
      }
      search.oninput=draw;draw();
    }
  }
  window.collectorStatus=function(section,id){
    if(!state?.path)return "";
    const manual=state.manual?.[section]||{};
    if(Object.hasOwn(manual,id))return L("手动记录","Manual");
    if(Object.hasOwn(state.effective[section]||{},id))return L("来自存档","From save");
    return "";
  };
  function toolbar(){
    if(embedded)return;
    bar=el("nav",null,"co-bar");bar.setAttribute("aria-label",L("存档工具","Save tools"));
    const file=el("div",null,"co-file");file.append(el("span",L("当前存档","Current save")),el("strong",fileDisplay()));file.title=state.path||"";
    const percent=state.snapshot?.progress?.percent;
    if(percent!=null)file.append(el("span",L("游戏总完成度 ","In-game completion ")+Number(percent).toFixed(2)+"%"));
    const actions=el("div",null,"co-nav");
    actions.append(button(state.path?L("更换存档","Change save"):L("选择存档","Choose save"),selectSave),
      button(L("更新","Update"),()=>state.path?sync("update",{}):selectSave(),"co-accent"),
      button(L("识别明细","Recognition"),progress));
    if(state.conflicts?.length)actions.append(button(L("核对差异","Review changes"),conflicts));
    bar.append(file,actions);document.body.prepend(bar);
    if(document.getElementById("map-root"))new ResizeObserver(()=>document.documentElement.style.setProperty("--co-bar-height",bar.offsetHeight+10+"px")).observe(bar);
  }
  async function boot(){
    try{
      state=window.collectorState=await api("state");
      if(window.RDR2Fence)await window.RDR2Fence.load();
      if(!state.effective || !state.notes)throw Error(L("本机服务返回了不完整的存档状态。","The local service returned incomplete save data."));
      const sequence=[...document.querySelectorAll("script[data-src]")].map(x=>x.dataset.src);
      for(const src of sequence){await new Promise((resolve,reject)=>{const js=el("script");js.onload=resolve;js.onerror=()=>reject(Error(L("无法加载本机文件 ","Cannot load local file ")+src));js.src=src;document.body.append(js);});}
      toolbar();
      if(!embedded && state.conflicts?.length)conflicts();
      else if(!embedded && !state.path)await selectSave();
    }catch(err){showError(err);}
  }
  document.addEventListener("click",e=>{
    if(e.target.closest("#co-achievements-card")){achievements();return;}
    if(e.target.closest("#co-photos-card")){photos().catch(showError);return;}
    if(!embedded && state && (!state.path || state.conflicts?.length) &&
        e.target.closest(".row-check,.entry-main,.entry-check,.coat-check,.row-detail-item,.map-list-check,.row-memo,.entry-memo,input[type=checkbox][data-id]")){
      e.preventDefault();e.stopImmediatePropagation();
      if(state.conflicts?.length)conflicts();else selectSave().catch(showError);
      return;
    }
    const a=e.target.closest("a[href]");
    if(a && !a.target && a.origin===location.origin && !e.ctrlKey && !e.metaKey && a.pathname!==location.pathname){
      e.preventDefault();navigate(a.href);
    }
  },true);
  window.collectorAnimalKey=(name,id)=>window.collectorMaterialNames?.[name] || (Object.values(window.collectorMaterialNames||{}).includes(id)?id:null);
  window.collectorReady=boot();
})();
