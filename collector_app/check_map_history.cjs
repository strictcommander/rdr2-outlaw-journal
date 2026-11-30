const assert = require('node:assert/strict');

// 从真实绘图调用捕获视角；历史记录保存的数值不能证明画面已经恢复。
function observeCamera() {
  if (location.pathname !== '/map.html' || window !== window.top) return;
  let api;
  Object.defineProperty(window, 'RDR2MapRenderer', {
    configurable: true,
    get() { return api; },
    set(module) {
      api = {...module, create(...args) {
        const renderer = module.create(...args);
        return {...renderer, update(view, width, height) {
          window.__qaCamera = {
            zoom: view.scale / view.fit,
            x: (width / 2 - view.x) / view.scale,
            y: (height / 2 - view.y) / view.scale
          };
          return renderer.update(view, width, height);
        }};
      }};
    }
  });
}

function mapReading() {
  const get = selector => document.querySelector(selector);
  return {
    category: get('#map-category').value, search: get('#map-search').value,
    discovery: get('#map-species-filter').value, guarma: get('#map-guarma-filter').ariaPressed,
    species: get('.map-animal-heading h3')?.textContent || '',
    material: get('.map-material-subset strong')?.textContent || '',
    choices: Array.from(document.querySelectorAll('#map-list [data-animal]'), b => b.dataset.animal),
    marker: get('.marker.is-selected')?.dataset.markerId || '',
    region: get('#map-canvas').dataset.region,
    listTop: get('#map-list').scrollTop, pageTop: window.scrollY, camera: window.__qaCamera
  };
}

function ledgerReading() {
  const ledger = document.querySelector('.co-ledger'), fields = ledger.querySelectorAll('select');
  return {
    page: location.pathname, expanded: document.querySelector('[data-cat=TRAPPER] .cat-head').ariaExpanded,
    merchant: ledger.querySelector('.co-merchants [aria-pressed=true]').dataset.merchant,
    group: fields[0].value, item: fields[1].value,
    missing: ledger.querySelector('input[type=checkbox]').checked,
    search: ledger.querySelector('.co-material-search').value,
    rows: Array.from(ledger.querySelectorAll('tbody tr'), r => Array.from(r.cells, c => c.innerText)),
    scroll: window.scrollY
  };
}

module.exports = async function checkMapHistory(evaluate, call) {
  const js = f => '(' + f.toString() + ')()';
  const settle = () => evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
  async function until(expression) {
    const end = Date.now() + 10000;
    let last;
    do {
      try { if (await evaluate(expression)) return; } catch (e) { last = e; }
      await new Promise(resolve => setTimeout(resolve, 80));
    } while (Date.now() < end);
    throw Error('窗口没有显示预期内容 ' + expression + (last ? ' ' + last.message : ''));
  }
  const readMap = () => evaluate(js(mapReading));
  const mouse = (type,x,y,options={}) => call('Input.dispatchMouseEvent',{type,x,y,...options});
  const set = (selector,value,event='change') => evaluate(`(() => {
    const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};
    el.dispatchEvent(new Event(${JSON.stringify(event)},{bubbles:true}));
  })()`);
  const reveal = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);
  async function click(selector) {
    const geometry = `(() => {
      const b=document.querySelector(${JSON.stringify(selector)}), r=b.getBoundingClientRect();
      const x=r.x+r.width/2,y=r.y+r.height/2;
      return b.contains(document.elementFromPoint(x,y)) && {x,y};
    })()`;
    await until(geometry);
    const {x,y} = await evaluate(geometry);
    await mouse('mousePressed',x,y,{button:'left',buttons:1,clickCount:1});
    await mouse('mouseReleased',x,y,{button:'left',buttons:0,clickCount:1});
  }
  function sameCamera(expected,actual) {
    for (const key of ['x','y','zoom']) assert.ok(Math.abs(expected[key]-actual[key])<0.00001,
      key+' 应为 '+expected[key]+'，实际为 '+actual[key]);
  }
  async function moveCamera(dx,dy) {
    const before=(await readMap()).camera;
    await click('#zoom-in'); await settle();
    const zoomed=(await readMap()).camera;
    assert.ok(zoomed.zoom>before.zoom,"点击放大后倍率仍为 "+zoomed.zoom+"，原倍率 "+before.zoom);
    const {x,y} = await evaluate(`(() => {
      const v=document.querySelector('#map-viewport'), r=v.getBoundingClientRect();
      for (const a of [.38,.63,.54]) for (const b of [.31,.42,.57]) {
        const x=r.x+r.width*a,y=r.y+r.height*b;
        const hit=document.elementFromPoint(x,y);
        if(v.contains(hit) && !hit.closest('button,a,#map-detail'))return {x,y};
      }
      throw Error('地图上没有可供拖动的空白点');
    })()`);
    await mouse('mousePressed',x,y,{button:'left',buttons:1,clickCount:1});
    await mouse('mouseMoved',x+dx,y+dy,{button:'left',buttons:1});
    await mouse('mouseReleased',x+dx,y+dy,{button:'left',buttons:0,clickCount:1});
    await settle();
    const after=(await readMap()).camera;
    assert.ok(Math.hypot(zoomed.x-after.x,zoomed.y-after.y)>10,'鼠标拖动没有改变地图中心');
  }
  async function go(path) {
    const url = await evaluate('new URL('+JSON.stringify(path)+',location.href).href');
    await call('Page.navigate',{url});
    await until('location.href === '+JSON.stringify(url)+' && Boolean(window.collectorState?.path)');
  }
  await call('Page.enable',{});
  const observer = await call('Page.addScriptToEvaluateOnNewDocument',{source:js(observeCamera)});
  let passed=0;
  try {
    await go('/map.html');
    await until('Boolean(window.__qaCamera && document.querySelector("#map-category") && document.querySelector(".co-bar") && document.documentElement.style.getPropertyValue("--co-bar-height"))');
    await settle();
    await set('#map-category','species-habitats');
    await set('#map-search','羽毛','input'); await set('#map-species-filter','missing');
    const item=await evaluate(`(() => {
      const animals=window.RDR2AnimalCatalog;
      for (const button of [...document.querySelectorAll('[data-animal]')].reverse()) {
        const animal=animals.find(a=>a.id===button.dataset.animal);
        if (animal.materialId && animals.filter(a=>a.materialId===animal.materialId).length>1 &&
            window.RDR2SpeciesHabitats[animal.id].guideRegion!=='guarma')return animal;
      }
    })()`);
    assert.ok(item,'存档必须含有未发现且共用羽毛的物种');
    const first='[data-animal="'+item.id+'"]';
    await moveCamera(64,31); await reveal(first); await settle();
    const a=await readMap();
    assert.ok(a.listTop>0 && a.choices.length>1,'筛选列表必须产生实际滚动');
    await click(first); await until('!!document.querySelector(".map-animal-heading h3")'); await settle();
    sameCamera(a.camera,(await readMap()).camera);
    await moveCamera(-48,27); await reveal('[data-material]'); await settle();
    const b=await readMap();
    assert.equal(b.species,item.zh);
    passed++;
    await click('[data-material]'); await until('!!document.querySelector(".map-material-subset")'); await settle();
    const material=await readMap();
    sameCamera(b.camera,material.camera);
    const other=material.choices.find(id=>id!==item.id);
    assert.ok(other); assert.equal(material.search,'');assert.equal(material.discovery,'');
    passed++;
    const sibling='[data-animal="'+other+'"]';
    await moveCamera(35,-44); await reveal(sibling); await settle();
    const c=await readMap();
    await click(sibling); await until('!!document.querySelector(".map-animal-heading h3")'); await settle();
    const d=await readMap();
    assert.notEqual(d.species,b.species); sameCamera(c.camera,d.camera);
    passed++;
    for (const expected of [c,b,a]) {
      await reveal('#map-list .map-step-back');await click('#map-list .map-step-back');
      await until(`(${js(mapReading)}).species===${JSON.stringify(expected.species)} && (${js(mapReading)}).material===${JSON.stringify(expected.material)}`);
      await settle();
      const actual=await readMap();
      sameCamera(expected.camera,actual.camera);
      assert.deepEqual({...actual,camera:null},{...expected,camera:null});
      passed++;
    }
    await go('/index.html');
    const head='[data-cat=TRAPPER] .cat-head';
    const panel='.co-ledger', button=panel+' tbody .co-link';
    await until('!!document.querySelector('+JSON.stringify(head)+')');
    if (await evaluate('document.querySelector('+JSON.stringify(head)+').ariaExpanded!=="true"')) {
      await reveal(head); await click(head);
    }
    await reveal('[data-merchant=pearson]'); await click('[data-merchant=pearson]');
    await until('!!document.querySelector(".co-ledger-panel select") && document.querySelector(".co-merchants [aria-pressed=true]").dataset.merchant==="pearson"');
    await set(panel+' select:first-of-type','arthur');
    await set(panel+' select:nth-of-type(2)','pearson-83786739');
    await until('!!document.querySelector(".co-ledger input[data-id=pearson-83786739]")');
    const missing=panel+' .co-actions input[type=checkbox]';
    if(await evaluate('document.querySelector('+JSON.stringify(missing)+').checked')){await reveal(missing);await click(missing);}
    await set('.co-material-search','短吻鳄','input');
    await until('document.querySelectorAll(".co-ledger tbody .co-link").length===2');
    await reveal(button); await settle();
    const ledger=await evaluate(js(ledgerReading));
    assert.equal(ledger.merchant,'pearson');assert.equal(ledger.item,'pearson-83786739');
    assert.equal(ledger.missing,false);assert.equal(ledger.search,'短吻鳄');assert.ok(ledger.scroll>0);
    await click(button); await until('location.pathname==="/map.html" && !!document.querySelector(".map-animal-heading h3")');
    assert.match(await evaluate('document.querySelector(".map-animal-heading h3").textContent'),/短吻鳄/);
    await click('#map-list .map-step-back');
    await until('location.pathname==="/index.html" && document.querySelectorAll(".co-ledger tbody .co-link").length===2');
    await settle();
    assert.deepEqual(await evaluate(js(ledgerReading)),ledger);
    passed++;
    // 直接打开的详情没有来路，侧栏退回当前分类；之后再退回主页。
    await go('/map.html?fish=fish-2');
    await until('!!document.querySelector(".map-fish-back")');
    await click('.map-fish-back');
    await until('document.querySelectorAll("[data-fish]").length===30 && location.search===""');
    await click('#panel-step-back');await until('location.pathname==="/index.html"');
    passed++;
    // 即便地图里面已经有多步历史，顶栏也应直接到主页。
    await go('/map.html?species=animals-69');
    await until('!!document.querySelector("[data-material]")');
    await reveal('[data-material]');await click('[data-material]');
    await until('!!document.querySelector(".map-material-subset")');
    await click('.map-back');await until('location.pathname==="/index.html" && !!document.querySelector("[data-cat=TRAPPER]")');
    passed++;
    return {passed,steps:[a,b,c,d].map(s=>({name:s.species||s.material||s.search,scroll:s.listTop,camera:s.camera})),pearsonScroll:ledger.scroll};
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:observer.identifier});
  }
};
