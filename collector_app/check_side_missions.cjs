const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const context = vm.createContext({window:{}});
for (const script of ['map-markers', 'side-missions']) {
  vm.runInContext(read('web/assets/js/' + script + '.js'), context);
}
// 在界面读取存储之前取出已整理的清单，不读写个人勾选或备注。
const checklist = read('web/assets/js/checklist.js').replace('  var state = {};', `
  var state = {};
  window.sideTest = {groups:CATS.find(c => c.id === 'A').groups, chapters:chapterTagsFor,
    categories:CATS,categoryItems,countAll,st};
  return;
`);
vm.runInContext(checklist, context);
const {RDR2SideMissions: side, RDR2VerifiedMapMarkers: map, sideTest: board} = context.window;
const catalog = JSON.parse(read('data/progress_catalog.json')).items;
const places = map.markers.filter(marker => marker.navigationOnly);

test('主页和互动地图共享27条陌生人任务，原有剧情与营地编号都保留', () => {
  const ids = new Set();
  assert.deepEqual(Array.from(board.groups, g => [g.id,g.items.length]),
    [['strangers',27],['story',10],['camp',22],['activities',15]]);
  const homeIds=Array.from(board.groups[0].items,item=>item.id);
  const mapIds=Array.from(new Set(places.filter(m=>m.category==='stranger-missions').map(m=>m.missionId)));
  assert.deepEqual(homeIds.sort(),mapIds.sort());
  for (const g of board.groups) {
    for (const row of g.items) {
      assert.ok(!ids.has(row.id),row.id);
      ids.add(row.id);
      assert.equal(side.groupFor(row.id),g.id);
      assert.ok(catalog[row.id],row.id);
      const links = side.locationsFor(row.id,board.chapters(row.id));
      assert.ok(links.length && links.every(marker => places.includes(marker)),row.id);
    }
  }
  for (const [id, item] of Object.entries(catalog)) {
    if (item.category !== 'A') continue;
    assert.ok(ids.has(item.parent || id),id);
    assert.equal(side.groupFor(item.parent || id), item.group, id);
  }
});

test('跨分类入口共用原进度编号，总清单按不同任务计数',() => {
  const ids=new Set();
  for(const cat of board.categories) {
    if(cat.id!=='TC') for(const item of board.categoryItems(cat))ids.add(item.id);
  }
  assert.equal(board.countAll().total,ids.size);
  const completedBefore=board.countAll().done;
  try {
    for(const key of ['tc15','tc17','d5','cigarette-quest']) {
      board.st(key).c=true;
      assert.equal(side.progressFor(side.locationsFor(key,[])[0],{effective:{checks:{[key]:true}}}).whole,true);
    }
    assert.equal(board.countAll().done,completedBefore+4);
    for(const [id,category] of [['tc15','TC'],['tc17','TC'],['d5','D'],['cigarette-quest','A']])
      assert.equal(catalog[id].category,category,id);
  } finally {
    for(const key of ['tc15','tc17','d5','cigarette-quest'])board.st(key).c=false;
  }
});

test('任务坐标、地图入口和中英地名完整，定位点与勾选编号分开', () => {
  const ids = new Set(map.markers.map(m => m.id));
  assert.equal(ids.size, map.markers.length);
  for (const place of places) {
    assert.ok(map.categories.some(group => group.id === place.category));
    assert.ok(place.x > 0 && place.x < 100 && place.y > 0 && place.y < 100, place.id);
    assert.ok(place.zh && place.en && place.detailZh && place.detailEn);
    assert.equal(catalog[place.id],undefined);
  }
  for (const page of ['web/index.html','web/map.html']) {
    const source = read(page);
    assert.ok(source.indexOf('side-missions.js') > source.indexOf('map-markers.js'));
    assert.ok(source.indexOf('side-missions.js') < source.indexOf(page.includes('index')?'checklist.js':'map-data.js'));
  }
});

test('多段任务、任选海报和随剧情移动的营地指向各自地点', () => {
  const stops = id => Array.from(side.locationsFor(id,board.chapters(id)));
  assert.equal(stops('a33').length,4);
  assert.equal(stops('tc16').length,7);
  assert.equal(stops('tc16').at(-1).phaseKeys[0],52);
  assert.equal(stops('d2').length,9);
  assert.equal(stops('d2').at(-1).phaseKeys[0],29);
  assert.match(stops('d2').at(-1).detailEn,/Brandywine Drop/);
  assert.equal(stops('d2')[7].phaseKeys.length,0);
  assert.deepEqual(stops('a3').map(m => m.category),Array(4).fill('optional-story-missions'));
  assert.deepEqual(stops('a24').map(m => m.id),['gang-camp-ch3']);
  assert.deepEqual(stops('a17').map(m => m.id),['gang-camp-epi2']);
  assert.deepEqual(stops('ca_javier_home').map(m => m.id),['gang-camp-ch2','gang-camp-ch3']);
});

test('同一任务中已完成与未完成阶段、手动覆盖和旧快照分别显示', () => {
  const stages=side.locationsFor('a31',[]);
  const checks={a31:false};
  const profile={effective:{checks},manual:{checks:{}},snapshot:{progress:{details:{mapEvidence:{
    missionMap:{registrations:{101:true,102:true,103:true,104:false,105:false}}
  }}}}};
  assert.equal(side.progressFor(stages[2],profile).count,1);
  assert.equal(side.progressFor(stages[3],profile).count,0);
  assert.equal(side.progressFor(stages[4],profile).inProgress,true);
  checks.a31=true; profile.manual.checks.a31=true;
  assert.equal(side.progressFor(stages[3],profile).manual,true);
  assert.equal(side.progressFor(stages[3],profile).count,0);
  assert.equal(side.progressFor(stages[3],{effective:{checks}}).known,0);
  assert.equal(side.progressFor(stages[3],{effective:{checks}}).whole,true);
  assert.equal(side.progressFor(stages[0],{}).whole,null);
});

test('十二套寄送、线索日记和任选海报的证据分开', () => {
  const data={snapshot:{progress:{details:{mapEvidence:{missionMap:{
    registrations:{38:true},mailedCardSets:0,killerClues:{RAILROAD:false,ROCK:true,TREE:false}
  }}}}},effective:{checks:{'cigarette-quest':false,a33:false,tc16:false}}};
  const card=side.progressFor(side.locationsFor('cigarette-quest',[])[0],data);
  assert.equal(card.count,1);assert.equal(card.whole,false);assert.equal(card.posted,0);
  assert.equal(side.progressFor(side.locationsFor('a33',[])[1],data).count,1);
  assert.equal(side.progressFor(side.locationsFor('a33',[])[0],data).count,0);
  assert.equal(side.progressFor(side.locationsFor('tc16',[])[0],data).total,0);
});

test('杰克霍尔的相遇、地图线索和金条保持独立，旧快照不补猜', () => {
  const sites=side.locationsFor('d5',[]);
  const snapshot={details:{mapEvidence:{missionMap:{registrations:{146:false},jackHall:[true,true,false,false]}}}};
  const profile={effective:{checks:{d5:false}},snapshot:{progress:snapshot}};
  assert.deepEqual(Array.from(sites,m=>side.progressFor(m,profile).count),[0,1,0,0]);
  assert.ok(side.progressFor(sites[0],profile).inProgress);
  for (let i=0;i<sites.length;i++) {
    const pin=map.markers.find(m=>m.groupId==='d5' && m.pointIndex===i+1);
    assert.equal(pin.sourceIds[0],'d5-p'+(i+1));
    assert.ok(Math.abs(pin.x-sites[i].x)<.000001 && Math.abs(pin.y-sites[i].y)<.000001);
  }
  delete snapshot.details.mapEvidence.missionMap.jackHall;
  assert.equal(side.progressFor(sites[1],profile).known,0);
});

test('提前找到收藏不算领委托，已寄坐标、首次狩猎订单及独立地图实体可核对', () => {
  const snapshot={checks:{db1:true,db2:false,lf1:false,lf14:true},compendium:{},
    details:{collectors:{bones:[1,0],orders:[1,0,0,0,0]},mapEvidence:{missionMap:{registrations:{},mailedCardSets:0}}}};
  for(let i=1;i<=144;i++) snapshot.compendium['cards-'+i]=i<=27;
  const profile={effective:{checks:{tc15:false,tc16:false,'cigarette-quest':false}},snapshot:{progress:snapshot}};
  function entry(id){return side.progressFor(side.locationsFor(id,[])[0],profile);}
  assert.equal(entry('tc15').inProgress,false);
  assert.equal(entry('cigarette-quest').inProgress,false);
  assert.equal(entry('cigarette-quest').collection.found,27);
  assert.equal(entry('cigarette-quest').collection.deliveryTarget,12);
  snapshot.details.collectors.bones[0]=2;
  assert.equal(entry('tc15').inProgress,true);
  assert.equal(entry('tc16').inProgress,true);
  snapshot.details.collectors.orders[0]=0;
  assert.equal(entry('tc16').inProgress,false);
  snapshot.details.mapEvidence.missionMap.huntingPosterTaken=true;
  assert.equal(entry('tc16').inProgress,true);
  assert.equal(entry('tc16').total,0);
  assert.equal(side.nextCollectible('tc15',snapshot),'db2');
  assert.equal(side.nextCollectible('a2',snapshot),'lf1');
  assert.equal(side.nextCollectible('cigarette-quest',snapshot),'map-cards-28');
  assert.equal(side.nextCollectible('tc15',{}),null);
});

test('识别明细覆盖旧快照全部清单编号，等级、地名和子材料可追溯', () => {
  const contexts=JSON.parse(read('web/assets/progress-context.json'));
  for (const id of Object.keys(catalog)) assert.ok(contexts[id]?.trail?.length,id);
  assert.ok(contexts.we2.trail.some(([zh])=>zh==='武器专家'));
  assert.ok(contexts.we2.goal[0].includes('飞刀'));
  assert.ok(contexts.ga2.trail.some(([zh])=>zh==='赌徒'));
  assert.ok(contexts.hr1_rabbit.trail.some(([zh])=>zh==='狩猎请求 1'));
  assert.ok(contexts.tc13_jenny.trail.some(([zh])=>zh.includes('坟墓')));
  assert.ok(contexts['poi-tiny-church'].goal[0].includes('日记'));
  for(const key of ['tc15','tc17','d5','a2','a4','tc16']) {
    assert.ok(contexts[key].alsoIn[0].includes('陌生人任务'),key);
    assert.ok(contexts[key].alsoIn[1].includes('Stranger Missions'),key);
  }
  assert.ok(contexts.d5.alsoIn[0].includes('金光闪闪'));
  assert.equal(catalog['cigarette-quest'].group,'strangers');
  assert.ok(contexts['cigarette-quest'].goal[0].includes('十二套'));
});
