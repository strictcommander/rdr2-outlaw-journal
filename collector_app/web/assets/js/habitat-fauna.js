(() => {
  function animal(page, slug, species) {
    const part = page === 1 ? "" : page + "/";
    return {
      title: "RDR2.org · " + species,
      url: "https://www.rdr2.org/guides/all-animal-locations-guide/" + part + "#" + slug,
    };
  }

  function fieldGuide(species) {
    return {
      title: "GameFAQs · " + species,
      url: "https://gamefaqs.gamespot.com/xboxone/200180-red-dead-redemption-2/faqs/76594/animals#:~:text=" + encodeURIComponent(species),
    };
  }

  const fort = {
    title: "Gamer Guides · Fort Brennand",
    url: "https://www.gamerguides.com/red-dead-redemption-2/guide/extras/compendium/animals-general/#:~:text=Fort%20Brennand",
  };

  function places(zh, en, ...sources) {
    return {zh, en, sources};
  }

  // 键对应捕兽人材料。同一种羽毛或皮可能来自多种动物，地点取自故事模式。
  window.RDR2HabitatPlaces = Object.assign(window.RDR2HabitatPlaces || {}, {
    "fe17fb41": places(
      "双峰山口道路两侧的崖顶可找红尾鵟。熨斗湖东北岸可找王鵟。",
      "Look for red-tailed hawks on the cliffs at Twin Stack Pass and ferruginous hawks on Flat Iron Lake’s northeast shore.",
      fieldGuide("Red-tailed Hawk"), animal(3, "ferruginous-hawk", "Ferruginous Hawk")),
    "13a7442e": places(
      "北美红雀可在罗兹镇北边的树林，以及范霍恩贸易站西南的布伦南德堡寻找。",
      "Look for cardinals in woodland north of Rhodes and at Fort Brennand southwest of Van Horn Trading Post.",
      animal(4, "northern-cardinal", "Northern Cardinal"), fort),
    "d8950135": places(
      "东方野火鸡可在马掌望台以北，以及罗兹镇往西到熨斗湖岸之间寻找。",
      "Eastern wild turkeys roam north of Horseshoe Overlook and between Rhodes and the Flat Iron Lake shore to its west.",
      fieldGuide("Eastern Wild Turkey")),
    "85e47b6c": places(
      "沿达科他河找停在岩石上的雕。华莱士车站东南的河中可见白头海雕，坎伯兰瀑布旁可见金雕。",
      "Check the Dakota River rocks southeast of Wallace Station for bald eagles, and near Cumberland Falls for golden eagles.",
      fieldGuide("Bald Eagle"), fieldGuide("Golden Eagle")),
    "25357f3b": places(
      "巴约尔边缘小屋旁的池边可找水蛇。圣丹尼斯城外的沼泽、通往罗兹镇的铁路南侧可找木纹响尾蛇。",
      "Look for water snakes at the pond by the Bayall Edge cabin, and timber rattlesnakes in the swamps south of the Saint Denis–Rhodes railway.",
      fieldGuide("Northern Water Snake"), animal(6, "timber-rattlesnake", "Timber Rattlesnake")),
    "1ba02c14": places(
      "犰狳镇东边的沙地可找带纹毒蜥。另一处在镇北，靠新奥斯汀北界铁路线南边的矮丘脚下。",
      "Look in the desert east of Armadillo, or north of town below the low hills south of the railway along New Austin’s northern edge.",
      animal(2, "banded-gila-monster", "Banded Gila Monster"), fieldGuide("Banded Gila Monster")),
    "63f90f27": places(
      "绿鬣蜥在熨斗湖东部有沉船的大岛北端。沙漠鬣蜥可在犰狳镇以北、双岩镇附近的铁路旁寻找。",
      "Look for green iguanas on the north end of the shipwreck island in eastern Flat Iron Lake. Desert iguanas live near the tracks north of Armadillo towards Twin Rocks.",
      animal(3, "green-iguana", "Green Iguana"), fieldGuide("Desert Iguana"), fieldGuide("Green Iguana")),
    "b993216d": places(
      "小溪河两岸开阔草地的上空可见渡鸦。也可到黑水镇正西寻找。",
      "Scan above the meadows along Little Creek River or the open country directly west of Blackwater for western ravens.",
      fieldGuide("Western Raven"), animal(6, "western-raven", "Western Raven")),
    "ca338dce": places(
      "上午可在里格斯堡附近地面寻找知更鸟。罗兹镇以南的布雷斯韦特庄园内也有记录。",
      "Check the ground near Fort Riggs in the morning, or the grounds of Braithwaite Manor south of Rhodes.",
      animal(2, "american-robin", "American Robin")),
    "ffe50f1f": places(
      "瓦伦丁以西的达科他河小岛和河石可见拟鹂。也可在卡玛萨河弯的布伦南德堡寻找。",
      "Check the small island and rocks on the Dakota River west of Valentine, or Fort Brennand on the Kamassa River bend.",
      fieldGuide("Hooded Oriole"), fort),
    "b60b6dd8": places(
      "沿草莓镇以西的欧万吉拉湖岸找潜鸟。熨斗湖东部大岛的水边也可见普通潜鸟。",
      "Search the shoreline of Owanjila west of Strawberry, or the shores of the large island in eastern Flat Iron Lake.",
      animal(7, "yellow-billed-loon", "Yellow-billed Loon"), animal(3, "common-loon", "Common Loon")),
    "c7efa080": places(
      "风滚草镇以西可遇到加州神鹫。乔拉泉境内响尾蛇谷（Rattlesnake Hollow）以南，也可留意停在大岩石上的鸟。",
      "Search west of Tumbleweed, or check the large rock south of Rattlesnake Hollow in Cholla Springs.",
      fieldGuide("Californian Condor")),
    "acb037a3": places(
      "双峰山口道路两侧的崖顶可见东部火鸡秃鹫。西部火鸡秃鹫可在草莓镇以西的欧万吉拉湖一带找。",
      "Look for eastern turkey vultures on the cliffs at Twin Stack Pass, or western turkey vultures around Owanjila west of Strawberry.",
      fieldGuide("Eastern Turkey Vulture"), animal(6, "western-turkey-vulture", "Western Turkey Vulture")),
    "3c9fdae1": places(
      "圣丹尼斯码头可找环嘴鸥。熨斗湖西北岸也有环嘴鸥和银鸥。",
      "Check the Saint Denis docks for ring-billed gulls. Both ring-billed and herring gulls visit Flat Iron Lake’s northwest shore.",
      animal(5, "ring-billed-gull", "Ring-billed Gull"), animal(4, "herring-gull", "Herring Gull")),
    "d6cf1472": places(
      "沿西伊丽莎白北部的小溪河找水边的草地。瓦伦丁西南的草地也可见雉鸡。",
      "Walk the grassy banks of Little Creek River in northern West Elizabeth, or the grassland southwest of Valentine.",
      fieldGuide("Ring-necked Pheasant"), animal(5, "ring-necked-pheasant", "Ring-necked Pheasant")),
    "2fbdcd2c": places(
      "沿罗阿诺克山谷的河段寻找树麻雀。另一处是罗兹镇以南的布雷斯韦特庄园庭院。",
      "Look for tree sparrows along the river through Roanoke Valley or in the grounds of Braithwaite Manor south of Rhodes.",
      animal(2, "american-tree-sparrow", "American Tree Sparrow")),
    "1afea7e3": places(
      "雪松太平鸟可在熨斗湖西北岸、罗兹镇南边的布雷斯韦特庄园内寻找。",
      "Look for cedar waxwings on the northwest shore of Flat Iron Lake and in the grounds of Braithwaite Manor south of Rhodes.",
      animal(3, "cedar-waxwing", "Cedar Waxwing")),
    "8beb5141": places(
      "瓦伦丁镇南和布伦南德堡都有蓝松鸦记录。古堡位于范霍恩贸易站西南的卡玛萨河弯。",
      "Look south of Valentine or at Fort Brennand, on the Kamassa River bend southwest of Van Horn Trading Post.",
      animal(2, "blue-jay", "Blue Jay"), fort),
    "385631cb": places(
      "黑水镇东北的野外可找加州鹌鹑。到了新奥斯汀，也可在本尼迪克特车站（Benedict Point）东南寻找。",
      "Look for California quail in the country northeast of Blackwater, or just southeast of Benedict Point in New Austin.",
      animal(2, "california-quail", "California Quail"), fieldGuide("California Quail")),
    "31a8baa1": places(
      "大地之心溢流地东侧的池塘常有绿头鸭和北京鸭。瓦伦丁西南的达科他河也可找绿头鸭。",
      "Look for mallards and Pekin ducks on the eastern pond at Heartland Overflow, or mallards on the Dakota River southwest of Valentine.",
      fieldGuide("Mallard Duck"), animal(4, "mallard-duck", "Mallard Duck")),
    "49aa50a7": places(
      "翡翠牧场西南角的鸡栏，以及麦克法兰牧场西南角的鸡舍，都可找家鸡。",
      "Check the chicken pen in the southwest corner of Emerald Ranch, or the coops at the southwest end of MacFarlane’s Ranch.",
      fieldGuide("Dominique Chicken"), fieldGuide("Dominique Rooster")),
    "166c9ecc": places(
      "博尔格林地古战场，以及布雷斯韦特庄园北边和东北边的空地，都可见美洲乌鸦。",
      "Look for American crows at Bolger Glade, or over the open fields north and northeast of Braithwaite Manor.",
      fieldGuide("American Crow"), animal(1, "american-crow", "American Crow")),
    "511de77d": places(
      "坎伯兰瀑布以南的达科他河岩石和两岸崖壁可找红腹啄木鸟。另一处是范霍恩贸易站西南的布伦南德堡。",
      "Check the Dakota River rocks and cliffs just south of Cumberland Falls for red-bellied woodpeckers, or visit Fort Brennand southwest of Van Horn Trading Post.",
      fieldGuide("Red-bellied Woodpecker"), fort),
    "1e8254f3": places(
      "巴德横渡铁路桥及桥北的河石上可见岩鸽。安尼斯堡东侧两座码头之间的水岸可找斑尾鸽。",
      "Check Bard’s Crossing and the rocks just north of the bridge for rock pigeons, or the shore between the two piers in eastern Annesburg for band-tailed pigeons.",
      animal(5, "rock-pigeon", "Rock Pigeon"), fieldGuide("Rock Pigeon"), fieldGuide("Band-Tailed Pigeon")),
    "57266169": places(
      "翡翠牧场西南角鸡栏可找公鸡，品种会变化。麦克法兰牧场西南的鸡舍旁可见多米尼克公鸡。",
      "Check the southwest coop at Emerald Ranch. The rooster’s breed varies. Dominique roosters also appear at the southwest coops at MacFarlane’s Ranch.",
      fieldGuide("Java Rooster"), fieldGuide("Dominique Rooster")),
    "51f09978": places(
      "华莱士车站东南的达科他河弯可找停在河石上的鸣禽。布雷斯韦特庄园庭院也有猩红丽唐纳雀。",
      "Check river rocks at the Dakota River bend southeast of Wallace Station. Scarlet tanagers also occur in the grounds of Braithwaite Manor.",
      fieldGuide("Western Tanager Songbird"), animal(5, "scarlet-tanager-songbird", "Scarlet Tanager Songbird")),
    "6debec73": places(
      "加拿大雁可在翡翠牧场西北的大地之心溢流地，以及熨斗湖西北岸寻找。",
      "Look for Canada geese at Heartland Overflow northwest of Emerald Ranch, or along the northwest shore of Flat Iron Lake.",
      fieldGuide("Canada Goose"), animal(2, "canada-goose", "Canada Goose")),
    "c05f8e61": places(
      "入夜后，到黑水镇以西或乔拉泉的里奇伍德农场以北抬头找角鸮。",
      "After dark, scan the sky west of Blackwater or just north of Ridgewood Farm in Cholla Springs for horned owls.",
      animal(2, "californian-horned-owl", "Californian Horned Owl"), fieldGuide("California Horned Owl")),
  });
})();
