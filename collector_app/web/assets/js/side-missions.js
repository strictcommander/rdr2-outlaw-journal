(function () {
  "use strict";

  // 坐标为故事模式任务图标的原版世界坐标。剧情同处连续发生时共用一个地点。
  // https://github.com/Halen84/RDR3-Decompiled-Scripts/blob/master/1491.50/init_all_sp.c
  // 夏洛特的墓地和屋舍出自 long_update.c，三处案发现场取 beat_murder_campfire.c 中线索道具的坐标。
  // 邮局按原建筑位置标出，可贴通告的五处见
  // https://www.powerpyx.com/red-dead-redemption-2-all-hunting-request-locations/
  // https://github.com/jeanropke/RDOMap/blob/master/data/shops.json
  const missions = [
    ['a1','历史的罪孽','The Iniquities of History',[
      [1244.57,-1275.52,'罗德斯火车站外的长椅','Bench outside Rhodes station'],
      [1264.612,-404.1218,'回到康普森在罗德斯北面的营火','Return to Compson’s camp north of Rhodes']]],
    ['a2','渔夫的收获','A Fisher of Fish',[
      [337.3075,-684.5404,'吉尔码头，找杰里米·吉尔接委托','Meet Jeremy Gill on the dock at Gill Landing'],
      [341.9155,-665.392,'寄出十三条传说鱼并收到邀请后，回到吉尔的小屋','After mailing thirteen legendary fish and receiving an invitation, visit Gill’s cabin']]],
    ['a3','借贷与其他罪过','Money Lending and Other Sins',[
      [-171.1026,-25.1129,'第二章 · 马掌望台找施特劳斯','Chapter 2 · Strauss at Horseshoe Overlook'],
      [655.3615,-1234.329,'第三章 · 克莱蒙斯岬找施特劳斯','Chapter 3 · Strauss at Clemens Point'],
      [1970.765,-1872.171,'第四章 · 谢迪贝莱找施特劳斯','Chapter 4 · Strauss at Shady Belle'],
      [2327.984,1330.677,'第六章 · 河狸岩洞找施特劳斯','Chapter 6 · Strauss at Beaver Hollow']]],
    ['a4','公爵夫人与其他动物','Duchesses and Other Animals',[
      [2586.494,-1009.154,'圣丹尼斯北部的温室，找阿尔杰农领取和交付清单','Algernon’s greenhouse in northern Saint Denis for all requests']]],
    ['a5','艺术家之道','The Artist’s Way',[
      [2794.64,-1168.4,'圣丹尼斯多伊尔酒馆，初识夏尔','Meet Charles at Doyle’s Tavern in Saint Denis'],
      [2738.72,-1207.39,'第二次 · 圣丹尼斯小巷','Second encounter · Saint Denis alley'],
      [2700.241,-1187.552,'第三次 · 洛朗画廊','Third encounter · Galerie Laurent'],
      [2739.74,-1315.64,'第四次 · 护送夏尔去码头前的会合处','Fourth encounter · meet Charles before escorting him to the docks']]],
    ['a30','粉墨登场','The Smell of the Grease Paint',[
      [2945.728,526.6201,'范霍恩酒馆，找玛乔丽和伯特伦','Meet Miss Marjorie and Bertram at the Van Horn saloon'],
      [2312.786,27.78194,'在范霍恩西南的树林中寻找马格尼菲科','Look for Magnifico in the woods southwest of Van Horn']]],
    ['a31','业余爱好者的世外桃源','Arcadia for Amateurs',[
      [-1365.9,-726.54,'草莓镇东南，遇见摄影师梅森','Meet Mason southeast of Strawberry'],
      [-1651.18,628.19,'第二次 · 小溪河谷拍狼','Second encounter · wolves in Little Creek River valley'],
      [1358.591,554.5364,'第三次 · 哈特兰溢流拍马','Third encounter · horses at Heartland Overflow'],
      [2387.459,-580.6672,'第四次 · 拉格拉斯以东的沼泽','Fourth encounter · swamp east of Lagras'],
      [-231.24,226.84,'第五次 · 卡利班之座附近山崖','Fifth encounter · cliffs near Caliban’s Seat']]],
    ['a32','募捐者','Fundraiser',[
      [2504.054,-1152.946,'圣丹尼斯裁缝店附近的街角，与募捐人交谈','Speak to the fundraiser near the Saint Denis tailor']]],
    ['a33','美国梦','American Dreams',[
      [-164.3246,497.3268,'线索 · 瓦伦丁南面的铁路桥下，查看桥柱','Clue · inspect the railway bridge support south of Valentine'],
      [-1419.171,234.9226,'线索 · 华莱士车站西南，查看大岩石旁的小石头','Clue · inspect the smaller rock beside the boulder southwest of Wallace Station'],
      [1444.146,-1951.573,'线索 · 布莱斯韦特庄园以东，绕到大树背面','Clue · look behind the large tree east of Braithwaite Manor'],
      [-609.3224,521.8002,'集齐三个碎片后，进入瓦伦丁西南的幸运小屋地窖','After finding all three map pieces, enter the cellar at Lucky’s Cabin southwest of Valentine']]],
    ['a34','一个美好的夜晚','A Fine Night for It',[
      [2011.776,-504.0132,'遇过夜行人后，于夜间到拉格拉斯西北的营火与老人交谈','After encountering the Night Folk, speak to the man at the campfire northwest of Lagras at night']]],
    ['a35','他当然是英国人','He’s British, of Course',[
      [1604.317,-262.3793,'翡翠牧场以南，找翻倒的马戏团篷车；找回动物后回这里领取报酬','Meet Margaret at the overturned circus wagon south of Emerald Ranch. Return here after recovering the animals for the reward.'],
      [1015.113,159.7295,'第二段 · 在篷车西北的哈特兰寻找「斑马」','Second part · look for the “zebra” in the Heartlands northwest of the circus'],
      [1491.239,-1118.537,'第三段 · 在罗德斯东北找马戏团助手莎莉','Third part · meet Margaret’s assistant Sally northeast of Rhodes'],
      [1408.014,280.6987,'第四段 · 到翡翠牧场的牲口棚寻找狮子','Fourth part · investigate the barn at Emerald Ranch']]],
    ['a36','好心没好报','No Good Deed',[
      [1380.51,-1337.51,'罗德斯东北，在街边和陷入困境的雷诺医生交谈','Speak to Dr Renaud at the roadside in northeastern Rhodes']]],
    ['a37','噢，兄弟','Oh, Brother',[
      [-323.86,794.53,'瓦伦丁杂货店门口，遇见两兄弟','Meet the brothers outside the Valentine general store'],
      [-303.77,817.93,'第二次 · 瓦伦丁酒馆后方','Second encounter · behind the Valentine saloon'],
      [-1049.4,426.08,'第三次 · 坎伯兰瀑布','Third encounter · Cumberland Falls']]],
    ['a38','聪明的天才男孩','A Bright Bouncing Boy',[
      [2463.36,-1372.69,'圣丹尼斯西南，公园池边找德拉吉奇','Meet Dragic by the pond in southwestern Saint Denis'],
      [2517.188,2289.349,'后续 · 多佛山实验室','Later encounters · Doverhill laboratory']]],
    ['a39','知识的仁慈','The Mercies of Knowledge',[
      [2829.053,-1055.899,'圣丹尼斯东北，找贝尔教授接任务','Meet Professor Bell in northeastern Saint Denis'],
      [1226.67,-1295.04,'罗德斯车站，向车站职员打听消息','Ask the clerk at Rhodes station'],
      [2536.865,-275.3683,'蓝水沼泽的马车路线','Wagon route in Bluewater Marsh'],
      [2507.133,-1307.169,'圣丹尼斯警局，申请许可','Ask for a permit at the Saint Denis police station'],
      [1281.752,908.6993,'通缉目标的营地','The wanted man’s camp'],
      [2689.054,-1120.174,'最后一次 · 圣丹尼斯观看演示','Final encounter · demonstration in Saint Denis']]],
    ['a40','深深的羁绊','The Ties That Bind Us',[
      [1276.24,-1389.17,'罗德斯南面，铁路边找两名逃犯','Find the escaped prisoners by the railway south of Rhodes'],
      [902.15,-384.86,'后续 · 杜莓溪附近的营火','Later encounter · camp near Dewberry Creek'],
      [-2459.21,838,'最后一次 · 大谷地高脚棚屋','Final encounter · Stilt Shack in Big Valley']]],
    ['a41','帮助兄弟','Help a Brother Out',[
      [2815.65,-1222.53,'第四章 · 圣丹尼斯市场，和道金斯修士交谈','Chapter 4 · meet Brother Dorkins by the Saint Denis market'],
      [2819.028,-1110.255,'第四章后续 · 圣丹尼斯东北的教堂','Chapter 4 follow-up · church in northeastern Saint Denis'],
      [2733.148,-1248.815,'第六章后续 · 圣丹尼斯大教堂外找修女','Chapter 6 follow-up · meet the Sister outside the Saint Denis cathedral']]],
    ['a42','新手入门：理想与实用主义','Idealism and Pragmatism for Beginners',[
      [2401.393,-1071.014,'收到邀请后，夜间去圣丹尼斯市长官邸后门','After receiving the invitation, go to the rear entrance of the mayor’s mansion at night']]],
    ['a43','威拉德之息的寡妇','The Widow of Willard’s Rest',[
      [2960.95,2232.8,'威拉德之息，小屋旁的坟前找夏洛特','Meet Charlotte by the grave near the cabin at Willard’s Rest'],
      [2986.78,2189.64,'后续 · 回到夏洛特的小屋','Later visits · return to Charlotte’s cabin']]],
    ['a44','老人的智慧','The Wisdom of the Elders',[
      [2538.461,432.7961,'范霍恩以西，在铁路桥下找倒地的村民','Find the collapsed villager beneath the railway bridge west of Van Horn'],
      [2556.25,806.7,'后续 · 屠夫河村找奥比迪亚','Later encounters · meet Obediah at Butcher Creek'],
      [2397.81,609.74,'第三段 · 到屠夫河村西南的林地寻找护符','Third part · search for the charms in the woods southwest of Butcher Creek'],
      [2281.98,1198.91,'最后一段 · 废弃矿井','Final part · abandoned mine']]],
    ['a45','老兵','The Veteran',[
      [1479.436,1335.166,'奥克里夫潭西南，找靠树坐着的哈米什','Find Hamish sitting by a tree southwest of O’Creagh’s Run'],
      [1698.457,1511.371,'后续 · 回到奥克里夫潭东岸的老兵小屋','Later encounters · Veteran’s Homestead on the eastern shore']]],
    ['a46','燃烧的美国炼狱','The American Inferno, Burnt Out',[
      [-2068.575,-1063.067,'黑水镇西北的山脊，初遇伊夫林·米勒','Meet Evelyn Miller on the ridge northwest of Blackwater'],
      [-2374.59,-1594.19,'后续 · 高树地区的坦纳小屋','Later encounters · Tanner’s Reach in Tall Trees']]],
    ['a47','找遍天涯海角','To the Ends of the Earth',[
      [556.271,172.08,'哈特兰油田南侧，找草药师威廉的营地','Meet William at his camp south of the Heartlands oil fields']]],
    ['a48','真爱易逝','We Loved Once and True',[
      [-126.0832,-38.3759,'马掌望台，在亚瑟床边读玛丽的信','Read Mary’s letter by Arthur’s bed at Horseshoe Overlook'],
      [-380.78,917.269,'瓦伦丁以北的查德威克农场，和玛丽交谈','Meet Mary at Chadwick Farm north of Valentine']]],
    ['a49','火上浇油','Pouring Forth Oil',[
      [-141.5388,-57.201,'马掌望台，与约翰商量运油马车的计划','Discuss the oil wagon with John at Horseshoe Overlook'],
      [505.0512,704.0245,'第二段 · 康沃尔炼油厂的运油马车','Second part · oil wagon at Cornwall Kerosene & Tar']]],
    ['a50','真爱之路','The Course of True Love',[
      [2340.914,1359.669,'河狸岩洞营地，读佩内洛普的信','Read Penelope’s letter at Beaver Hollow'],
      [895.2736,-1866.43,'到布莱斯韦特庄园找佩内洛普','Meet Penelope at Braithwaite Manor']]],
    ['a51','曾经的梦想','Fatherhood and Other Dreams',[
      [1905.66,-1860.534,'谢迪贝莱，在亚瑟楼上的房间读玛丽的信','Read Mary’s letter in Arthur’s upstairs room at Shady Belle'],
      [2676.633,-1266.643,'圣丹尼斯大酒店，与玛丽会面','Meet Mary at the Grand Hotel in Saint Denis']]],
    ['a52','毋须宽恕','Do Not Seek Absolution',[
      [2935.405,1377.749,'安尼斯堡，初遇伊迪丝·唐斯','Meet Edith Downes in Annesburg'],
      [2956.146,1340.49,'第二次 · 在安尼斯堡找阿奇','Second encounter · speak to Archie in Annesburg']]],
    ['a53','考古学入门','Archeology for Beginners',[
      [441.702,2229.45,'瓦匹缇保留地，到落雨的帐篷交谈','Speak to Rains Fall at his tent in Wapiti']]],
    ['a54','盗亦有道','Honor, Amongst Thieves',[
      [471.1853,2226.889,'在《考古学入门》中答应帮忙后，到瓦匹缇保留地找门罗','After agreeing to help during Archeology for Beginners, meet Monroe at Wapiti']]],
    ['a55','寡妇莎迪·阿德勒','Mrs. Sadie Adler, Widow',[
      [2362.525,1308.025,'河狸岩洞营地，答应帮助莎迪','Agree to help Sadie at Beaver Hollow'],
      [-2110.199,660.5305,'后续 · 悬犬牧场外与莎迪会合','Later rendezvous · meet Sadie outside Hanging Dog Ranch']]],
    ['d2','高尚男人们与一个女人','The Noblest of Men, and a Woman',[
      [-240.2066,768.6583,'瓦伦丁基恩酒馆 · 初次向作家领取四张照片。完成四人采访和第四章的赌船任务后，回来向酒保打听卡洛威','Keane’s Saloon, Valentine · take the photographs from Levin. After interviewing all four and completing A Fine Night of Debauchery, return to ask the bartender about Calloway'],
      [-62.69012,-404.3738,'埃米特·格兰杰 · 弗拉特内克车站附近的养猪场','Emmet Granger · pig farm near Flatneck Station'],
      [-967.5845,2181.624,'弗拉科·埃尔南德斯 · 凯恩湖北岸的小屋','Flaco Hernández · cabin on Cairn Lake'],
      [1231.35,-1299.684,'比利·米德奈特 · 先问罗德斯车站职员','Billy Midnight · ask the clerk at Rhodes station'],
      [2492.992,-420.529,'黑衣美人 · 蓝水沼泽的卡诺布里克庄园','Black Belle · Canebreak Manor in Bluewater Marsh'],
      [2857.948,-1370.687,'后续 · 圣丹尼斯的豪华汽船','Later encounter · riverboat moored at Saint Denis'],
      [2907.656,1314.266,'最终任务起点 · 到安尼斯堡警局向副警长打听斯利姆·格兰特','Start of the final mission · ask the deputy at the Annesburg sheriff’s office about Slim Grant'],
      [2359.327,1592.351,'最终任务途中 · 到安尼斯堡西北的营地寻找斯利姆·格兰特','During the final mission · find Slim Grant at the outlaw camp northwest of Annesburg'],
      [2680.792,1943.437,'最终任务终点 · 把格兰特带到布兰迪万瀑布，与卡洛威会合','End of the final mission · bring Grant to Calloway at Brandywine Drop']]],
    ['tc15','信心的考验','A Test of Faith',[
      [122.7758,-185.4978,'马掌望台东南的挖掘现场，找黛博拉·麦金尼斯','Meet Deborah MacGuiness at the dig southeast of Horseshoe Overlook'],
      [197.275,985.9788,'找全恐龙骨并收到邀请后，去冷杉农庄','After finding all the bones and receiving the invitation, visit Firwood Rise']]],
    ['tc17','地质学入门','Geology for Beginners',[
      [-2178.646,-245.6886,'草莓镇西北，去弗朗西斯·辛克莱的小屋','Visit Francis Sinclair’s cabin northwest of Strawberry']]],
    ['d5','金光闪闪','All That Glitters',[
      [-586.4957,-344.5864,'平脖子车站以西的山崖，找马克西莫拿第一张地图','Meet Máximo on the bluff west of Flatneck Station for the first map'],
      [-367.073,300.103,'第二张图 · 卡利班之座，沿岩架到崖壁裂缝寻找','Map 2 · follow the ledge to the crack in the rock face at Caliban’s Seat'],
      [131.066,1828.48,'第三张图 · 科托拉清泉，在石堆中寻找','Map 3 · search the stone pile at Cotorra Springs'],
      [1619.196,1487.477,'最终宝藏 · 到奥克里夫潭的小岛，翻起石头领取两根金条','Final treasure · lift the rock on the island in O’Creagh’s Run for two gold bars']]],
    ['cigarette-quest','吸烟和其他爱好','Smoking and Other Hobbies',[
      [-343.5616,-369.2671,'平脖子车站，与菲尼亚斯·拉姆斯博顿交谈，接下香烟卡收集委托','Speak to Phineas T. Ramsbottom at Flatneck Station about cigarette cards']]],
    ['tc16','一个更好的世界，一个新朋友','A Better World, A New Friend',[
      [-178.01,627.56,'瓦伦丁邮局 · 可在墙上取第一张狩猎通告','Valentine post office · first hunting request poster'],
      [-1763.31,-385.26,'草莓镇邮局 · 可取同一张通告','Strawberry post office · alternative first poster'],
      [1226.1,-1294.85,'罗德斯邮局 · 可取同一张通告','Rhodes post office · alternative first poster'],
      [2747.62,-1397.96,'圣丹尼斯邮局 · 可取同一张通告','Saint Denis post office · alternative first poster'],
      [2984.98,569.6,'范霍恩邮局 · 可取同一张通告','Van Horn post office · alternative first poster'],
      [-1678.832,-335.5439,'尾声 · 完成五轮并收到邀请后拜访草莓镇东北的霍布斯女士','Epilogue · after all five requests and the invitation, visit Ms Hobbs northeast of Strawberry'],
      [-1638.497,-1361.436,'尾声 · 在比彻之愿农舍的壁炉台摆放松鼠标本','Epilogue · place the squirrel statue on the mantel at Beecher’s Hope']]]
  ];

  const groups = [
    {id:'strangers',name:'陌生人任务',en:'Stranger Missions'},
    {id:'story',name:'可选剧情任务',en:'Optional Story Missions'},
    {id:'camp',name:'营地物品请求',en:'Camp Item Requests'},
    {id:'activities',name:'同伴活动',en:'Companion Activities'}
  ];
  const storyIds = new Set(['a3','a41','a48','a49','a50','a51','a52','a53','a54','a55']);
  const missionIds = new Set(missions.map(entry => entry[0]));
  // 每个地点只关联发生在这里的任务登记。同处多次回访保留多条记录。
  // 海报可在任一邮局拾取，存档没有写明选了哪一家。玛丽的剧情使用独立回放记录。
  const stages = {
    a1:[[136],[137]],a2:[[41],[42]],a3:[[59],[138],[139],[140,141,142]],
    a4:[[43,44,45,46,47,48]],a5:[[77],[78],[79],[80]],a30:[[143],[144]],
    a31:[[101],[102],[103],[104],[105]],a32:[[81]],a33:[['RAILROAD'],['ROCK'],['TREE'],[135]],
    a34:[[56]],a35:[[89,93],[90],[91],[92]],a36:[[57]],a37:[[117],[118],[119]],
    a38:[[53],[54,55]],a39:[[127,131],[128],[129],[130],[132],[133]],
    a40:[[30],[33,34,35],[36]],a41:[[22],[23],[24,25]],a42:[[109,110,111]],
    a44:[[121],[122,124],[123],[125]],a45:[[147],[148,149,150]],a46:[[71],[72,73,74,75]],
    a47:[[151,152]],a48:[[97],[98]],a49:[[112],[113]],a50:[[6],[7]],a51:[[99],['replay:a51']],
    a52:[[69],[70]],a53:[['replay:a53']],a54:[[108]],a55:[[64],[65]],d2:[[26,27],[84,85],[86],[87],[88],[28],[],[],[29]],
    tc15:[[39],[40]],tc17:[[49,50]],d5:[[146],['jackHall:2'],['jackHall:3'],['jackHall:4']],'cigarette-quest':[[38]],
    tc16:[[],[],[],[],[],[51],[52]]
  };
  const data = window.RDR2VerifiedMapMarkers;
  const locations = new Map();
  const camps = new Map();
  const storyCount = Array.from(missionIds).filter(id => storyIds.has(id)).length;
  data.categories.push(
    {id:'stranger-missions',zh:'陌生人任务',en:'Stranger Missions',count:missionIds.size-storyCount},
    {id:'optional-story-missions',zh:'可选剧情任务',en:'Optional Story Missions',count:storyCount},
    {id:'gang-camps',zh:'营地请求与同伴活动',en:'Camp Requests and Activities'}
  );
  function addMarker(marker, worldX, worldY) {
    // 用原版恐龙骨与捕梦网的世界坐标和此版纸地图的同名标记标定。
    marker.x = 63.47390016704903 + 0.009156614233224924 * worldX;
    marker.y = 40.17374108013517 - 0.011802865637486514 * worldY;
    marker.navigationOnly = true;
    data.markers.push(marker);
    return marker;
  }
  for (const [id, zh, en, stops] of missions) {
    const category = storyIds.has(id) ? 'optional-story-missions' : 'stranger-missions';
    locations.set(id, stops.map(([x,y,detailZh,detailEn],index) => addMarker({
      id:'mission-'+id+'-'+(index+1), category, zh, en, subgroupId:id, subgroupZh:zh,
      subgroupEn:en, detailZh, detailEn, sourceIds:[id], missionId:id,
      phaseKeys:stages[id]?.[index] || []
    },x,y)));
  }
  // 营地活动会按同伴作息触发，图标指向可触发的营地。
  for (const [key,x,y,zh,en] of [
    ['ch2',-146.9627,-15.7764,'第二章 · 马掌望台营地','Chapter 2 · Horseshoe Overlook'],
    ['ch3',668.8008,-1233.836,'第三章 · 克莱蒙斯岬营地','Chapter 3 · Clemens Point'],
    ['ch4',1905.66,-1860.534,'第四章 · 谢迪贝莱营地','Chapter 4 · Shady Belle'],
    ['epi2',-1606.873,-1376.358,'尾声第二部分 · 比彻之愿牧场','Epilogue II · Beecher’s Hope']
  ]) {
    camps.set(key,addMarker({id:'gang-camp-'+key,category:'gang-camps',zh,en,
      detailZh:'到营地寻找对应同伴，按任务行所列条件触发。',detailEn:'Find the companion here under the conditions shown on the checklist.'},x,y));
  }
  function groupFor(id) {
    if (missionIds.has(id)) return storyIds.has(id) ? 'story' : 'strangers';
    if (id === 'a29' || id.startsWith('ca_')) return 'activities';
    if (/^a(?:6|[89]|1\d|2[0-8])$/.test(id)) return 'camp';
    return null;
  }
  function locationsFor(id, chapters) {
    if (locations.has(id)) return locations.get(id);
    if (!['camp','activities'].includes(groupFor(id))) return [];
    return chapters.map(key => camps.get(key)).filter(Boolean);
  }
  const collectionTypes = {tc15:'bones',tc17:'rocks',a2:'fish',tc16:'orders','cigarette-quest':'cards'};
  function collectionFor(id, snapshot, evidence) {
    const unit = collectionTypes[id];
    if (!unit) return null;
    if (unit === 'cards') {
      const cards = Array.from({length:144},(_,i) => snapshot?.compendium?.['cards-'+(i+1)]);
      return {unit,found:cards.every(value=>typeof value === 'boolean') ? cards.filter(Boolean).length : null,
        total:144,delivered:evidence?.mailedCardSets ?? null,deliveryTarget:12};
    }
    const rows = snapshot?.details?.collectors?.[unit];
    if (!Array.isArray(rows) || !rows.length || !rows.every(Number.isInteger)) return null;
    return {unit,found:rows.filter(v=>v>0).length,delivered:rows.filter(v=>v>=2).length,
      total:rows.length,deliveryTarget:rows.length};
  }
  function nextCollectible(id, snapshot) {
    const guides = {tc15:['db',30],tc17:['rc',10],a2:['lf',13],'cigarette-quest':['cards-',144]};
    if (!guides[id]) return null;
    const [prefix,total] = guides[id], cards = prefix === 'cards-';
    const checks = cards ? snapshot?.compendium : snapshot?.checks;
    for (let n=1;n<=total;n++) {
      const key = prefix+n;
      if (checks?.[key] === false) return cards ? 'map-'+key : key;
    }
    return null;
  }
  function progressFor(marker, state) {
    if (!marker.missionId) return null;
    const id = marker.missionId, effective = state?.effective?.checks || {};
    const whole = Object.hasOwn(effective,id) ? effective[id] : null;
    const manual = Object.hasOwn(state?.manual?.checks || {},id);
    const snapshot = state?.snapshot?.progress;
    const evidence = snapshot?.details?.mapEvidence?.missionMap;
    const collection = collectionFor(id,snapshot,evidence);
    const keys = marker.phaseKeys;
    function phaseValue(key) {
      if (typeof key === 'number') return evidence?.registrations?.[key];
      if (key.startsWith('replay:')) return snapshot?.checks?.[key.slice(7)];
      if (key.startsWith('jackHall:')) return evidence?.jackHall?.[Number(key.slice(9))-1];
      return evidence?.killerClues?.[key];
    }
    const recorded = keys.map(phaseValue);
    const count = recorded.filter(value => value === true).length;
    const known = recorded.filter(value => typeof value === 'boolean').length;
    // 普通香烟卡、骨头和岩刻可以提前发现，只有寄送、取订单或实际剧情登记能证明接了委托。
    const accepted = collection && (collection.delivered > 0 || (collection.unit === 'orders' && collection.found > 0));
    const inProgress = whole !== true && Boolean(accepted || (id === 'tc16' && evidence?.huntingPosterTaken === true)
      || (id === 'd5' && evidence?.jackHall?.[0] === true)
      || locations.get(id).some(site => site.phaseKeys.some(key => phaseValue(key) === true)));
    return {whole,manual,known,count,total:keys.length,inProgress,collection,
      posted:id==='cigarette-quest' ? evidence?.mailedCardSets : null};
  }
  const strangerMissions = missions.filter(([id]) => !storyIds.has(id)).map(([id,zh,en]) => ({id,zh,en}));
  window.RDR2SideMissions = {groups,strangerMissions,groupFor,locationsFor,progressFor,nextCollectible};
})();
