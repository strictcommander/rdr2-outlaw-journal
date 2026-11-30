const assert = require('node:assert/strict');

// 在单独的桌面验收窗口里用真实鼠标和回车打开链接、返回清单。
module.exports = async function checkHomeMap(evaluate, call) {
  const script = fn => '(' + fn.toString() + ')()';
  const query = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  async function until(expression) {
    const start=Date.now();
    while(Date.now()-start<12000) {
      if(await evaluate(expression)) return;
      await new Promise(resolve=>setTimeout(resolve,70));
    }
    throw Error('窗口状态未出现 '+expression);
  }
  async function open(selector, keyboard) {
    const target=query(selector);
    await evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
    await evaluate(target+".scrollIntoView({block:'center',behavior:'instant'})");
    const scroll=await evaluate('window.scrollY');
    if(keyboard) {
      await evaluate(target+'.focus({preventScroll:true})');
      await until('document.activeElement==='+target);
      for(const type of ['keyDown','keyUp']) await call('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    } else {
      const middle='(()=>{const e='+target+',r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return e.contains(document.elementFromPoint(x,y))&&{x,y};})()';
      await until(middle);
      const point=await evaluate(middle);
      for(const type of ['mousePressed','mouseReleased']) await call('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
    }
    return scroll;
  }
  // 三种分组、两种手动选择以及实际阶段独立验证；模拟只存在于此窗口内存。
  const manual=await evaluate(script(function () {
    const initial=window.collectorState, select=document.querySelector('#map-category');
    function selectCategory(id){select.value=id;select.dispatchEvent(new Event('change',{bubbles:true}));}
    function read(id) {
      const option=document.querySelector('#map-subcategory option[value="'+id+'"]');
      return [option.parentElement.label.split(' (')[0],option.textContent];
    }
    const sample={a31:false,a1:true,a4:false,a3:false};
    const stages={101:true,102:false,103:false,104:false,105:false};
    const profile={...initial,effective:{...initial.effective,checks:{...sample}},manual:{checks:{}},
      snapshot:{...initial.snapshot,progress:{checks:sample,details:{mapEvidence:{missionMap:{registrations:stages}}}}}};
    try {
      window.collectorState=profile;
      selectCategory('stranger-missions');
      const baseline=['a31','a1','a4'].map(id=>read(id)[0]);
      const values=[];
      for(const [category,id] of [['stranger-missions','a31'],['optional-story-missions','a3']]) {
        selectCategory(category);
        for(const on of [true,false]) {
          profile.manual.checks[id]=profile.effective.checks[id]=on;
          window.dispatchEvent(new Event('storage'));
          values.push(read(id));
        }
      }
      const record=window.RDR2SideMissions.locationsFor('a31',[]).map(pin=>window.RDR2SideMissions.progressFor(pin,profile).count);
      return {baseline,values,record};
    } finally {window.collectorState=initial;selectCategory('stranger-missions');}
  }));
  assert.deepEqual(manual.baseline,['进行中','已完成','其余任务']);
  assert.deepEqual(manual.values.map(v=>v[0]),['已完成','其余任务','已完成','其余任务']);
  manual.values.forEach((v,i)=>assert.ok(v[1].endsWith(i%2?'（手动取消）':'（手动勾选）')));
  assert.deepEqual(manual.record,[1,0,0,0,0]);

  await evaluate("location.assign('/index.html')");
  const home="!!document.querySelector('#map-preview-card') && !!document.querySelector('.co-nav')";
  const map="!!document.querySelector('#panel-step-back') && !!document.querySelector('.co-nav')";
  async function back() {await open('#panel-step-back',false);await until(home);}
  await until(home);
  for(const [selector,keyboard] of [['.map-preview-media img',false],['#map-preview-card',true],['.map-preview-button',false]]) {
    await open(selector,keyboard);
    await until(map);
    assert.equal(await evaluate('location.pathname+location.search'),'/map.html');
    await back();
  }
  const links=await evaluate(script(function () {
    const ids=new Set(window.RDR2VerifiedMapMarkers.markers.map(m=>m.id));
    return Array.from(document.querySelectorAll('.map-location-link'),a=>{
      const u=new URL(a.href);
      return a.tagName==='A' && u.pathname==='/map.html' && ids.has(u.searchParams.get('marker')||u.searchParams.get('place'));
    });
  }));
  assert.ok(links.length>100 && links.every(Boolean));

  for(const [selector,term,keyboard] of [
    ['a.map-location-link[href="map.html?marker=rc3"]','石雕',false],
    ['[data-cat=D] a.is-detail[href="map.html?marker=d5-p2"]','杰克霍尔',true],
    ['[data-group="A:strangers"] .mission-place-list a[href="map.html?place=mission-a31-2"]','业余爱好者',true],
    ['.fence-recipe a[href="map.html?marker=tk15_cobalt_wood"]','钴化石木',false]
  ]) {
    const target=query(selector);
    const expected=await evaluate('(()=>{const e='+target+',entry=e.closest(".row"),input=document.querySelector("#search");'+
      'input.value='+JSON.stringify(term)+';input.dispatchEvent(new Event("input",{bubbles:true}));'+
      'for(const el of [e.closest(".cat")?.querySelector(".cat-head"),e.closest(".group")?.querySelector(".group-head"),e.closest(".row-details")?.querySelector(".row-detail-toggle")]) if(el?.ariaExpanded==="false")el.click();'+
      'if(e.closest("details"))e.closest("details").open=true;return {path:e.pathname+e.search,id:[...new URL(e.href).searchParams.values()][0],checkbox:e.closest(".row-detail-item")?.querySelector("input").checked ?? null};})()');
    const scroll=await open(selector,keyboard);
    await until(map);
    assert.equal(await evaluate('location.pathname+location.search'),expected.path);
    assert.equal(await evaluate("document.querySelector('.marker.is-selected')?.dataset.markerId"),expected.id);
    await back();
    await until("document.querySelector('#search').value==="+JSON.stringify(term));
    await until('Math.abs(window.scrollY-'+scroll+')<3');
    const restored=await evaluate('(()=>{const a='+target+';return {expanded:[a.closest(".cat"),a.closest(".group"),a.closest(".row-details")].filter(Boolean).every(n=>n.classList.contains("is-open")),places:a.closest("details")?.open!==false,checkbox:a.closest(".row-detail-item")?.querySelector("input").checked ?? null};})()');
    assert.deepEqual(restored,{expanded:true,places:true,checkbox:expected.checkbox});
  }
  return {groups:manual.values.length,allLinks:links.length,roundTrips:7};
};
