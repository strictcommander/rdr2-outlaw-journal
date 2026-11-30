const assert=require("node:assert/strict");

// 使用桌面窗口当前选择的存档，核对搜索结果的范围、库存和原筛选的恢复。
module.exports=async function checkMaterialSearch(evaluate,call){
  const checks=await evaluate("("+async function(){
    const q=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
    const board=q('[data-cat="TRAPPER"]'), local=board.querySelector(".co-ledger"), input=q("#search");
    async function wait(fn){for(let n=0;n<100;n++){if(fn())return;await new Promise(r=>setTimeout(r,40));}throw Error("缺料面板未完成刷新 "+input.value);}
    function value(field,v,type){field.value=v;field.dispatchEvent(new Event(type,{bubbles:true}));}
    async function search(term){
      value(input,term,"input");
      if(term && board.style.display!=="none")await wait(()=>q(".co-global-materials section"));
    }
    const groups=()=>all(".co-global-materials [data-crafter]").map(s=>s.dataset.crafter);
    const table=(merchant)=>all('.co-global-materials [data-crafter="'+merchant+'"] tbody tr').map(r=>
      [r.cells[0].textContent,Number(r.cells[1].textContent),Number(r.cells[2].textContent),Number(r.cells[3].firstChild.textContent)]);
    const checks={};
    const wasOpen=board.querySelector(".cat-head").ariaExpanded==="true";
    if(wasOpen)board.querySelector(".cat-head").click();
    await search("捕兽人缺皮");
    checks.collapsed=groups().join()==="trapper" && q(".co-global-materials").getBoundingClientRect().height>0 &&
      table("trapper").length>0 && table("trapper").every(r=>r[0].includes("皮") && r[3]>0);
    await search("");
    checks.collapsedRestore=board.querySelector(".cat-head").ariaExpanded==="false";
    board.querySelector(".cat-head").click();await wait(()=>local.querySelector("select"));
    local.querySelector('[data-merchant="pearson"]').click();
    await wait(()=>local.querySelector(".co-merchants [aria-pressed=true]").dataset.merchant==="pearson" && local.querySelector("select"));
    value(local.querySelectorAll("select")[0],"arthur","change");
    value(local.querySelectorAll("select")[1],"pearson-83786739","change");
    await wait(()=>local.querySelector("input[data-id='pearson-83786739']"));
    const flag=local.querySelector(".co-actions input[type=checkbox]");if(flag.checked)flag.click();
    value(local.querySelector(".co-material-search"),"短吻鳄","input");
    const original=()=>[local.querySelector(".co-merchants [aria-pressed=true]").dataset.merchant,
      ...Array.from(local.querySelectorAll("select"),s=>s.value),local.querySelector(".co-material-search").value,
      local.querySelector(".co-actions input[type=checkbox]").checked,local.querySelector("tbody").innerText];
    const before=original();
    const snapshot=window.collectorState.snapshot;
    async function expected(merchant,scope){
      const result=await (await fetch("/api/materials?"+new URLSearchParams({merchant,scope}))).json();
      return result.materials.map(m=>[m.name,m.required,m.stock,m.missing]);
    }
    await search("完美的鹿皮");
    checks.both=groups().join()==="trapper,pearson" && local.hidden;
    const both=await Promise.all(["trapper","pearson"].map(async m=>{
      const wanted=(await expected(m,"all")).filter(x=>x[0]==="完美的鹿皮");return wanted.length>0 && JSON.stringify(table(m))===JSON.stringify(wanted);
    }));checks.stock=both.every(Boolean);
    await search("佩卡里");const peccary=JSON.stringify(table("trapper"));
    await search("Javelina");checks.alias=table("trapper").length===1 && JSON.stringify(table("trapper"))===peccary;
    await search("红尾鹰");checks.species=table("trapper").length===1 && table("trapper")[0][0].includes("鹰") && table("trapper")[0][0].includes("羽毛");
    await search("兔皮");
    const rabbit=q('.co-global-materials [data-crafter="trapper"] tbody tr');
    const material=Object.keys(snapshot.trapper.materials).find(id=>snapshot.trapper.materials[id].name==="完美的兔皮");
    const uses=snapshot.trapper.items.filter(i=>Object.hasOwn(i.recipe,material));
    rabbit.querySelector("summary").click();
    checks.rabbit=table("trapper").length===1 && rabbit.querySelector("details").open && uses.length>1 &&
      uses.every(item=>rabbit.querySelector('[data-recipe="'+item.id+'"]').textContent.includes(item.name+" × "+item.recipe[material]));
    await search("缺皮");
    checks.pelts=groups().length>0 && groups().every(m=>table(m).every(r=>r[0].includes("皮") && r[3]>0));
    await search("野猪皮骑行手套");
    checks.recipe=groups().join()==="trapper" && JSON.stringify(table("trapper"))===JSON.stringify(await expected("trapper","trc1_4"));
    await search("The Bear Hunter");
    checks.set=groups().join()==="trapper" && JSON.stringify(table("trapper"))===JSON.stringify(await expected("trapper","trc1"));
    await search("药水背包");
    checks.journalName=groups().join()==="pearson" && JSON.stringify(table("pearson"))===JSON.stringify(await expected("pearson","st1"));
    await search("捕兽人手套");
    const materials=snapshot.trapper.materials,matching=snapshot.trapper.items.filter(i=>i.name.includes("手套"));
    const sum=new Map();
    for(const item of matching)for(const [id,n] of Object.entries(item.recipe))
      sum.set(id,(sum.get(id)||0)+(window.collectorState.effective.checks[item.id]?0:n));
    checks.shared=matching.length>1 && table("trapper").length===sum.size && [...sum].every(([id,n])=>
      table("trapper").some(([name,required,stock,missing])=>name===materials[id].name && required===n && stock===materials[id].stock && missing===Math.max(0,n-stock)));
    const testRecipe=snapshot.trapper.items.find(i=>!window.collectorState.effective.checks[i.id]);
    await search(testRecipe.name);
    q('[data-status-filter="complete"]').click();
    checks.status=board.style.display==="none" || !all('.co-global-materials [data-recipe]').some(row=>row.dataset.recipe===testRecipe.id);
    q('[data-status-filter="complete"]').click();
    q('[data-filter="ch3"]').click();await search(testRecipe.name);
    checks.chapter=q('[data-filter="ch3"]').getAttribute("aria-selected")==="true" && groups().includes("trapper");
    q('[data-filter="all"]').click();
    value(input,"红尾鹰","input");value(input,"药水背包","input");await search("不存在的条目-ZZ");
    checks.stale=board.style.display==="none" && !q(".co-global-materials section");
    await search("");checks.restored=!local.hidden && !q(".co-global-materials") && JSON.stringify(original())===JSON.stringify(before);
    local.querySelector('[data-merchant="trapper"]').click();
    await wait(()=>local.querySelector(".co-merchants [aria-pressed=true]").dataset.merchant==="trapper");
    local.querySelector('[data-merchant="pearson"]').click();
    await wait(()=>local.querySelector(".co-merchants [aria-pressed=true]").dataset.merchant==="pearson" && local.querySelector("tbody"));
    checks.switch=JSON.stringify(original())===JSON.stringify(before);
    return checks;
  }.toString()+")()");
  for(const [key,passed] of Object.entries(checks))assert.equal(passed,true,key);
  async function wait(expression){
    for(let n=0;n<90;n++){
      try{if(await evaluate(expression))return;}catch{}
      await new Promise(r=>setTimeout(r,80));
    }
    throw Error("搜索页面返回失败 "+expression+" "+await evaluate("JSON.stringify({page:location.pathname,term:document.querySelector('#search')?.value,scroll:scrollY,saved:history.state?.board?.scroll,height:document.documentElement.scrollHeight,open:document.querySelectorAll('.co-recipe-uses[open]').length,responses:window.qaMaterialRead?.responses})"));
  }
  const home=await evaluate("location.pathname");
  await evaluate("(()=>{const s=document.querySelector('#search');s.value='兔皮';s.dispatchEvent(new Event('input',{bubbles:true}));})()");
  const link=".co-global-materials [data-crafter=trapper] .co-link";
  await wait('!!document.querySelector('+JSON.stringify(link)+')');
  await evaluate("document.querySelector('.co-global-materials [data-crafter=trapper] details summary').click()");
  await evaluate("document.querySelector("+JSON.stringify(link)+").scrollIntoView({block:'center',behavior:'instant'})");
  const position=await evaluate("window.scrollY");
  const linkTop=await evaluate("document.querySelector("+JSON.stringify(link)+").getBoundingClientRect().top");
  assert.ok(position>0,"测试窗口应能滚到材料位置");
  await evaluate("document.querySelector("+JSON.stringify(link)+").click();true");
  await wait('location.pathname==="/map.html" && !!document.querySelector("#map-list .map-step-back")');
  // 保留真实库存响应，等焦点事件触发过才让页面绘表，使旧版的时序问题稳定出现。
  await call('Page.enable',{});
  const gate=await call('Page.addScriptToEvaluateOnNewDocument',{source:'('+function(){
    const fetchLocal=window.fetch.bind(window);
    let resume;
    const held=new Promise(resolve=>{resume=resolve;});
    const gate=window.qaMaterialRead={responses:0,resume};
    window.fetch=async function(...args){
      const response=await fetchLocal(...args);
      if(new URL(response.url).pathname==='/api/materials'){gate.responses++;await held;}
      return response;
    };
  }.toString()+')()'});
  try{
    await evaluate('document.querySelector("#map-list .map-step-back").click();true');
    await wait('location.pathname==='+JSON.stringify(home)+' && !!document.querySelector("#search")');
    if(!await evaluate("!!window.qaMaterialRead")){
      // 从浏览器的整页缓存返回时原 DOM 仍在，另测必须从历史重建页面的情形。
      await wait("!!document.querySelector('.co-recipe-uses[open]') && Math.abs(scrollY-"+position+")<2");
      await evaluate("location.reload();true");
    }
    await wait("window.qaMaterialRead?.responses===2");
    await evaluate("window.dispatchEvent(new Event('focus'));window.qaMaterialRead.resume();true");
  }finally{
    await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:gate.identifier});
  }
  await wait('location.pathname==='+JSON.stringify(home)+' && !!document.querySelector('+JSON.stringify(link)+')');
  assert.equal(await evaluate("document.querySelector('#search').value"),"兔皮");
  await evaluate("window.dispatchEvent(new Event('focus'));true");
  await wait("!!document.querySelector('.co-global-materials [data-crafter=trapper] details[open]')");
  await wait("Math.abs(window.scrollY-"+position+")<2");
  const restoredTop=await evaluate("document.querySelector("+JSON.stringify(link)+").getBoundingClientRect().top");
  assert.ok(Math.abs(restoredTop-linkTop)<2,"原材料行顶部 "+linkTop+"，返回后 "+restoredTop);
  assert.equal(await evaluate("window.qaMaterialRead.responses"),2,"一次返回只应读取两店各一次");
  await evaluate("(()=>{const s=document.querySelector('#search');s.value='';s.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await wait("!!document.querySelector('.co-ledger tbody tr')");
  assert.equal(await evaluate("document.querySelector('.co-material-search').value"),"短吻鳄");
  return Object.keys(checks).length+3;
};
