// 从应用实际使用的清单生成识别明细目录，旧快照也用同一份说明。
const fs = require('node:fs');
const path = require('node:path');
global.window = {};
require('./web/assets/js/map-markers.js');
require('./web/assets/js/side-missions.js');
const catalog = require('./web/assets/js/checklist.js')();
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname,name),'utf8'));
const source = read('data/progress_catalog.json');
const contexts = {};
const actions = {
  rc:['记录石雕位置','Record the rock carving'],db:['调查恐龙骨','Inspect the dinosaur bone'],
  dc:['检查捕梦网','Inspect the dreamcatcher'],cc:['集齐这套香烟卡','Collect this set of cigarette cards'],
  la:['猎获传说动物','Hunt the legendary animal'],lf:['钓获传说鱼','Catch the legendary fish'],
  trc:['在捕兽人处制作','Craft at the Trapper'],re:['取得强化装备','Acquire reinforced equipment'],
  tk:['取得饰品或护身符','Acquire the trinket or talisman'],st:['制作背包','Craft the satchel'],
  camp:['完成同伴的交付请求','Fulfil the companion’s request'],
  activities:['完成同伴活动','Complete the companion activity']
};
function register(item,cat,group,trail,goal) {
  const meta = source.items[item.id];
  if (!meta || meta.category !== cat.id) return;
  const name=[item.t,item.en || item.t];
  const entry={name,trail:trail.filter(pair => pair[0] && pair[0] !== item.t)};
  if (goal && goal[0]) entry.goal=goal;
  contexts[item.id]=entry;
}
for (const cat of catalog.categories) {
  const catName=[cat.name,catalog.categoryNames[cat.id]?.name || cat.name];
  for (const group of cat.groups || [{id:cat.id,items:cat.items}]) {
    const trail=[catName];
    if (group.name) trail.push([group.name,group.en || catalog.groupNames[cat.id+':'+group.id] || group.name]);
    for (const item of group.items) {
      const goal=item.id==='lf14' ? ['完成吉尔的后续剧情，在图鉴中登记传说沟鲶','Register the legendary channel catfish through Gill’s final story encounter']
        : group.id==='ex' && /^ex[1-8]$/.test(item.id) ? null
        : cat.id==='CH' ? [item.n,item.nEn || catalog.notes[item.n] || ''] : actions[group.id];
      register(item,cat,group,trail,goal);
      for (const section of item.details || []) {
        const childTrail=trail.concat([[item.t,item.en || item.t]]);
        if (section.t && section.t!==item.t) childTrail.push([section.t,section.en || section.t]);
        const childGoal=group.id==='tk' ? ['取得该制作材料，或已用于此饰品','Acquire this material or use it for this item'] : goal;
        for (const child of section.items || []) register(child,cat,group,childTrail,childGoal);
      }
    }
  }
}
for (const [id,title] of Object.entries(source.map_points_of_interest)) {
  const marker=window.RDR2VerifiedMapMarkers.markers.find(m=>m.id===id);
  contexts[id]={name:[title,marker?.en || title],trail:[['趣味探索','Exploration'],['兴趣点','Points of interest']],
    goal:['在主角的日记中画下此处','Sketch this site in the protagonist’s journal']};
}
// 保存一个正式进度编号，也保留它在陌生人清单中的任务名供识别明细检索。
const strangerGroup=catalog.categories.find(c=>c.id==='A').groups.find(g=>g.id==='strangers');
for(const item of strangerGroup.items) {
  if(source.items[item.id].category!=='A') {
    contexts[item.id].alsoIn=[strangerGroup.name+' · '+item.t,strangerGroup.en+' · '+item.en];
  }
}
contexts['cigarette-quest'].goal=['向菲尼亚斯寄出十二套香烟卡','Mail all twelve cigarette card sets to Phineas'];
const missing=Object.keys(source.items).filter(id=>!contexts[id]);
if(missing.length) throw Error('缺少清单明细 '+missing.join(', '));
const output=path.join(__dirname,'web/assets/progress-context.json');
const content=JSON.stringify(contexts,null,1)+'\n';
if(process.argv.includes('--check')) {
  if(fs.readFileSync(output,'utf8')!==content) throw Error('识别明细目录与清单不同步');
} else {
  fs.writeFileSync(output,content);
}
