(() => {
  "use strict";
  // 对照本项目底图上的道路、水系和地名，为文字攻略中另列的搜索范围取一个参照点。
  // 编号沿用故事图鉴；坐标为底图宽、高的百分比，区域标记与原攻略准星独立。
  const areas = [
    [[1,2,17,37,38],86.1,44.1,"蓝水沼泽东南部沿河的泥岸和浅水。","The muddy shore and shallows in southeastern Bluewater Marsh."],
    [[3,29,30,68],15.4,69.4,"缺口山脊北部，风滚草镇往北通向铁路的荒地。","Northern Gaptooth Ridge, in the scrub between Tumbleweed and the railway."],
    [[6,62],47.3,31.0,"大山谷沃森小屋以北，沿林缘寻找。","At the woodland edge north of Watson’s Cabin in Big Valley."],
    [[7],73.7,19.2,"东灰熊山区，沿奥克里夫潭以西的山林搜索。","In Grizzlies East, in the hills west of O’Creagh’s Run."],
    [[8],41.1,44.9,"草莓镇以西的欧万吉拉湖南岸，沿水线寻找。","Along the southern shore of Owanjila, west of Strawberry."],
    [[9,55],53.3,36.8,"从华莱士车站向东南走到达科他河，查看河心岩石。","The exposed rocks in the Dakota River southeast of Wallace Station."],
    [[10],84.9,41.3,"蓝水沼泽北端，沿湿地与开阔疏林的交界搜索。","The edge of the open woods at the northern end of Bluewater Marsh."],
    [[11,12],61.5,39.4,"瓦伦丁以南，马掌望台营地周围的林缘。","Woodland around Horseshoe Overlook, south of Valentine."],
    [[11],73.1,45.4,"莱莫恩西北，露莓溪通往斯嘉丽草甸一侧的草地。","The grassland near Dewberry Creek in northwestern Lemoyne."],
    [[12],51.3,11.8,"犁刀村外围，沿雪地道路检查两旁的林地。","The woodland along the snowy road outside Colter."],
    [[18],57.0,34.5,"瓦伦丁西面的达科他河，查看河心露出水面的石滩。","The rocks above the water in the Dakota River west of Valentine."],
    [[20,62],52.2,33.2,"华莱士车站东北，铁路线北侧山脚的林间空地。","The woodland clearing northeast of Wallace Station, north of the railway."],
    [[20],48.7,74.5,"盗贼领地以南，在曼特卡瀑布上游沿河岸观察。","Above Manteca Falls, on the river south of Thieves’ Landing."],
    [[23,25],61.5,40.0,"第二章的马掌望台，查看营地内养鸡的位置。","The chicken area at Horseshoe Overlook while the gang camps there in Chapter 2."],
    [[27],46.9,70.1,"静水溪以南的铁路线弯道，查看草地上起飞的鸟群。","Grassland by the railway loop south of Stillwater Creek."],
    [[29],24.3,67.2,"仙人掌清泉西侧，响尾蛇谷以南，观察荒地上空。","Over the scrub south of Rattlesnake Hollow in Cholla Springs."],
    [[30],40.4,41.8,"欧万吉拉湖北面，沿林道进入黑骨森林。","The forest road north of Owanjila towards Black Bone Forest."],
    [[32],75.9,66.0,"鲶鱼杰克逊家以东，沿熨斗湖与拉纳赫奇河相接的岸边找。","On the shore east of Catfish Jacksons, near the mouth of the Lannahechee."],
    [[34,83],73.1,32.9,"哈特兰溢流地西北，在铁路两侧的开阔草原搜索。","The grassland beside the railway northwest of Heartland Overflow."],
    [[35],67.45,53.72,"克莱蒙斯岬以西，有沉船的大岛北岸沙地。","The sandy north shore of the shipwreck island west of Clemens Point."],
    [[35],64.9,56.9,"瓜玛阿瓜斯杜尔塞斯西侧的海滩，沿水线找陆蟹。","Search the beach west of Aguasdulces along the waterline.","guarma"],
    [[74],76.2,65.1,"瓜玛阿瓜斯杜尔塞斯南边，沿毒蛇溪两岸找绿鬣蜥。","The banks of Arroyo de la Víbora south of Aguasdulces on Guarma.","guarma"],
    [[39],75.3,60.6,"罗兹以南，博尔格林地到布雷思韦特庄园东北的开阔田地。","The open fields from Bolger Glade towards the northeastern side of Braithwaite Manor."],
    [[45],90.3,34.5,"范霍恩的临水码头，在黑市商人门外找。","On the waterfront outside the fence at Van Horn."],
    [[52],76.4,36.8,"翡翠牧场，查看农舍旁的牲口栏。","At the pens beside the houses at Emerald Ranch."],
    [[53,54],75.4,33.5,"翡翠牧场西北，哈特兰溢流地东侧的池塘水面。","The pond on the east side of Heartland Overflow, northwest of Emerald Ranch."],
    [[56],52.65,35.7,"坎伯兰瀑布下游，达科他河西岸的岩壁。","The rocky west bank of the Dakota River below Cumberland Falls."],
    [[56,69],66.7,36.1,"瓦伦丁东南的双柱隘口，查看公路两边的岩柱顶部。","The rock pillars beside the road through Twin Stack Pass, southeast of Valentine."],
    [[58],83.7,47.3,"拉格拉斯旁的大沼泽，在湖中的小岛和浅水处找。","The islets and shallows of the wetland beside Lagras."],
    [[60,61],40.9,31.2,"大山谷西北，小溪河上游北岸与叉角羚牧场以北的开阔地。","The open ground north of Pronghorn Ranch along the upper Little Creek River in northwestern Big Valley."],
    [[63],47.0,44.9,"草莓镇外围，沿镇外的林道寻找。","The forest tracks just outside Strawberry."],
    [[63],88.7,20.5,"安尼斯堡以北，通往罗阿诺克山谷的林地。","The woods north of Annesburg towards Roanoke Valley."],
    [[65,73],29.0,66.9,"犰狳镇北侧，通往新奥斯汀北界铁路线的沙地和山脊。","The sandy ridges north of Armadillo, south of the railway at the state boundary."],
    [[67],74.5,34.1,"翡翠牧场西北，在哈特兰溢流地池塘南岸和旁边的草地查看。","The southern shore of Heartland Overflow and the adjoining grass near Emerald Ranch."],
    [[70],87.1,18.0,"安尼斯堡以北的卡马萨河，查看河中凸出的石头。","The exposed rocks in the Kamassa River north of Annesburg."],
    [[71,72],89.2,49.4,"圣丹尼斯东北海岸，沿铁路向北查看两边的小岛和岛北浅滩。","The coastal islets beside the railway and the shallows just north of them, northeast of Saint Denis."],
    [[79],52.0,9.1,"沿犁刀村道路向北，到道路尽头朝东观察岩坡。","At the north end of the road out of Colter, look east towards the rocky slope."],
    [[83],55.4,42.8,"达科他河南段，沿巴德横渡上游查看露出水面的河石。","Exposed rocks on the lower Dakota River upstream from Bard’s Crossing."],
    [[87],67.45,53.72,"熨斗湖东部的大岛，夜间查看岛上小湾内的沉船。","Inspect the shipwreck in the inlet on the large eastern island of Flat Iron Lake at night."]
  ];

  const map = window.RDR2MapData;
  const catalog = window.RDR2AnimalCatalog;
  // 地标点来自故事地图的建筑、车站、水体和道路标注。按原版世界坐标的比例
  // 计算图钉到地标的实际平面距离和方位；不以地标反推动物的分布。
  const landmarks = [
    [51.48,11.69,"犁刀村","Colter"],[54.5,14.3,"凯恩湖","Cairn Lake"],[47.1,19.7,"伊莎贝拉湖","Lake Isabella"],
    [54.4,21.4,"巴罗泻湖","Barrow Lagoon"],[49.3,24.1,"哈根山","Mount Hagen"],[53.5,31.2,"香蒲池","Cattail Pond"],
    [61.8,21.6,"科托拉温泉","Cotorra Springs"],[67.87,14.55,"瓦皮提保留地","Wapiti Reservation"],
    [68.6,20.2,"巴克斯车站","Bacchus Station"],[67.4,22.6,"华莱士堡","Fort Wallace"],
    [78.2,23.3,"奥克里夫潭","O’Creagh’s Run"],[75.0,26.6,"月石池","Moonstone Pond"],[85.9,13.6,"白兰地瀑布","Brandywine Drop"],
    [89.4,13.1,"威拉德之息","Willard’s Rest"],[90.28,24.9,"安尼斯堡","Annesburg"],[84.74,23.70,"河狸岩洞","Beaver Hollow"],
    [85.3,29.0,"极乐池","Elysian Pool"],[87.46,31.3,"屠夫溪","Butcher Creek"],[90.03,32.69,"范霍恩","Van Horn"],
    [85.8,38.6,"范霍恩以西的卡马萨河弯","the Kamassa bend west of Van Horn"],[89.65,43.70,"铜头湾","Copperhead Landing"],
    [86.58,45.39,"甘蔗庄园","Canebreak Manor"],[82.67,47.04,"拉格拉斯","Lagras"],[84.8,49.3,"拉凯","Lakay"],
    [80.26,48.06,"麦科姆之末","Macomb’s End"],[81.35,50.79,"哈根果园","Hagen Orchards"],[87.9,57.46,"圣丹尼斯车站","Saint Denis station"],
    [83.22,61.13,"克劳达德威利小屋","Crawdad Willies"],[80.98,62.9,"谢迪贝莱","Shady Belle"],
    [77.1,60.9,"博尔格林地","Bolger Glade"],[73.1,62.4,"布雷思韦特庄园","Braithwaite Manor"],
    [74.88,55.42,"罗兹","Rhodes"],[76.54,50.69,"山丘避风牧场","Hill Haven Ranch"],[75.3,51.4,"马托克池塘","Mattock Pond"],
    [69.63,54.15,"克莱蒙斯岬","Clemens Point"],[67.45,53.72,"熨斗湖沉船岛","the Flat Iron Lake shipwreck island"],
    [74.9,65.6,"鲶鱼杰克逊家","Catfish Jacksons"],[76.43,36.97,"翡翠牧场","Emerald Ranch"],[77.33,35.03,"翡翠车站","Emerald Station"],
    [74.6,33.0,"哈特兰溢流地","Heartland Overflow"],[70.59,30.54,"卡莫迪农庄","Carmody Dell"],
    [71.93,36.93,"拉内德草屋","Larned Sod"],[66.7,40.01,"废弃油井","the abandoned oil derrick"],[66.7,36.1,"双柱隘口","Twin Stack Pass"],
    [61.74,32.63,"瓦伦丁车站","Valentine station"],[63.51,26.16,"六点木屋","Six Point Cabin"],[61.54,40.02,"马掌望台","Horseshoe Overlook"],
    [60.13,42.26,"林帕尼废镇","Limpany"],[60.47,44.52,"弗拉特内克车站","Flatneck Station"],[57.1,46.45,"巴德横渡铁路桥","Bard’s Crossing"],
    [58.11,40.11,"彩绘天空牧场","Painted Sky"],[53.8,34.6,"坎伯兰瀑布","Cumberland Falls"],[50.7,35.0,"华莱士车站","Wallace Station"],
    [47.4,32.27,"沃森小屋","Watson’s Cabin"],[44.1,31.14,"悬犬牧场","Hanging Dog Ranch"],[40.35,34.36,"叉角羚牧场","Pronghorn Ranch"],
    [40.9,44.2,"欧万吉拉湖","Owanjila"],[47.53,45.13,"草莓镇","Strawberry"],[53.0,47.2,"里格斯车站","Riggs Station"],
    [47.7,56.26,"比彻之愿","Beecher’s Hope"],[56.64,54.93,"黑水镇","Blackwater"],[45.46,59.22,"曼萨尼塔哨站","Manzanita Post"],
    [39.29,56.42,"极光盆地","Aurora Basin"],[49.6,67.4,"盗贼领地","Thieves’ Landing"],[47.21,68.31,"静水溪小屋","Stillwater Cabin"],
    [40.54,69.06,"麦克法兰牧场","MacFarlane’s Ranch"],[29.32,71.24,"犰狳镇","Armadillo"],[27.1,64.88,"双子岩","Twin Rocks"],
    [24.3,66.12,"响尾蛇谷","Rattlesnake Hollow"],[22.92,68.51,"普莱曾斯小屋","Pleasance House"],[24.84,81.06,"默瑟堡","Fort Mercer"],
    [32.8,78.3,"唐胡里奥湖","Lake Don Julio"],[15.91,65.7,"拉思凯勒岔路","Rathskeller Fork"],[13.6,75.02,"风滚草镇","Tumbleweed"],
    [13.12,83.15,"所罗门之愚","Solomon’s Folly"],[16.7,81.6,"本尼迪克特角","Benedict Point"]
  ];
  const directions = [["东","east"],["东北","northeast"],["北","north"],["西北","northwest"],["西","west"],["西南","southwest"],["南","south"],["东南","southeast"]];
  function describePoint(pin) {
    let nearest, range=Infinity, bearing;
    for (const place of landmarks) {
      const east=(pin.x-place[0])/0.009156614233224924, north=(place[1]-pin.y)/0.011802865637486514;
      const distance=Math.hypot(east,north);
      if (distance < range) {
        nearest=place; range=distance;
        bearing=directions[(8+Math.round(Math.atan2(north,east)/(Math.PI/4)))%8];
      }
    }
    const meters=Math.round(range/10)*10;
    if (meters<30) return [nearest[2]+"附近。","Near "+nearest[3]+".",nearest];
    return [nearest[2]+bearing[0]+"方约"+meters+"米。","About "+meters+" m "+bearing[1]+" of "+nearest[3]+".",nearest];
  }
  const pins=new Map(map.markers.map(pin=>[pin.id,pin]));
  for (const plant of window.RDR2PlantCatalog) {
    for (const point of plant.points) {
      const pin=pins.get(point.id), [zh,en]=describePoint(pin);
      pin.detailZh=(pin.detailZh ? pin.detailZh+"。 " : "")+zh;
      pin.detailEn=(pin.detailEn ? pin.detailEn+". " : "")+en;
    }
  }
  for (const animal of catalog) {
    for (const id of animal.markerIds) {
      const pin=pins.get(id);
      if (pin.region==="guarma") {
        const place=window.RDR2SpeciesHabitats[animal.id];
        if (animal.id==="animals-136") {
          pin.detailZh="瓜玛毒蛇溪南岸，“DE”字样南边的林地。";
          pin.detailEn="Woodland south of the DE lettering on the southern bank of Arroyo de la Víbora.";
        } else {pin.detailZh=place.zh;pin.detailEn=place.en;}
      } else {
        const [zh,en,near]=describePoint(pin);
        const guide=window.RDR2SpeciesHabitats[animal.id];
        if (pin.guideImage && !guide.zh.includes(near[2])) {
          guide.zh+=" 攻略图标在"+near[2]+"一带。";
          guide.en+=" The guide map shows the area around "+near[3]+".";
        }
        if (id.startsWith("species-site-")) {
          pin.detailZh=pin.detailZh.replace(" 标记为参照地标。","")+" "+zh;
          pin.detailEn=pin.detailEn.replace(" Marker shows the reference landmark.","")+" "+en;
        } else if (id!=="powerpyx-species-5") {
          pin.detailZh=zh; pin.detailEn=en;
        }
      }
    }
  }
  for (const [numbers,x,y,zh,en,region] of areas.concat(window.RDR2AnimalAreasEast)) {
    for (const number of numbers) {
      const animal = catalog[number-1];
      const id = "animal-area-"+number+"-"+(region || "mainland")+"-"+x+"-"+y;
      animal.markerIds.push(id);
      map.markers.push({id,x,y,region,category:"species-habitats",subgroupId:animal.id,habitat:true,
        navigationOnly:true,sourceIds:[],zh:animal.zh,en:animal.en,
        detailZh:"活动范围附近 · "+zh,detailEn:"Search area · "+en});
    }
  }
})();
