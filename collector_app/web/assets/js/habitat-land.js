/* 故事模式的普通哺乳动物。地点供按动物检索，与地图中已有的坐标分别维护。 */
(() => {
  "use strict";
  const guide = (page, anchor, species) => ({
    title: "GamesRadar+ · " + species,
    url: "https://www.gamesradar.com/red-dead-redemption-2-animal-locations-guide/" +
      (page === 1 ? "" : page + "/") + "#" + anchor
  });
  const fieldNotes = species => ({
    title: "GameFAQs · " + species,
    url: "https://gamefaqs.gamespot.com/xboxone/200180-red-dead-redemption-2/faqs/76594/animals#:~:text=" +
      encodeURIComponent(species)
  });
  const place = (zh, en, ...sources) => ({zh, en, sources});

  window.RDR2HabitatPlaces = Object.assign(window.RDR2HabitatPlaces || {}, {
    /* 普通野牛 */
    f1d41dec: place(
      "在新汉诺威的大地之心溢流地一带找牛群；另一处是黑水镇外的大平原。",
      "Look for herds around Heartland Overflow in New Hanover or on the Great Plains outside Blackwater.",
      guide(1, "bison-3", "Bison")),
    /* 公牛 */
    fcd328d3: place(
      "大地之心油田东北的卡莫迪畜舍可找德文公牛；罗德斯北面的希尔黑文牧场可找赫里福德公牛。",
      "Look for a Devon bull at Carmody Dell, northeast of the Heartland Oil Fields. For a Hereford bull, check Hill Haven Ranch north of Rhodes.",
      fieldNotes("Devon Bull"), fieldNotes("Hereford Bull")),
    /* 野猪 */
    "91395440": place(
      "从罗德斯往东南到博尔格林地找；圣丹尼斯北面的蓝水沼泽也有野猪。",
      "Search Bolger Glade southeast of Rhodes or Bluewater Marsh north of Saint Denis.",
      guide(1, "boar-3", "Boar")),
    /* 野兔 */
    c8f3b672: place(
      "在罗德斯镇郊的草地找野兔，也可沿蓝水沼泽北缘寻找。",
      "Try the grass around Rhodes or the northern edge of Bluewater Marsh.",
      guide(3, "rabbit", "Rabbit")),
    /* 浣熊 */
    edc3437d: place(
      "从草莓镇到欧万吉拉湖，沿湖北侧寻找；或到瓦伦丁东北的坎伯兰森林。",
      "Search north of Lake Owanjila near Strawberry, or in Cumberland Forest northeast of Valentine.",
      guide(4, "racoon", "Raccoon")),
    /* 河狸 */
    "32f01c0a": place(
      "沿草莓镇西侧欧万吉拉湖的南岸找河狸；另一处是范霍恩贸易站正西的卡玛萨河岸。",
      "Follow the south shore of Lake Owanjila west of Strawberry, or search the Kamassa riverbank due west of Van Horn Trading Post.",
      guide(1, "beaver-3", "Beaver")),
    /* 大角公羊 */
    "6b0c8c15": place(
      "西灰熊山可绕猫尾塘找大角羊；东灰熊山可查月石塘周围。",
      "Look around Cattail Pond in Grizzlies West or Moonstone Pond in Grizzlies East.",
      guide(4, "ram", "Ram")),
    /* 麋鹿 */
    b098cdf9: place(
      "在大山谷北侧沿小溪河找麋鹿；另一处是西灰熊山南缘的猫尾塘。",
      "Follow Little Creek River on the north side of Big Valley or look around Cattail Pond at the southern edge of Grizzlies West.",
      guide(2, "elk", "Elk")),
    /* 山羊 */
    "9dbfa8ac": place(
      "翡翠牧场西南的小畜栏里可见山羊与鸡。莱莫因也可到圣丹尼斯北郊的畜牧区寻找。",
      "Check the small pen shared with chickens in the southwest corner of Emerald Ranch, or the livestock area on the north side of Saint Denis.",
      fieldNotes("Alpine Goat"), guide(2, "goat", "Goat")),
    /* 驼鹿 */
    f305ad79: place(
      "在罗阿诺克岭查白兰地瀑布北面；高树地区则可从极光盆地向西寻找。",
      "Search north of Brandywine Drop in Roanoke Ridge, or immediately west of Aurora Basin in Tall Trees.",
      guide(3, "moose", "Moose")),
    /* 狐狸 */
    "1dd86958": place(
      "草莓镇往西或向南都能找狐狸。找赤狐还可查华莱士车站东北的林地。",
      "Search west or south of Strawberry. For red foxes, also check the woods northeast of Wallace Station.",
      guide(2, "fox", "Fox"), fieldNotes("American Red Fox")),
    /* 母牛 */
    cda1c15a: place(
      "翡翠牧场中央的大牛栏里可找母牛；罗德斯以北、马托克池东北的希尔黑文牧场也有。",
      "Check the large central cattle pen at Emerald Ranch, or Hill Haven Ranch northeast of Mattock Pond, north of Rhodes.",
      fieldNotes("Florida Cracker Cow"), fieldNotes("Angus Ox")),
    /* 麝鼠 */
    "78935679": place(
      "到草莓镇东北、迪亚布洛山脊东北侧的达科他河弯，沿南岸找。蓝水沼泽和圣丹尼斯西、北侧的水边也可寻找。",
      "Walk the south bank of the Dakota River bend northeast of Diablo Ridge. Other places to check are Bluewater Marsh and the waterways west and north of Saint Denis.",
      fieldNotes("American Muskrat"), guide(3, "muskrat", "Muskrat")),
    /* 狼 */
    "26f21b6b": place(
      "在高树地区查极光盆地以东的树林，或沿大山谷的小溪河北面找狼群。",
      "Check the woods east of Aurora Basin in Tall Trees, or search the land north of Little Creek River in Big Valley.",
      guide(4, "wolf", "Wolf")),
    /* 家养绵羊提供羊皮，和大角羊分开列。 */
    "5763ad17": place(
      "美利奴绵羊在翡翠牧场西南的羊栏内。瓦伦丁则到邮局北面的大牲畜栏寻找。",
      "For domestic Merino sheep, check the southwest pen at Emerald Ranch or the livestock pens just north of the Valentine post office.",
      fieldNotes("Merino Sheep"), {title: "GameFAQs · Merino Sheep / Valentine & Emerald Ranch", url: "https://gamefaqs.gamespot.com/ps4/200179-red-dead-redemption-2/answers/501485-where-can-i-find-a-merino-sheep"}),
    /* 叉角羚 */
    a3f67e93: place(
      "在大山谷北部沿小溪河查找；大地之心的弗拉特内克车站东南也有叉角羚。",
      "Look along Little Creek River in northern Big Valley, or southeast of Flatneck Station in the Heartlands.",
      guide(3, "pronghorn", "Pronghorn")),
    /* 领西猯 */
    "7508ca92": place(
      "在新奥斯汀的乔拉温泉地区或里奥布拉沃的旱地找西猯。",
      "Search the dry country of Cholla Springs or Rio Bravo in New Austin.",
      guide(3, "peccary", "Peccary")),
    /* 山狮 */
    "755f3afe": place(
      "从老哈里沼泽屋向东南进林子，搜索鲶鱼杰克逊家东北一带。另一处在拉格拉斯镇东侧。",
      "Search the woods southeast of Old Harry Fen, northeast of Catfish Jacksons. A second location is on the east side of Lagras.",
      fieldNotes("Florida Panther"), guide(3, "panther", "Panther")),
    /* 公鹿 */
    d61c45ae: place(
      "在罗德斯镇北面，或瓦伦丁东北的坎伯兰森林找长角的公鹿。",
      "Look for antlered bucks north of Rhodes or in Cumberland Forest northeast of Valentine.",
      guide(1, "buck-3", "Buck")),
    /* 阉牛 */
    "2750b772": place(
      "阉牛可在唐斯牧场寻找；另一处是翡翠牧场西北的格思里农场，查看农场南面的围栏。",
      "Check Downes Ranch, or the pens on the south side of Guthrie Farm, northwest of Emerald Ranch.",
      {title: "Shacknews · Where to find Oxen", url: "https://www.shacknews.com/article/115166/where-to-find-oxen-in-red-dead-redemption-2"}, fieldNotes("Devon Ox")),
    /* 郊狼 */
    d0a84abb: place(
      "在欧万吉拉湖西北一带找郊狼；莱莫因可沿罗德斯北面的环颈溪查找。",
      "Search northwest of Lake Owanjila, or follow Ringneck Creek north of Rhodes in Lemoyne.",
      guide(2, "coyote", "Coyote")),
    /* 鹿 */
    c24749a2: place(
      "可到罗德斯镇郊找白尾鹿；也可从蓝水沼泽沿卡玛萨河向北找。",
      "Search around Rhodes, or follow the Kamassa River north from Bluewater Marsh for whitetail deer.",
      guide(2, "deer", "Deer")),
    /* 家猪 */
    be4ca786: place(
      "弗拉特内克车站以东的格兰杰养猪场有家猪。也可进瓦伦丁南侧牲畜区，找外墙写着 PIGS 的猪栏。",
      "Check Granger's Hoggery east of Flatneck Station, or the pen by the building marked PIGS on the south side of Valentine.",
      fieldNotes("Berkshire Pig"), fieldNotes("Big China Pig")),
    /* 犰狳 */
    "158afe6e": place(
      "在新奥斯汀以犰狳镇为起点搜索镇郊，也可扩大到周围的乔拉温泉旱地。",
      "Start on the outskirts of Armadillo, then search the surrounding Cholla Springs desert in New Austin.",
      guide(1, "armadillo-3", "Armadillo")),
    /* 美洲狮 */
    "95389bde": place(
      "西伊丽莎白可在欧万吉拉湖西北找美洲狮；罗阿诺克岭可查白兰地瀑布西南。",
      "Look northwest of Lake Owanjila in West Elizabeth, or southwest of Brandywine Drop in Roanoke Ridge.",
      fieldNotes("Cougar"), guide(2, "cougar", "Cougar")),
    /* 黑熊 */
    "278a515a": place(
      "高树地区可查极光盆地东面的树林；西伊丽莎白北部可沿小溪河寻找黑熊。",
      "Check the woods east of Aurora Basin in Tall Trees, or follow Little Creek River in northern West Elizabeth.",
      guide(1, "black-bear-3", "Black Bear")),
    /* 獾 */
    e4636436: place(
      "从巴克斯车站往北到唐纳瀑布附近找；高树地区可查极光盆地东北面。",
      "Search near Donner Falls north of Bacchus Station, or northeast of Aurora Basin in Tall Trees.",
      guide(1, "badger-3", "Badger")),
    /* 臭鼬 */
    "07215cda": place(
      "查看草莓镇周边，或到莱莫因西北部沿环颈溪找臭鼬。",
      "Search the outskirts of Strawberry or follow Ringneck Creek in northwestern Lemoyne.",
      guide(4, "skunk", "Skunk")),
    /* 松鼠 */
    a008f495: place(
      "在罗德斯西北，或罗阿诺克岭的极乐池西侧寻找松鼠。",
      "Look northwest of Rhodes or west of Elysian Pool in Roanoke Ridge.",
      guide(4, "squirrel", "Squirrel")),
    /* 老鼠 */
    efeb63ac: place(
      "林帕尼废镇西北角的烧毁酒馆可找黑鼠；圣丹尼斯东北的酒馆有请玩家清鼠的故事模式遭遇，可找褐鼠。",
      "For black rats, check the burnt saloon in the northwest corner of Limpany. For brown rats, watch for the rat-clearing encounter at the saloon in northeast Saint Denis.",
      fieldNotes("Black Rat"), fieldNotes("Brown Rat")),
    /* 负鼠 */
    e3a38ef1: place(
      "在西伊丽莎白查里格斯车站南面；莱莫因则可沿环颈溪找负鼠。",
      "Search south of Riggs Station in West Elizabeth, or along Ringneck Creek in Lemoyne.",
      guide(3, "opossum", "Opossum")),
    /* 灰熊 */
    "4d0ca201": place(
      "在华莱士车站以西的林地找灰熊；东灰熊山可查奥克里夫潭北面。",
      "Look west of Wallace Station or north of O'Creagh's Run in Grizzlies East for grizzly bears.",
      guide(1, "bear-3", "Bear"))
  });
})();
