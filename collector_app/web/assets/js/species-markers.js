(() => {
  "use strict";
  const catalog = new Map(window.RDR2AnimalCatalog.map(animal => [animal.id, animal]));
  const map = window.RDR2MapData;
  const source = "https://github.com/Victor-Jnr/rdr2-complete-guide/blob/main/src/data/mapMarkers.json";

  // 物种对应按同一项目的 src/data/speciesIcons.json，只收录能分清具体物种的图标。
  // “Red Boa”和“Ferdelance Snake”的点落在与故事栖息地不符的本土地区；“Elk Tule”与图鉴亚种不符。
  const existingIcons = {
    "Armadillo": "animals-3",
    "Badger": "animals-4",
    "Band Pigeon": "animals-103",
    "Beaver": "animals-8",
    "Bighornram Ram Rocky": "animals-117",
    "Bison": "animals-13",
    "Black Bear": "animals-6",
    "Black Squirrel": "animals-151",
    "Blacktailed Rattlesnake": "animals-137",
    "Bluejay": "animals-9",
    "Boar": "animals-10",
    "Buck": "animals-11",
    "Californian Condor": "animals-29",
    "Cardinal": "animals-18",
    "Cedar Wax Wing": "animals-20",
    "Cotton Mouth Snake": "animals-142",
    "Cougar": "animals-30",
    "Coyote": "animals-34",
    "Crow": "animals-39",
    "Deer": "animals-12",
    "Desert Big Horn Ram": "animals-115",
    "Diamond Snake": "animals-135",
    "Duck Mallard": "animals-53",
    "Duck Pekin": "animals-54",
    "Eagle Bald Photo": "animals-55",
    "Eastern Turkey Vulture": "animals-157",
    "Fox Grey": "animals-63",
    "Golden Eagle": "animals-56",
    "Goose": "animals-67",
    "Gray Squirrel": "animals-150",
    "Great Horned Owl": "animals-87",
    "Grizzly": "animals-7",
    "Hawk Redtailed": "animals-69",
    "Hawk Roughlegged": "animals-70",
    "Loon Common": "animals-76",
    "Loon Pacific": "animals-77",
    "Loon Yellowbilled": "animals-78",
    "Moose Western Bull": "animals-79",
    "Oriole Baltimore": "animals-83",
    "Oriole Hooded": "animals-84",
    "Owl Californian": "animals-85",
    "Owl Coastal": "animals-86",
    "Panther": "animals-90",
    "Panther Florida": "animals-91",
    "Peccary": "animals-75",
    "Pheasant Chinese": "animals-99",
    "Pheasant Ringneck": "animals-98",
    "Possum": "animals-105",
    "Quail": "animals-112",
    "Rabbit": "animals-119",
    "Racoon": "animals-120",
    "Raven": "animals-123",
    "Red Fox": "animals-62",
    "Red Squirrel": "animals-149",
    "Robin": "animals-125",
    "Seagull Herring": "animals-127",
    "Seagull Laughing": "animals-128",
    "Seagull Ring": "animals-129",
    "Skunk": "animals-131",
    "Songbird Scarlet": "animals-144",
    "Songbird Western": "animals-145",
    "Sparrow Eurasian": "animals-146",
    "Sparrow Golden": "animals-148",
    "Timber Wolf": "animals-160",
    "Western Moose": "animals-80",
    "Western Turkey Vulture": "animals-158",
    "Wolf Gray": "animals-159",
    "Woodpecker Pileated": "animals-162",
    "Woodpecker Red": "animals-161",
  };
  // 在生成后的标记上匹配来源图标，沿用其固定编号。
  const legendByMaterial = new Map([...catalog.values()]
    .filter(animal => animal.legendary).map(animal => [animal.materialId, animal]));
  for (const marker of map.markers) {
    if (marker.category !== "hunting-habitats") continue;
    const legendary = legendByMaterial.get(marker.subgroupId);
    if (legendary) {
      legendary.markerIds.push(marker.id);
      continue;
    }
    if (marker.sourceUrl !== source) continue;
    const tag = marker.detailEn.split(" · compendium habitat icon.")[0];
    if (existingIcons[tag]) catalog.get(existingIcons[tag]).markerIds.push(marker.id);
  }

  // 新增点保留上游图标名和编号。后两列为当前底图自左上角起算的百分比。
  // 从已有匹配点恢复同一仿射变换，隔项留出的 248 个点每轴差异均小于 0.00001 个百分点。
  const pointsBySpecies = [
    ["animals-5", "animal-bat", [[33, 84.70295, 28.2066]]],
    ["animals-27", "animal-prairie-chicken", [[346, 62.72332, 38.1237]]],
    ["animals-35", "animal-crab", [[140, 67.41728, 57.12113]]],
    ["animals-37", "animal-whooping-crane", [[540, 78.12001, 51.13733], [541, 81.97647, 63.73032], [542, 83.70114, 47.35587], [543, 84.89498, 52.36212], [544, 84.9848, 32.37292]]],
    ["animals-58", "animal-egret-little", [[228, 78.89433, 50.0342], [229, 84.21769, 45.84025], [230, 89.25294, 50.47475]]],
    ["animals-59", "animal-egret-snowy", [[233, 88.31083, 45.71516]]],
    ["animals-71", "animal-blue-heron", [[66, 81.32102, 61.96878], [67, 85.31136, 51.49514], [68, 86.14354, 47.28666], [69, 88.73757, 48.38987], [70, 71.29723, 62.18231]]],
    ["animals-72", "animal-tricolour-heron", [[524, 78.54754, 52.96317], [525, 80.1791, 53.19585]]],
    ["animals-92", "animal-parakeet", [[323, 82.20781, 49.46184], [324, 84.37184, 50.21239], [325, 85.1676, 48.8557], [326, 86.33112, 46.27279]]],
    ["animals-96", "animal-pelican-white", [[338, 89.77101, 43.10769], [339, 71.77759, 59.42865]]],
    ["animals-97", "animal-pelican-brown", [[334, 52.38778, 63.73117], [335, 56.7192, 54.12893], [336, 89.20588, 57.74711], [337, 89.68599, 28.76398]]],
    ["animals-116", "animal-desert-big-horn-sheep", [[196, 35.14965, 70.2039], [197, 18.86347, 72.932], [198, 16.35998, 88.5419]]],
    ["animals-118", "animal-bighornram-sheep-rocky", [[44, 51.02352, 29.94785], [45, 50.57135, 25.78778], [46, 63.05363, 28.87673]]],
    ["animals-126", "animal-spoonbill", [[519, 78.99207, 52.42669], [520, 81.10675, 47.20146], [521, 85.55343, 49.6681], [522, 90.22404, 42.29301]]],
    ["animals-156", "animal-snapping-turtle", [[488, 79.90234, 48.44642], [489, 81.78413, 53.74702], [490, 82.49875, 63.08106], [491, 82.58464, 59.49753], [492, 82.87055, 46.50819], [493, 85.63871, 46.19687], [494, 86.42527, 43.39077]]],
  ];
  map.categories.push({id: "species-habitats", zh: "动物图鉴 · 栖息地", en: "Animal compendium · habitats"});
  for (const [species, icon, points] of pointsBySpecies) {
    const animal = catalog.get(species);
    points.forEach(([number, x, y], index) => {
      const id = "marker-jr-habitat-" + icon + "-" + number;
      animal.markerIds.push(id);
      map.markers.push({
        id, category: "species-habitats", subgroupId: species, subgroupZh: animal.zh, subgroupEn: animal.en,
        zh: animal.zh + " · 栖息地 " + (index + 1), en: animal.en + " · habitat " + (index + 1),
        detailZh: animal.zh + "的游戏地图栖息地图标，动物在周边活动。",
        detailEn: "In-game habitat icon for " + animal.en + ". Look for the animal in the surrounding area.",
        sourceUrl: source, sourceIds: [], habitat: true, x, y,
      });
    });
  }

  // 首列沿用旧版图钉编号，坐标按攻略指向的岸边、林地、房屋或围栏逐项标注。
  const fieldSites = [
    ["label-hideout-hanging-dog-ranch", [
      [14, 43.03, 31.72, "吊犬牧场西侧牛群中的公牛。", "West side of Hanging Dog Ranch, among the cattle."],
    ]],
    ["label-homestead-carmody-dell", [
      [15, 70.32, 30.23, "卡莫迪畜舍的大牛栏。", "Carmody Dell, in the large cattle pen."],
      [52, 70.32, 30.23, "卡莫迪畜舍与牛同栏的驴。", "Look in the pen with the cows at Carmody Dell."],
    ]],
    ["label-landmark-hill-haven-ranch", [
      [16, 76.15, 50.29, "罗兹镇以北，山丘避风港牧场的牛栏。", "Cattle pen at Hill Haven Ranch north of Rhodes."],
      [33, 76.15, 50.29, "山丘避风港牧场的牛群。", "Among the cattle at Hill Haven Ranch."],
    ]],
    ["label-landmark-copperhead-landing", [
      [17, 89.6481, 43.69671, "铜斑蛇登陆点小屋周边岸线。", "Along the shore near the shack at Copperhead Landing."],
    ]],
    ["shop-emr-fence", [
      [19, 76.65, 35.83, "翡翠牧场北端的住宅庭院。", "The residential yard at the northern end of Emerald Ranch."],
      [21, 76.07, 37.05, "翡翠牧场西南角鸡栏。", "Chicken coop in the southwest corner of Emerald Ranch."],
      [23, 76.07, 37.05, "翡翠牧场西南角鸡栏。", "Southwest chicken coop at Emerald Ranch."],
      [24, 76.07, 37.05, "翡翠牧场西南角鸡栏，公鸡品种可能变化。", "Southwest coop at Emerald Ranch. Check the rooster’s breed."],
      [25, 76.07, 37.05, "翡翠牧场西南角鸡栏。", "Southwest chicken coop at Emerald Ranch."],
      [26, 76.07, 37.05, "翡翠牧场西南角鸡栏，留意公鸡品种。", "Southwest chicken coop at Emerald Ranch. Look for the Leghorn rooster."],
      [41, 76.72, 35.99, "翡翠牧场东侧，检查围栏和东北角房屋。", "Check the fences and houses on the east side of Emerald Ranch.", "Australian Shepard"],
      [42, 76.84, 36.49, "白天查看翡翠牧场东侧住宅门外的草地。", "During the day, check outside the house on the east side of Emerald Ranch."],
      [66, 76.07, 37.05, "翡翠牧场西南角与家禽相邻的小栏。", "Small pen with chickens in the southwest corner of Emerald Ranch."],
      [88, 76.27, 36.27, "翡翠牧场中部的大牛栏。", "Among the cattle in the large pen near the center of Emerald Ranch."],
      [130, 76.18, 36.9, "翡翠牧场西南羊栏。", "Sheep pen in the southwest corner of Emerald Ranch."],
    ]],
    ["fasttravel-macfarlanes", [
      [22, 41.22, 68.91, "麦克法兰牧场西南端鸡舍旁。", "Beside the chicken coops at the southwest end of MacFarlane’s Ranch."],
      [48, 41.77, 68.48, "麦克法兰牧场中央，留意四处走动的犬只。", "Around the center of MacFarlane’s Ranch."],
    ]],
    ["label-hideout-beaver-hollow", [
      [28, 84.2, 22.75, "河狸岩洞西北方的树林。", "In woodland northwest of Beaver Hollow."],
    ]],
    ["label-homestead-painted-sky", [
      [31, 53.76, 40.77, "从彩绘天空牧场沿达科他河往西，检查河流转向北方前的浅滩。", "Follow the Dakota River west from Painted Sky. Check the islets before the river turns north."],
    ]],
    ["label-hideout-shady-belle", [
      [32, 81.14, 63.94, "谢迪贝莱东南的岸边水中。", "In the water along the shore southeast of Shady Belle."],
    ]],
    ["label-shack-crawdad-willies", [
      [36, 82.25, 60.93, "小龙虾威利小屋一带，在交叉路东边小岛找虾洞。", "Around Crawdad Willies, check the island east of the road junction for crayfish holes."],
    ]],
    ["shop-rho-butcher", [
      [40, 75.34614, 55.24903, "罗兹镇西北的肉铺门外。", "Outside the butcher’s shop in northwestern Rhodes."],
    ]],
    ["fasttravel-valentine", [
      [43, 61.25, 31.35, "瓦伦丁镇东侧，酒馆对面的住宅门口。", "Look by the house opposite the saloon in eastern Valentine."],
      [101, 60.98, 32.51, "瓦伦丁镇南入口附近，标有 PIGS 的建筑南侧猪栏。", "South pen by the building marked PIGS near Valentine’s southern entrance."],
      [102, 60.98, 32.51, "瓦伦丁镇南入口附近，标有 PIGS 的建筑南侧猪栏。", "South pen by the building marked PIGS near Valentine’s southern entrance."],
    ]],
    ["label-homestead-larned-sod", [
      [44, 71.92989, 36.92849, "拉恩德草地农舍外的羊群旁。", "Field outside Larned Sod, near the goats."],
    ]],
    ["shop-rho-fence", [
      [45, 75.54416, 53.65201, "罗兹镇北边黑市商人旁的小营地。", "Small camp at the fence north of Rhodes."],
    ]],
    ["local:map-cards-32", [
      [46, 60.36, 44.48, "弗拉特内克车站西侧的草地或门廊。", "Check the grass and porch on the west side of Flatneck Station."],
      [106, 59.45, 45.18, "弗拉特内克车站西南方的空地。", "Open grassland southwest of Flatneck Station."],
      [107, 59.45, 45.18, "弗拉特内克车站西南方的开阔草地。", "Open grassland southwest of Flatneck Station."],
    ]],
    ["fasttravel-manzanita", [
      [47, 45.27, 59.34, "曼扎尼塔哨所主屋门廊。", "Porch of the main house at Manzanita Post."],
    ]],
    ["fasttravel-rhodes", [
      [49, 76.41, 56.52, "罗兹镇东南角带凉亭的大宅。", "The house with a gazebo in the southeast corner of Rhodes."],
    ]],
    ["fasttravel-armadillo", [
      [50, 29.61, 70.83, "犰狳镇中心的街道和小巷。", "Streets and alleys around central Armadillo."],
      [68, 29, 66.9, "犰狳镇以北，东西走向的道路北边山脊。", "On the ridge above the east–west road north of Armadillo."],
      [110, 26.5, 70.35, "犰狳镇西侧的乔拉泉草地。", "Grassland just west of Armadillo in eastern Cholla Springs."],
      [122, 29.61, 70.83, "犰狳镇内也可找褐鼠。", "Look for brown rats around Armadillo."],
    ]],
    ["label-settlement-beechers-hope", [
      [51, 47.6954, 56.25529, "尾声第二部分，在比彻之愿牧场寻找鲁弗斯。", "Beecher’s Hope during Epilogue Part II."],
    ]],
    ["fasttravel-lagras", [
      [57, 84.04, 47.43, "拉格拉斯沼泽中央小岛，留意混群中的棕颈白鹭。", "Check the islands in the swamp at Lagras for reddish egrets."],
      [141, 83.72, 48.72, "拉格拉斯和拉凯之间的大沼泽，沿南岸水面寻找。", "Water along the south shore of the swamp beside Lagras and Lakay."],
    ]],
    ["label-special-settlement-pronghorn-ranch", [
      [61, 40.48, 32.79, "叉角羚牧场北边道路附近的草地。", "Grazing ground around the road just north of Pronghorn Ranch."],
    ]],
    ["label-landmark-guthrie-farm", [
      [81, 73.76, 35.02, "格思里农场南端的围栏。", "Fenced enclosure on the south side of Guthrie Farm."],
      [89, 73.76, 35.02, "格思里农场南部小屋旁的围栏。", "Fenced area by the small building at southern Guthrie Farm."],
    ]],
    ["label-shack-grangers-hoggery", [
      [100, 63.13477, 44.61431, "格兰杰养猪场的猪圈。", "Pig pen at Emmet Granger’s Hoggery."],
    ]],
    ["label-hideout-solomons-folly", [
      [108, 13.47, 84.1, "所罗门的愚行以南的草地。", "Grazing area south of Solomon’s Folly."],
      [109, 13.47, 84.1, "所罗门的愚行南边，铁路以北的空地。", "Open ground between Solomon’s Folly and the railway to its south."],
    ]],
    ["label-shack-aurora-basin", [
      [113, 40.51, 54.89, "极光盆地东北，沿道路以北的山坡寻找公羊。", "Hills northeast of Aurora Basin, above the road in Tall Trees."],
      [114, 40.51, 54.89, "极光盆地东北，高树地区道路以北的山坡。", "Hills north of the road in Tall Trees, northeast of Aurora Basin."],
    ]],
    ["label-discoverabletext-burned-settlement", [
      [121, 59.89, 41.78, "利姆帕尼废镇西北角烧毁酒馆的房屋内。", "Inside the ruined saloon in the northwest corner of Limpany."],
    ]],
    ["label-landmark-stillwater-cabin", [
      [136, 47.36, 68.32, "静水溪小屋东侧，最西两条小溪之间的陆地。", "Search the strip between the two western creeks just east of Stillwater Cabin."],
    ]],
    ["label-landmark-macombs-end", [
      [138, 80.26393, 48.05984, "麦科姆之末周围的沼泽地。", "Swamp around Macomb’s End."],
    ]],
    ["label-hideout-clemens-point", [
      [139, 70.19, 57.08, "克莱蒙斯角以南，靴形水湾南岸向西伸出的小片陆地。", "South of Clemens Point, on the small west-facing spit on the south side of the boot-shaped inlet."],
    ]],
    ["local:poi-withered-arm", [
      [140, 81.89, 60.71, "枯萎手臂所在的岛上，找道路与铁路经过的大岛东侧。", "Check the eastern side of the island containing the Withered Arm, near the road and railway."],
    ]],
    ["local:shack-bayall-edge", [
      [143, 79.04, 52.37, "巴约尔边缘小屋周围池塘的水边。", "Pond edge beside the Bayall Edge cabin."],
    ]],
    ["local:dc_nh13", [
      [147, 73.78, 33.06, "大地之心溢流地的西侧小溪岸边。", "Banks of the western creek at Heartland Overflow."],
    ]],
    ["label-hideout-horseshoe-overlook", [
      [154, 61.6, 39.6, "马掌望台营地以北的林地。", "Light woodland directly north of Horseshoe Overlook."],
    ]],
    ["base-bayou-nwa", [
      [1, 83.72, 48.7, "拉格拉斯湖在巴尤纳瓦沼泽内。从湖边沿河岸寻找成年短吻鳄。", "Search the banks in Bayou Nwa around the Lagras wetland for adult alligators."],
      [2, 83.72, 48.7, "拉格拉斯南岸的巴尤恩瓦浅滩，查看水边的小型短吻鳄。", "Shallows on the southern shore at Lagras in Bayou Nwa. Look along the edge for small alligators."],
    ]],
    ["local:map-cards-25", [
      [38, 82.49, 54.25, "从卡利加种植园沿通往圣丹尼斯的铁路查看湿地。", "From Caliga Hall, check wetland along the railway towards Saint Denis."],
    ]],
    ["fasttravel-annesburg", [
      [60, 88.55, 18.75, "安尼斯堡北面远处的林地可找公麋鹿。", "Look in the forests well north of Annesburg for bull elk."],
      [64, 87.54, 19.53, "安尼斯堡北面，两条东西走向道路之间的树林。", "Woodland north of Annesburg between the two east–west roads."],
    ]],
    ["fasttravel-armadillo", [
      [65, 31.66, 70.6, "从犰狳镇向东进入沙地寻找带纹吉拉毒蜥。", "Search the desert directly east of Armadillo for banded Gila monsters."],
    ]],
    ["base-twin-rocks", [
      [73, 28.72, 64.77, "双岩镇附近的铁路两侧，特别是犰狳镇北部沙地。", "Check the desert near the tracks around Twin Rocks, north of Armadillo."],
      [111, 28.03, 64.5, "双岩镇东北，抵达铁路线前的草地。", "Grazing ground northeast of Twin Rocks, before the railway."],
    ]],
    ["base-flat-iron-island", [
      [74, 67.45, 53.72, "熨斗湖东侧有沉船的大岛。沿岛北部草地和岸边找绿鬣蜥。", "Look for green iguanas on the large shipwreck island in eastern Flat Iron Lake. Check the northern shore."],
      [152, 67.45, 53.72, "沿熨斗湖东部沉船大岛的岸线寻找西部蟾蜍。", "Search the shoreline of the large shipwreck island in eastern Flat Iron Lake."],
    ]],
    ["base-dakota-south-bank", [
      [82, 54.2, 41.12, "迪亚布罗山脊东北，达科他河转向东北的弯道南岸。", "South bank of the Dakota River on the northeast-running bend northeast of Diablo Ridge."],
    ]],
    ["base-bards-crossing", [
      [104, 57.1, 46.45, "巴德横渡铁路桥的栏杆，沿桥查找岩鸽。", "Check the railings along the railway bridge at Bard’s Crossing."],
    ]],
    ["base-fort-mercer", [
      [153, 24.03, 85.1, "里奥布拉沃以南，沿圣路易斯河北岸浅水和近岸小岛找蟾蜍。", "Look along the shallow northern shore and nearby islets in the San Luis River south of Rio Bravo."],
    ]],
    ["base-rathskeller-fork", [
      [155, 15.86, 66.77, "拉思凯勒庄园以南、乔拉泉西侧的草丘。", "Grassy hills south of Rathskeller Fork in western Cholla Springs."],
    ]],
    ["emerald-south-house", [
      [19, 76.58, 36.91, "翡翠牧场南端几栋房屋之间的庭院。", "Yards between the buildings at the southern end of Emerald Ranch."],
    ]],
    ["valentine-main-street", [
      [43, 60.75, 30.86, "瓦伦丁镇北侧主街的路边和门廊。", "Roadside and porches along the main street in northern Valentine."],
    ]],
  ];
  const animalGuide = "https://www.rdr2.org/guides/all-animal-locations-guide/";
  const fieldSources = {
    1: animalGuide + "#american-alligator",
    2: animalGuide + "#american-alligator-small",
    38: animalGuide + "5/#sandhill-crane",
    60: animalGuide + "5/#rocky-mountain-bull-elk",
    65: animalGuide + "2/#banded-gila-monster",
  };
  for (const [landmark, records] of fieldSites) {
    for (const [number, x, y, zh, en, guideName] of records) {
      const animal = catalog.get("animals-" + number);
      const id = "species-site-" + number + "-" + landmark.replace("local:", "");
      animal.markerIds.push(id);
      map.markers.push({
        id, category: "species-habitats", subgroupId: animal.id, subgroupZh: animal.zh, subgroupEn: animal.en,
        zh: animal.zh + " · 搜寻范围", en: animal.en + " · search area",
        detailZh: zh, detailEn: en, navigationOnly: true,
        sourceUrl: fieldSources[number] || "https://gamefaqs.gamespot.com/xboxone/200180-red-dead-redemption-2/faqs/76594/animals#:~:text=" + encodeURIComponent(guideName || animal.en),
        sourceIds: [], habitat: true, x, y,
      });
    }
  }
})();
