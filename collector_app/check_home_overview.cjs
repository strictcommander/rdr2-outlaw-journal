const assert = require('node:assert/strict');

// 这里的宽高是窗口内容区的 CSS 像素，缩放比独立设置。
const sizes = [
  [1706,996,1.5],[1440,810,1],[1280,720,1.5],[1366,650,1.25],
  [1024,650,1],[800,650,1],[650,650,1],[390,740,1]
];

function measureHome() {
  const left = [...document.querySelectorAll('.col-tc > *')];
  const right = [...document.querySelectorAll('.col-main > .cat')];
  const entries = left.concat(right).map(card => {
    const title = card.querySelector('h2'), box = card.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(title);
    const fragments = [...range.getClientRects()].filter(r=>r.width>0 && r.height>0);
    const visible = fragments.length > 0 && fragments.every(r => {
      if(r.top<box.top-1 || r.bottom>box.bottom+1 || r.left<box.left-1 || r.right>box.right+1)return false;
      const target = document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return target && card.contains(target);
    });
    return {title:title.textContent,bottom:Math.round(box.bottom),top:Math.round(box.top),
      x:Math.round(box.x),width:Math.round(box.width),height:Math.round(box.height),
      font:parseFloat(getComputedStyle(title).fontSize),visible};
  });
  const brand=document.querySelector('.brand h1'), overall=document.querySelector('.topbar > .progress-block');
  const range=document.createRange(); range.selectNodeContents(brand);
  const brandBox=range.getBoundingClientRect(),header=document.querySelector('.topbar').getBoundingClientRect();
  const overallBox=overall.getBoundingClientRect();
  const letters=[...brand.querySelectorAll('span')];
  const headingVisible=brandBox.left>=header.left && brandBox.right<=header.right+1 && brandBox.top>=header.top
    && brandBox.bottom<=header.bottom && (brandBox.right<=overallBox.left+1 || brandBox.bottom<=overallBox.top+1)
    && letters.every(span=>{
      range.selectNodeContents(span);
      const ink=range.getBoundingClientRect(),y=(ink.top+ink.bottom)/2;
      return [ink.left+2,ink.right-2].every(x=>span.contains(document.elementFromPoint(x,y)));
    });
  const rings=[...document.querySelectorAll('.col-tc .ring-wrap')].map(wrap=>{
    const circle=wrap.querySelector('.ring-track'),svg=circle.ownerSVGElement, label=wrap.querySelector('.ring-pct');
    const svgBox=svg.getBoundingClientRect(),scale=svgBox.width/svg.viewBox.baseVal.width;
    const radius=scale*(circle.r.baseVal.value-parseFloat(getComputedStyle(circle).strokeWidth)/2);
    const cx=svgBox.x+svgBox.width/2,cy=svgBox.y+svgBox.height/2, value=label.textContent;
    // 用真实字体在本视口排版当前值和最宽的100%，只临时改变测试窗口中的文字。
    function clearance() {
      range.selectNodeContents(label);
      const r=range.getBoundingClientRect(),dx=Math.max(cx-r.left,r.right-cx),dy=Math.max(cy-r.top,r.bottom-cy);
      return radius-Math.hypot(dx,dy);
    }
    try {
      const current=clearance();
      label.textContent='100%';
      return {value,current,full:clearance(),diameter:svgBox.width};
    } finally {label.textContent=value;}
  });
  return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
    scrollWidth:document.documentElement.scrollWidth,left:left.length,right:right.length,entries,rings,headingVisible};
}

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,message) {
  for(let i=0;i<50;i++){if(await check())return;await pause(80);}
  throw Error(message);
}

async function inspectExpanded(evaluate,call,category,group) {
  const expand = (key,yes)=>evaluate(`(() => {
    const button=document.querySelector(${JSON.stringify(key)});
    if((button.getAttribute('aria-expanded')==='true')!==${yes})button.click();
  })()`);
  const head='[data-cat="'+category+'"] > .cat-head';
  const groupHead=group && '[data-group="'+category+':'+group+'"] > .group-head';
  const otherColumn=category==='TC' ? '.col-main' : '.col-tc';
  const otherHeight=()=>evaluate(`innerWidth>850 ? document.querySelector('${otherColumn}').getBoundingClientRect().height : null`);
  const initialHeight=await otherHeight();
  await expand(head,true);
  try {
    if(groupHead) {
      await until(()=>evaluate(`(() => {
        const title=document.querySelector(${JSON.stringify(groupHead)}),body=title.closest('.cat-body');
        const r=title.getBoundingClientRect(),b=body.getBoundingClientRect();
        return r.bottom<=b.bottom+1 && body.style.maxHeight==='none';
      })()`),category+' 未展开到子分组');
      await expand(groupHead,true);
    }
    await until(()=>evaluate(`(() => {
      const body=document.querySelector(${JSON.stringify(groupHead ? '[data-group="'+category+':'+group+'"] .group-body' : '[data-cat="'+category+'"] .cat-body')});
      const first=body.querySelector('.row-title-label'),r=first.getBoundingClientRect(),b=body.getBoundingClientRect();
      return r.bottom<=b.bottom+1 && b.height>r.height;
    })()`),category+' 没有显示第一行');
    if(initialHeight!==null)assert.ok(await otherHeight()<=initialHeight+1,category+' 展开时把另一列一起拉长');
    const scrollers = `[document.scrollingElement,...Array.from(document.querySelectorAll('[data-cat="${category}"] *')).filter(e=>e.scrollHeight>e.clientHeight+2 && ['auto','scroll'].includes(getComputedStyle(e).overflowY))]`;
    const totalScroll = '(()=>'+scrollers+'.reduce((sum,e)=>sum+e.scrollTop,0))()';
    const area = await evaluate(`(() => {
      const body=document.querySelector('[data-cat="${category}"] .cat-body'),first=body.querySelector('.row-title-label');
      first.scrollIntoView({block:'center',behavior:'instant'});
      const r=first.getBoundingClientRect();
      return {x:Math.min(innerWidth-4,r.x+r.width/2),y:Math.max(3,Math.min(innerHeight-5,r.y+r.height/2))};
    })()`);
    const before=await evaluate(totalScroll);
    await call('Input.dispatchMouseEvent',{type:'mouseWheel',...area,deltaX:0,deltaY:330});
    await until(async()=>Math.abs((await evaluate(totalScroll))-before)>8,category+' 展开后滚轮没有移动内容');
    const reachable=await evaluate(`(() => {
      const body=document.querySelector(${JSON.stringify(groupHead ? '[data-group="'+category+':'+group+'"] .group-body' : '[data-cat="'+category+'"] .cat-body')});
      const target=Array.from(body.querySelectorAll('.row-title-label')).at(-1);
      target.scrollIntoView({block:'center',behavior:'instant'});
      const r=target.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return hit && target.closest('.row').contains(hit);
    })()`);
    assert.ok(reachable,category+' 展开后的最后一行不能触达');
  } finally {
    if(groupHead)await expand(groupHead,false);
    await expand(head,false);
    await evaluate("window.scrollTo({top:0,behavior:'instant'})");
  }
}

async function inspectSearch(evaluate) {
  const sizesOfOtherCards=()=>evaluate("Array.from(document.querySelectorAll('#map-preview-card,#co-photos-card'),e=>e.getBoundingClientRect().height)");
  const before=await sizesOfOtherCards();
  const search=value=>evaluate(`(() => {
    const field=document.querySelector('#search');field.value=${JSON.stringify(value)};
    field.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  try {
    await search('任务');
    const count=await evaluate("document.querySelectorAll('#root.is-searching .col-main .row:not([hidden])').length");
    assert.ok(count>5);
    const after=await sizesOfOtherCards();
    assert.ok(after.every((height,n)=>height<=before[n]+1),'搜索展开结果时把左侧快捷入口拉长');
  } finally {await search('');}
}

async function checkHomeOverview(evaluate,call) {
  const results=[];
  try {
    await evaluate("document.fonts.ready.then(()=>true)");
    assert.ok(await evaluate(`document.querySelector('.journal-name')?.textContent==='亡命手记'
      && getComputedStyle(document.querySelector('.journal-name')).fontFamily.startsWith('"Journal Brush"')
      && document.fonts.check('40px "Journal Brush"','亡命手记')
      && getComputedStyle(document.querySelector('.journal-monogram')).fontFamily.startsWith('"Chinese Rocks"')`));
    await call('DOM.enable',{});
    await call('CSS.enable',{});
    const doc=await call('DOM.getDocument',{});
    const glyphs={};
    for(const selector of ['.journal-name','.journal-monogram']) {
      const node=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector});
      const rendered=await call('CSS.getPlatformFontsForNode',{nodeId:node.nodeId});
      const fonts=rendered.fonts.filter(f=>f.glyphCount>0);
      assert.equal(fonts.length,1,selector+' 出现替代字体');
      assert.ok(fonts[0].isCustomFont && fonts[0].glyphCount===4,selector+' 没有用对应字体画出四个字形');
      glyphs[selector]=fonts[0].postScriptName;
    }
    assert.deepEqual(glyphs,{'.journal-name':'MaShanZheng-Regular','.journal-monogram':'ChineseRocksRg-Regular'});
    for(const [width,height,scale] of sizes) {
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false});
      await evaluate("window.scrollTo({top:0,behavior:'instant'});new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
      const result=await evaluate('('+measureHome.toString()+')()');
      results.push(result);
      assert.deepEqual([result.left,result.right],[5,7]);
      assert.deepEqual([result.width,result.height],[width,height]);
      assert.ok(Math.abs(result.dpr-scale)<.01);
      assert.ok(result.scrollWidth<=width,width+'宽的窗口出现横向滚动');
      assert.ok(result.headingVisible,width+'宽的窗口标题被遮挡');
      assert.equal(result.rings.length,2);
      for(const ring of result.rings)assert.ok(ring.current>=1 && ring.full>=1,
        width+'宽的窗口百分数触及环线，当前及100%的净空分别是 '+ring.current+'、'+ring.full);
      if(width>850)assert.ok(Math.abs(result.entries[4].bottom-result.entries[11].bottom)<=1,'左右栏底边没有对齐');
      for(const entry of result.entries) {
        assert.ok(entry.visible && entry.top>=0 && entry.bottom<=height+1,
          width+'×'+height+'：'+entry.title+' 未完整显示，底边 '+entry.bottom);
      }
    }
    // 右侧任务列与左侧总完成度的滚动容器不同，分别通过真实滚轮检查。
    for(const [width,height] of [[1366,650],[800,650],[390,740]]) {
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      if(width>850)await inspectSearch(evaluate);
      await inspectExpanded(evaluate,call,'A','strangers');
      await inspectExpanded(evaluate,call,'TC',null);
    }
    return results;
  } finally {
    await call('Emulation.clearDeviceMetricsOverride',{});
    await evaluate("window.scrollTo({top:0,behavior:'instant'})");
  }
}

module.exports={checkHomeOverview,measureHome,sizes};
