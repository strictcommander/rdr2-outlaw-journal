// 离线安装后的窗口验收。只使用单独指定的测试进度目录。
const {spawn} = require('node:child_process');
const {mkdirSync, writeFileSync, openSync, closeSync} = require('node:fs');
const {join} = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');

async function freePort() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function browserCommand(endpoint, method) {
  const ws = new WebSocket(endpoint);
  try {
    await new Promise((resolve,reject)=>{ws.onopen=resolve; ws.onerror=reject;});
    const response = new Promise((resolve,reject)=>{
      ws.onmessage = event => {
        const data=JSON.parse(event.data);
        if(data.id===1) data.error ? reject(new Error(data.error.message)) : resolve(data.result);
      };
      ws.onerror=reject;
    });
    ws.send(JSON.stringify({id:1,method}));
    return await response;
  } finally { ws.close(); }
}
async function until(fn, label) {
  let last;
  for (let i = 0; i < 100; i++) {
    try { last = await fn(); if (last) return last; } catch (error) { last = error.message; }
    await pause(250);
  }
  throw new Error(label + ' ' + String(last));
}

// 只在调用方为本次验收创建的独立状态目录内操作。
async function checkHomeMissions(evaluate, mapIds) {
  async function openHome() {
    await evaluate("location.assign('/index.html')");
    await until(()=>evaluate("window.collectorState?.path && document.querySelector('[data-group=\"A:strangers\"]')"),'没有显示陌生人任务');
  }
  await openHome();
  const rows=await evaluate(`(() => {
    const group=document.querySelector('[data-group="A:strangers"]');
    return Array.from(group.querySelectorAll('.row'), row=>{
      const input=row.querySelector('input[type=checkbox]'), id=input.dataset.id;
      const links=Array.from(row.querySelectorAll('.map-location-link'),link=>new URL(link.href).searchParams.get('place'));
      return {id,uniqueDomId:document.querySelectorAll('#'+CSS.escape(input.id)).length===1,
        label:row.querySelector('.row-title-label').control===input,
        memo:row.querySelector('.row-memo').dataset.memoId===id,
        linked:links.join()===window.RDR2SideMissions.locationsFor(id,[]).map(site=>site.id).join(),
        aligned:input.checked===Boolean(window.collectorState.effective.checks[id])};
    });
  })()`);
  assert.deepEqual(rows.map(row=>row.id).sort(),mapIds.slice().sort());
  assert.ok(rows.every(r=>r.uniqueDomId && r.label && r.memo && r.linked && r.aligned));
  const original=await evaluate(`(() => {
    const checkbox=document.querySelector('[data-cat=D] input[data-id=d5]');
    const memo=document.querySelector('[data-cat=D] [data-memo-id=d5]');
    const bounds=document.querySelector('.topbar .overall-sub').textContent.match(/[0-9]+/g).map(Number);
    return {checked:checkbox.checked,note:memo.value,done:bounds[0],total:bounds[1]};
  })()`);
  const note='隔离验收 · 共享备注', reverse=!original.checked;
  await evaluate(`(() => {
    const box=document.querySelector('[data-group="A:strangers"] input[data-id=d5]');
    const row=box.closest('.row');
    for(const head of [row.closest('[data-cat]').querySelector('.cat-head'),row.closest('[data-group]').querySelector('.group-head')])
      if(head.getAttribute('aria-expanded')==='false')head.click();
    row.querySelector('.row-title-label').click();
    const memo=row.querySelector('.row-memo');
    memo.value=${JSON.stringify(note)};
    memo.dispatchEvent(new Event('input',{bubbles:true})); memo.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  const home=await evaluate(`(() => {
    const boxes=Array.from(document.querySelectorAll('input[data-id=d5]'),e=>e.checked);
    const notes=Array.from(document.querySelectorAll('[data-memo-id=d5]'),e=>e.value);
    return {boxes,notes,ring:document.querySelector('.topbar .overall-sub').textContent};
  })()`);
  assert.deepEqual(home.boxes,[reverse,reverse]);
  assert.deepEqual(home.notes,[note,note]);
  const [done,total]=home.ring.match(/\d+/g).map(Number);
  assert.deepEqual([done,total],[original.done+(reverse?1:-1),original.total]);
  await until(()=>evaluate(`(async()=>{const s=await(await fetch('/api/state')).json();return s.manual.checks.d5===${reverse} && s.notes.checks.d5===${JSON.stringify(note)};})()`),'首页备注或进度没有存入共用编号');
  await evaluate("document.querySelector('[data-group=\"A:strangers\"] input[data-id=d5]').closest('.row').querySelector('.map-location-link').click()");
  await until(()=>evaluate(`document.querySelector('[data-mission-check=d5]')?.checked===${reverse} && new URLSearchParams(location.search).get('place')==='mission-d5-1'`),'首页入口未跳到同一进度的地图地点');
  const mapOption=await evaluate("(()=>{const o=document.querySelector('#map-subcategory option[value=d5]');return [o.parentElement.label.split(' (')[0],o.textContent];})()");
  assert.equal(mapOption[0],reverse?'已完成':'其余任务');
  assert.ok(mapOption[1].endsWith(reverse?'（手动勾选）':'（手动取消）'));
  await openHome();
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('[data-memo-id=d5]'),e=>e.value)"),[note,note]);
  const records=await evaluate("window.collectorState.snapshot.progress.details.rows.map(r=>r.id)");
  for(const id of ['tc15','tc17','d5','cigarette-quest'])assert.equal(records.filter(key=>key===id).length,1);
  // 在另一个入口写回原值，也应立即同步到陌生人一栏。
  await evaluate(`(() => {
    const box=document.querySelector('[data-cat=D] input[data-id=d5]');box.click();
    const memo=box.closest('.row').querySelector('.row-memo');memo.value=${JSON.stringify(original.note)};
    memo.dispatchEvent(new Event('input',{bubbles:true}));memo.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  await until(()=>evaluate(`(async()=>{const s=await(await fetch('/api/state')).json();return s.effective.checks.d5===${original.checked} && s.notes.checks.d5===${JSON.stringify(original.note)};})()`),'别处修改未写回同一条进度');
  return rows.length;
}

async function main() {
  const [, , exe, qa] = process.argv;
  mkdirSync(qa, {recursive:true});
  const port = await freePort();
  const log = openSync(join(qa, 'desktop.log'), 'a');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
    !/^(PATH|PYTHON.*|VIRTUAL_ENV|QT_.*|QTWEBENGINE.*|ELECTRON_.*)$/i.test(k)));
  Object.assign(env,{Path:join(process.env.SystemRoot, 'System32'),RDR2_QA_DEBUG_PORT:String(port)});
  // 验收窗口有时会被用户窗口完整遮挡，仍需正常绘制布局和截图。浏览器缓存也按本次验收隔离。
  const args = ['--state-dir', join(qa, 'state'), '--user-data-dir='+join(qa,'browser'),
    '--disable-backgrounding-occluded-windows','--disable-features=CalculateNativeWinOcclusion'];
  const app = spawn(exe, args, {windowsHide:true,stdio:['ignore',log,log], env});
  let socket;
  try {
    const page = await until(async () => {
      const pages = await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
      return pages.find(p=>p.type==='page' && p.url.startsWith('http://127.0.0.1:'));
    },'找不到应用窗口');
    socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok,bad)=>{socket.onopen=ok;socket.onerror=bad;});
    let id = 0;
    const waiters = new Map();
    socket.onmessage = event => {
      const m=JSON.parse(event.data), f=waiters.get(m.id);
      if (f) {waiters.delete(m.id);m.error?f.reject(new Error(m.error.message)):f.resolve(m.result);}
    };
    function call(method,params) { return new Promise((resolve,reject)=>{
      const ref=++id;waiters.set(ref,{resolve,reject});socket.send(JSON.stringify({id:ref,method,params}));
    }); }
    async function evaluate(expression) {
      const r = await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    }
    await until(()=>evaluate("document.querySelectorAll('.co-saves button').length >= 2"),'跨存档验收需要两个实际存档');
    await evaluate("document.querySelector('.co-saves button').click()");
    const state = await until(async()=>{const s=await evaluate("(async()=>await (await fetch('/api/state')).json())()");return s.path && s;},'选择存档失败');
    assert.equal(state.snapshot.steam.total,51);
    assert.equal(state.snapshot.trapper.items.length,116);
    assert.ok(state.snapshot.progress.coverage.compendiumKnown>500);
    await until(()=>evaluate("window.collectorState?.path && !document.querySelector('dialog[open]') && document.querySelector('.co-bar button')"),'选档操作未完成');
    await require('./check_home_overview.cjs').checkHomeOverview(evaluate,call);
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.col-tc > *'),n=>n.querySelector('h2').textContent)"),['地图','总完成度','图鉴','全部成就','照片']);
    assert.equal(await evaluate("document.querySelector('.co-bar').textContent.includes('全部成就') || document.body.innerText.includes('Jam8ee')"),false);
    await evaluate("document.querySelector('#co-photos-card').click()");
    await until(()=>evaluate("document.querySelector('.co-photo-grid')"),'未打开游戏相册');
    const photoCount=await evaluate("document.querySelectorAll('.co-photo-card').length");
    if(photoCount){
      await evaluate("document.querySelector('.co-photo-card').click()");
      await until(()=>evaluate("document.querySelector('.co-photo-original')?.naturalWidth > 0"),'未能显示游戏相机原图');
      await evaluate("document.querySelector('.co-content button').click()");
      assert.equal(await evaluate("document.querySelectorAll('.co-photo-card').length"),photoCount);
    }
    await evaluate("document.querySelector('.co-close').click()");
    assert.equal(await evaluate("document.querySelector('[data-cat=TC] .cat-head').getAttribute('aria-expanded')"),'false');
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.col-main > .cat'),c=>c.dataset.cat)"),['A','CH','COL','HUNT','TRAPPER','BOUNTY','D']);
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('[data-cat=D] .group'),g=>[g.querySelector('h3').textContent.replace(' ✓',''),g.querySelectorAll('.group-body .row').length])"),[['藏宝图',7],['稀有枪械',6],['独特近战武器',14]]);
    assert.equal(await evaluate("document.querySelector('.co-nav').textContent.includes('捕兽人')"),false);
    assert.equal(await evaluate("document.querySelectorAll('.fence-recipe').length"),18);
    const cobalt=await evaluate("Array.from(document.querySelectorAll('#item-tk15 tbody tr')).find(r=>r.cells[0].textContent.includes('钴化')).cells[2].textContent");
    assert.equal(Number(cobalt),state.snapshot.progress.details.fence.stock.RF_WOOD_COBALT);
    assert.equal(await evaluate("document.querySelector('#cb-tk15').checked"),state.effective.checks.tk15);
    for (const [item,step] of Object.entries(state.snapshot.progress.details.mapEvidence.riches)) {
      assert.equal(await evaluate(`document.querySelector('#cb-'+${JSON.stringify(item)}).checked`),Boolean(step));
    }
    for (const item of Object.keys(state.snapshot.progress.details.mapEvidence.rareWeapons)) {
      assert.equal(await evaluate(`document.querySelector('input[data-id="'+${JSON.stringify(item)}+'"]').checked`),state.effective.checks[item]);
    }
    await evaluate("document.querySelector('[data-cat=TC] .cat-head').click();location.reload()");
    await until(()=>evaluate("document.querySelector('[data-cat=TC] .cat-head')?.getAttribute('aria-expanded')==='false'"),'重启后总完成度未收起');
    const rootScroll = await evaluate("scrollY");
    const strangerReport=require('./check_stranger_report.cjs');
    await strangerReport(evaluate);
    for (const label of ['全部成就|Achievements', '识别明细|Recognition']) {
      const found = await evaluate(`(()=>{const b=[...document.querySelectorAll('.co-bar button,#co-achievements-card')].find(b=>/${label}/.test(b.textContent));if(!b)return false;b.click();return true;})()`);
      assert.ok(found, label);
      await until(()=>evaluate("document.querySelector('dialog:modal .co-content')?.scrollHeight > innerHeight"),'手册内容没有出现');
      if(label.startsWith('识别')){
        assert.equal(await evaluate("document.querySelectorAll('.co-progress-columns>section').length"),2);
        assert.equal(await evaluate("document.querySelectorAll('.co-progress-columns>section:first-child .co-progress-item').length"),await evaluate("document.querySelectorAll('.co-progress-columns progress').length"));
        assert.equal(await evaluate("document.querySelector('[data-id=tc1] progress').max"),107);
        assert.equal(await evaluate("document.querySelector('[data-id=tc1] progress').value"),state.snapshot.progress.details.summary.tc1.current);
        assert.equal(await evaluate("document.querySelectorAll('.co-progress-item[data-id^=poi-]').length"),50);
        const screen=await call('Page.captureScreenshot',{format:'png'});
        writeFileSync(join(qa,'recognition.png'),Buffer.from(screen.data,'base64'));
      }else{
        assert.ok(await evaluate("!/(尚未确认|未见历史|未确认所有州)/.test(document.querySelector('dialog').innerText)"));
      }
      assert.equal(await evaluate("getComputedStyle(document.querySelector('#root')).visibility"), 'hidden');
      assert.equal(await evaluate("getComputedStyle(document.querySelector('dialog:modal'),'::backdrop').backgroundColor"), 'rgb(48, 39, 34)');
      const rect = await evaluate("document.querySelector('.co-content').getBoundingClientRect().toJSON()");
      const headTop = await evaluate("document.querySelector('.co-head').getBoundingClientRect().top");
      const wheel = (x,y,deltaY)=>call('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY});
      await wheel(rect.x + rect.width / 2, rect.y + rect.height / 2, 650);
      await until(()=>evaluate("document.querySelector('.co-content').scrollTop > 100"),'滚轮没有移动手册正文');
      await wheel(2, 2, 650);
      await pause(200);
      assert.equal(await evaluate("document.querySelector('.co-head').getBoundingClientRect().top"), headTop);
      assert.equal(await evaluate("scrollY"), rootScroll);
      await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      await until(()=>evaluate("!document.querySelector('dialog:modal')"),'无法退出手册');
      assert.equal(await evaluate("getComputedStyle(document.querySelector('#root')).visibility"), 'visible');
      assert.equal(await evaluate("scrollY"), rootScroll);
    }
    const originallyOwned=await evaluate(`(() => {
      const box=document.querySelector('input[data-id="trc1_1"]');
      const group=box.closest('[data-group]'), cat=group.closest('[data-cat]');
      for (const head of [cat.querySelector('.cat-head'),group.querySelector('.group-head'),box.closest('[data-item-detail]').querySelector('.row-detail-toggle')]) {
        if (head.getAttribute('aria-expanded')==='false') head.click();
      }
      const owned=box.checked;
      box.click();
      return owned;
    })()`);
    await evaluate("const ledgerHead=document.querySelector('[data-cat=TRAPPER] .cat-head');if(ledgerHead.getAttribute('aria-expanded')==='false') ledgerHead.click();ledgerHead.scrollIntoView({block:'center'})");
    await until(()=>evaluate("document.querySelectorAll('[data-cat=TRAPPER] tbody tr').length > 0"),'未显示材料列表');
    assert.equal(await evaluate("document.querySelectorAll('[data-cat=TRAPPER] input[type=checkbox]').length"),1);
    const materialQuery = value => evaluate(`(() => {
      const field=document.querySelector('.co-material-search');
      field.value=${JSON.stringify(value)};
      field.dispatchEvent(new Event('input',{bubbles:true}));
      return Array.from(document.querySelectorAll('[data-cat=TRAPPER] tbody tr'), r => r.cells[0].textContent);
    })()`);
    const scopeSelect = (n,value) => evaluate(`(() => {
      const field=document.querySelectorAll('[data-cat=TRAPPER] select')[${n}];
      field.value=${JSON.stringify(value)};
      field.dispatchEvent(new Event('change',{bubbles:true}));
    })()`);
    await evaluate("document.querySelector('[data-cat=TRAPPER] input[type=checkbox]').click()");
    const allMaterials=await materialQuery('');
    assert.equal(allMaterials.length,Object.keys(state.snapshot.trapper.materials).length);
    const boar=await materialQuery('野猪');
    assert.equal(boar.length,2);
    assert.deepEqual(await materialQuery('  BOAR  '),boar);
    assert.equal((await materialQuery('佩卡里')).length,1);
    assert.deepEqual(await materialQuery('红尾鹰'),await materialQuery('Hawk Feather'));
    assert.equal((await materialQuery('赫里福德公牛')).length,1);
    assert.deepEqual(await materialQuery('不存在的材料'),[]);
    assert.ok(await evaluate("/没有匹配|No materials match/.test(document.querySelector('.co-ledger').innerText)"));
    await materialQuery('野猪');
    await scopeSelect(0,'trc1');
    await until(()=>evaluate("document.querySelectorAll('[data-cat=TRAPPER] tbody tr').length===1"),'套装和材料搜索未同时生效');
    assert.equal((await materialQuery('')).length,5);
    await scopeSelect(1,'trc1_1');
    await until(()=>evaluate("document.querySelectorAll('[data-cat=TRAPPER] tbody tr').length===1"),'未加载传说熊头帽');
    assert.equal(await evaluate("Number(document.querySelector('[data-cat=TRAPPER] tbody tr').cells[1].textContent)"), originallyOwned ? 1 : 0);
    await scopeSelect(1,'trc1_4');
    await until(()=>evaluate("document.querySelectorAll('[data-cat=TRAPPER] tbody tr').length===2"),'单件材料筛选失败');
    await scopeSelect(0,'all');
    await until(()=>evaluate(`document.querySelectorAll('[data-cat=TRAPPER] tbody tr').length===${allMaterials.length}`),'未恢复全部材料');
    const shot = await call('Page.captureScreenshot',{format:'png'});
    writeFileSync(join(qa,'trapper.png'),Buffer.from(shot.data,'base64'));
    await evaluate("document.querySelector('[data-merchant=pearson]').click()");
    await until(()=>evaluate("document.querySelector('.co-ledger table th:nth-child(3)')?.textContent==='营地余量'"),'未显示皮尔森的营地材料');
    await evaluate("document.querySelector('.co-ledger input[type=checkbox]').click()");
    assert.equal((await materialQuery('')).length,28);
    assert.equal((await materialQuery('尸体')).length,3);
    await materialQuery('');
    await scopeSelect(0,'satchels');await scopeSelect(1,'st1');
    await until(()=>evaluate("document.querySelectorAll('.co-ledger tbody tr').length===3 && !!document.querySelector('.co-ledger input[data-id=st1]')"),'皮尔森的单件配方未显示');
    assert.equal(await evaluate("document.querySelectorAll('.co-ledger tbody .co-link').length"),3);
    await scopeSelect(0,'arthur');await scopeSelect(1,'pearson-83786739');
    await until(()=>evaluate("document.querySelector('.co-ledger input[data-id=pearson-83786739]') && document.querySelectorAll('.co-ledger tbody .co-link').length===2"),'短吻鳄头骨未显示大小两种短吻鳄');
    const ownedSkull=await evaluate("document.querySelector('.co-ledger input[data-id=pearson-83786739]').checked");
    for(const owned of [!ownedSkull,ownedSkull]){
      await evaluate("document.querySelector('.co-ledger input[data-id=pearson-83786739]').click()");
      await until(()=>evaluate(`(async()=>{const s=await(await fetch('/api/state')).json();return s.effective.checks['pearson-83786739']===${owned} && document.querySelector('.co-ledger tbody tr')?.cells[1].textContent==='${owned?0:1}';})()`),'手工勾选未同步到皮尔森材料');
    }
    await evaluate("document.querySelector('[data-merchant=trapper]').click()");
    await until(()=>evaluate("document.querySelector('.co-ledger table th:nth-child(3)')?.textContent==='店内余量'"),'未切回捕兽人的库存');
    assert.equal(await evaluate("document.querySelector('.co-ledger input[type=checkbox]').checked"),false);
    await materialQuery('传说熊皮');
    await evaluate("document.querySelector('.co-ledger .co-link').click()");
    await until(()=>evaluate("!!document.querySelector('#map-canvas') && location.search.includes('animal=')"),'清单未定位到狩猎地图');
    await until(()=>evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('/map-tiles/') && r.responseEnd>0)"),'离线底图未加载');
    // 先明确定位，之后测量滚轮缩放、拖动和反向缩放的位移；全图大小会自动居中。
    await evaluate("document.querySelector('.map-list-focus').click()");
    const area = await evaluate("document.querySelector('#map-viewport').getBoundingClientRect().toJSON()");
    const mouse = (type, x, y, options={}) => call('Input.dispatchMouseEvent', {type,x,y,...options});
    const x = area.x + area.width * .38, y = area.y + area.height * .43;
    const pinLeft = () => evaluate("parseFloat(document.querySelector('.marker.is-selected').style.left)");
    const first = await pinLeft();
    await mouse('mouseWheel', x, y, {deltaX:0, deltaY:-120});
    await until(async()=>Math.abs(await pinLeft() - first)>1,'地图没有响应滚轮缩放');
    const zoomed = await pinLeft();
    await mouse('mousePressed', x, y, {button:'left',buttons:1,clickCount:1});
    await mouse('mouseMoved', x+60, y+30, {button:'left',buttons:1});
    await mouse('mouseReleased', x+60, y+30, {button:'left',buttons:0,clickCount:1});
    await until(async()=>Math.abs(await pinLeft() - zoomed - 60)<1,'地图标记没有随拖动移动');
    await mouse('mouseWheel', x+60, y+30, {deltaX:0, deltaY:120});
    await until(async()=>Math.abs(await pinLeft() - first - 60)<1,'地图缩回后标记未对齐');
    assert.ok(await evaluate("typeof window.rdr2Desktop.selectSave === 'function' && typeof window.require === 'undefined'"));
    const version = await (await fetch('http://127.0.0.1:'+port+'/json/version')).json();
    const {gpu} = await browserCommand(version.webSocketDebuggerUrl,'SystemInfo.getInfo');
    assert.equal(gpu.featureStatus.gpu_compositing, 'enabled');
    const map = await call('Page.captureScreenshot',{format:'png'});
    writeFileSync(join(qa,'habitat.png'),Buffer.from(map.data,'base64'));
    const speciesChecks=await require('./check_habitat_search.cjs')(evaluate);
    const missionGroups=await evaluate(`(()=>{
      const select=document.querySelector('#map-category');
      select.value='stranger-missions';select.dispatchEvent(new Event('change',{bubbles:true}));
      return Array.from(document.querySelectorAll('#map-subcategory optgroup'),g=>[g.label,Array.from(g.children,o=>o.value)]);
    })()`);
    const groups=Object.fromEntries(missionGroups.map(([label,ids])=>[label.split(' ')[0],ids]));
    const missionIds=missionGroups.flatMap(([,ids])=>ids);
    assert.equal(missionIds.length,27);
    assert.equal(new Set(missionIds).size,missionIds.length);
    assert.deepEqual((groups['已完成'] || []).slice().sort(),missionIds.filter(id=>state.effective.checks[id]===true).sort());
    const photographer=state.snapshot.progress.details.mapEvidence.missionMap.registrations;
    if(photographer[101] && !photographer[105] && !Object.hasOwn(state.manual.checks,'a31'))assert.ok(groups['进行中'].includes('a31'));
    await require('./check_home_map.cjs')(evaluate,call);
    await evaluate("location.assign('/compendium.html')");
    await until(()=>evaluate("document.querySelectorAll('article.entry .species-map-link').length===178"),'动物图鉴缺少地图入口');
    await strangerReport(evaluate);
    const savedAnimals=Object.entries(state.snapshot.progress.compendium).filter(([id,val])=>id.startsWith('animals-') && val===true).length;
    const tally=savedAnimals+" / 178";
    assert.ok((await evaluate("document.querySelector('#animal-discovery').textContent")).includes(tally));
    assert.ok((await evaluate("document.querySelector('button.tab[data-cat=animals]').textContent")).includes(tally));
    const link='article[data-id="animals-69"] .species-map-link';
    await evaluate("const box=document.querySelector('#search');box.value='红尾鹰';box.dispatchEvent(new Event('input',{bubbles:true}))");
    assert.ok(await evaluate(`document.querySelector('${link}').getClientRects().length>0`));
    await evaluate(`document.querySelector('${link}').click()`);
    await until(()=>evaluate("new URLSearchParams(location.search).get('species')==='animals-69' && document.querySelector('.map-animal-heading h3')?.textContent==='红尾鹰'"),'图鉴和地图的物种不一致');
    assert.ok((await evaluate("document.querySelector('#map-species-progress').textContent")).includes(tally));
    await evaluate("document.querySelector('.co-nav button').click()");
    const nextSave=await until(()=>evaluate("Array.from(document.querySelectorAll('.co-saves button')).find(b=>b.title!==window.collectorState.path)?.title"),'没有列出待切换的另一存档');
    await evaluate(`Array.from(document.querySelectorAll('.co-saves button')).find(b=>b.title===${JSON.stringify(nextSave)}).click()`);
    await until(()=>evaluate(`(() => {
      if (window.collectorState?.path!==${JSON.stringify(nextSave)}) return false;
      const raw=window.collectorState.snapshot.progress.compendium;
      const count=window.RDR2AnimalCatalog.filter(a=>raw[a.id]===true).length;
      return document.querySelector('#map-species-progress')?.textContent.includes(count+' / 178');
    })()`),'地图未刷新到新存档');
    await strangerReport(evaluate);
    const plantChecks=await require('./check_plants.cjs')(evaluate);
    const historyChecks=await require('./check_map_history.cjs')(evaluate,call);
    assert.equal(await checkHomeMissions(evaluate,missionIds),27);
    const materialSearchChecks=await require('./check_material_search.cjs')(evaluate,call);
    console.log(JSON.stringify({speciesChecks,plantChecks,historyChecks:historyChecks.passed,materialSearchChecks,discovered:savedAnimals,total:178}));
    console.log(JSON.stringify({slot:state.path.split(/[\\/]/).pop(),known:state.snapshot.progress.coverage,steam:state.snapshot.steam.unlocked,materials:state.snapshot.trapper.stockKinds}));
  } finally {
    if(socket)socket.close();
    app.kill(); closeSync(log);
  }
}
module.exports={checkHomeMissions};
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
