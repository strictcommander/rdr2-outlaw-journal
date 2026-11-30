const assert=require("node:assert/strict");

// 在隔离的桌面窗口里临时反转手动显示值，确认识别明细只采用原始读档。
module.exports=async function checkStrangerReport(evaluate){
  const result=await evaluate("("+async function(){
    const state=window.collectorState, progress=state.snapshot.progress;
    const saved={snapshot:state.snapshot,effective:{checks:progress.checks}};
    const sites=window.RDR2VerifiedMapMarkers.markers.filter(m=>m.category==="stranger-missions");
    const ids=[...new Set(sites.map(m=>m.missionId))];
    const complete=[],ongoing=[],steps={};
    const pickups={snapshot:{progress:{compendium:Object.fromEntries(Array.from({length:144},(_,i)=>["cards-"+(i+1),true])),
      details:{collectors:{bones:[1],rocks:[1],fish:[1]},mapEvidence:{registrations:{},mailedCardSets:0}}}},effective:{checks:{}}};
    const unaccepted=["tc15","tc17","a2","cigarette-quest"].every(id=>
      !window.RDR2SideMissions.progressFor(sites.find(m=>m.missionId===id),pickups).inProgress);
    for(const id of ids){
      const locations=sites.filter(m=>m.missionId===id);
      const phases=locations.map(m=>window.RDR2SideMissions.progressFor(m,saved));
      const first=phases[0];
      if(first.whole===true)complete.push(id);
      else if(first.inProgress){
        ongoing.push(id);
        steps[id]=locations.filter((site,i)=>phases[i].count>0).map(site=>site.id);
      }
    }
    const effective=state.effective.checks;
    state.effective.checks={...effective,...Object.fromEntries(ids.map(id=>[id,!complete.includes(id)]))};
    try{
      document.querySelector(".co-nav button:last-child").click();
      for(let i=0;i<80 && !document.querySelector("dialog:modal .co-stranger-missions");i++)
        await new Promise(r=>setTimeout(r,25));
      const panel=document.querySelector("dialog:modal .co-stranger-missions");
      if(!panel)throw Error("识别明细没有陌生人任务");
      const closed=!panel.open;
      panel.querySelector("summary").click();
      const group=type=>Array.from(panel.querySelectorAll('[data-mission-group="'+type+'"] [data-mission]'),li=>li.dataset.mission);
      const rows=Array.from(panel.querySelectorAll('[data-mission-group="ongoing"] [data-mission]'));
      return {closed,opened:panel.open,unaccepted,complete,ongoing,actualComplete:group("completed"),actualOngoing:group("ongoing"),
        completeCompact:!panel.querySelector('[data-mission-group="completed"] [data-site]'),
        stepsMatch:rows.every(row=>Array.from(row.querySelectorAll("[data-site]"),li=>li.dataset.site).join()===steps[row.dataset.mission].join()),
        detailed:rows.every(row=>row.querySelector(".co-stranger-counts,[data-site]")),
        collectionCounts:rows.every(row=>{
          const site=sites.find(m=>m.missionId===row.dataset.mission);
          const counts=window.RDR2SideMissions.progressFor(site,saved).collection;
          if(!counts)return true;
          const label=row.querySelector(".co-stranger-counts")?.textContent || "";
          return (counts.found==null || label.includes(counts.found+" / "+counts.total)) &&
            (counts.delivered==null || label.includes(counts.delivered+" / "+counts.deliveryTarget));
        }),
        notes:Object.fromEntries(rows.map(row=>[row.dataset.mission,row.textContent]))};
    }finally{
      state.effective.checks=effective;
      document.querySelector("dialog:modal .co-close")?.click();
    }
  }.toString()+")()");
  assert.ok(result.closed && result.opened);
  assert.deepEqual(result.actualComplete,result.complete);
  assert.deepEqual(result.actualOngoing,result.ongoing);
  assert.ok(result.completeCompact && result.stepsMatch && result.detailed && result.unaccepted && result.collectionCounts);
  return {completed:result.complete,ongoing:result.ongoing,notes:result.notes};
};
