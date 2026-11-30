(() => {
  const records = window.RDR2HabitatPlaces ??= {};
  const guide = "https://www.gtabase.com/red-dead-redemption-2/animals/legendary-";
  // 每个材料对应一只故事模式传说动物，地名可在游戏地图上查找。
  const hunts = [
    ["e15570b1", "bharati-grizzly-bear", "从东灰熊山的奥克里夫潭（O’Creagh’s Run）往北上山。", "Head uphill north of O’Creagh’s Run in Grizzlies East."],
    ["cb06e38d", "buck", "从欧万吉拉湖（Owanjila）往北，到大山谷的黑骨森林找线索。", "Search Black Bone Forest in Big Valley, north of Lake Owanjila."],
    ["61e654ef", "fox", "到罗兹镇北面的马托克池塘（Mattock Pond），沿岸找线索。", "Follow the shore of Mattock Pond, north of Rhodes."],
    ["f70c1de0", "beaver", "从极乐池（Elysian Pool）沿卡玛萨河向南，到屠夫溪附近的河岸。", "Follow the Kamassa River south from Elysian Pool to the riverbank near Butcher Creek."],
    ["7db8e633", "boar", "从拉格拉斯（Lagras）向北，进入蓝水沼泽找线索。", "Search Bluewater Marsh north of Lagras."],
    ["c5206b67", "tatanka-bison", "到新奥斯汀的亨尼根属地，在麦克法兰牧场（MacFarlane’s Ranch）东南方找线索。", "Search Hennigan’s Stead southeast of MacFarlane’s Ranch, New Austin."],
    ["5b21b527", "cougar", "从风滚草镇往西，到豁牙山脊（Gaptooth Ridge）一带。", "Look in Gaptooth Ridge west of Tumbleweed."],
    ["20ea9d25", "wolf", "到巴克斯桥以西的科托拉温泉（Cotorra Springs），在泉眼附近找线索。", "Check the hot springs at Cotorra Springs, west of Bacchus Bridge."],
    ["a5869ebc", "coyote", "到莱莫恩的斯嘉丽草甸，在露莓溪（Dewberry Creek）附近找线索。", "Look near Dewberry Creek in Scarlett Meadows, Lemoyne."],
    ["f9db919d", "pronghorn", "从默瑟堡（Fort Mercer）往东，到里奥德洛波岩（Rio Del Lobo Rock）一带搜索。", "Search around Rio Del Lobo Rock east of Fort Mercer."],
    ["e57b776f", "bull-gator", "完成第五章任务「That’s Murfree Country」后，到拉凯（Lakay）西边的沼泽找线索。", "After the Chapter 5 mission That’s Murfree Country, search the swamp west of Lakay."],
    ["2736d9de", "giaguaro-panther", "完成狩猎大师挑战 9 后，到谢迪贝莱（Shady Belle）西边的林地。", "After Master Hunter 9, search the woods west of Shady Belle."],
    ["d4319786", "bighorn-ram", "从瓦伦丁往西北，到猫尾塘（Cattail Pond）附近。", "Look around Cattail Pond northwest of Valentine."],
    ["d705c729", "moose", "沿布兰迪瀑布（Brandywine Drop）以北的河流，在威拉德之息附近找线索。", "Search the river north of Brandywine Drop near Willard’s Rest."],
    ["78945008", "white-bison", "到西灰熊山的伊莎贝拉湖（Lake Isabella），沿积雪的湖岸搜索。", "Follow the snowy shore of Lake Isabella in Grizzlies West."],
    ["0dac0e73", "elk", "从巴克斯车站（Bacchus Station）向东，到坎伯兰森林北边找线索。", "Head east from Bacchus Station along the northern edge of Cumberland Forest."]
  ];
  for (const [id, slug, zh, en] of hunts) {
    records[id] = {zh, en, sources: [{title: "GTA Base", url: guide + slug}]};
  }
})();
