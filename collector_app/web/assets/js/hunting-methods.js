(() => {
  "use strict";
  // 逐条对照故事模式图鉴的物种描述。编号与游戏图鉴一致。
  // https://www.powerpyx.com/red-dead-redemption-2-all-animal-locations-zoologist-skin-deep/
  // 星级机制见 https://www.powerpyx.com/red-dead-redemption-2-how-to-get-perfect-pelts/
  // 传说动物的品质见 https://www.powerpyx.com/red-dead-redemption-2-legendary-animals-locations/
  const groups = [
    ["弓配小型猎物箭", "a bow with Small Game Arrows",
      [5,9,17,18,20,21,22,23,24,25,26,27,28,35,39,53,54,76,77,78,83,84,92,93,94,95,98,99,103,104,112,121,122,123,124,125,127,128,129,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,156,161,162]],
    ["捕猎步枪", "the Varmint Rifle",
      [3,4,8,29,31,32,37,38,55,56,57,58,59,65,67,68,69,70,71,72,73,74,82,85,86,87,96,97,105,119,120,126,131,154,155,157,158,165]],
    ["连发步枪", "a repeater", [34,62,63,64,66,75,100,101,102,130,171,172]],
    ["步枪", "a rifle", [1,2,10,11,12,30,90,91,106,107,108,109,110,111,113,114,115,116,117,118,159,160,168,169,170,175,176,177,178]],
    ["长瞄准镜步枪", "a long-scoped rifle", [6,7]],
    ["弓配改良箭", "a bow with Improved Arrows", [13,14,15,16,33,60,61,79,80,88,89,163,164,166,167,173,174]]
  ];
  const methods = {};
  for (const [zh, en, numbers] of groups) {
    for (const number of numbers) {
      methods["animals-" + number] = number < 163 ? {
        zh: "想保住完美品相，先观察确认是三星，再用" + zh + "完成一次干净猎杀。",
        en: "For perfect quality, study a three-star animal and make a clean kill with " + en + "."
      } : {
        zh: "跟随传说动物线索，可用" + zh + "完成狩猎。传说皮毛的品质固定。",
        en: "Follow the legendary clues and use " + en + ". Legendary pelt quality is fixed."
      };
    }
  }
  for (const number of [19,40,41,42,43,44,45,46,47,48,49,50,51,52,81]) {
    methods["animals-" + number] = {
      zh: "靠近观察或用望远镜研究，即可登记图鉴。这种动物不提供可剥取的皮毛。",
      en: "Study the animal up close or with binoculars for its compendium entry. It has no harvestable pelt."
    };
  }
  methods["animals-36"] = {
    zh: "在沼泽里找到螯虾洞，靠近后按游戏提示伸手取出。可用作钓饵。",
    en: "Find a crayfish hole in the swamp and use the search prompt to collect the crayfish by hand. It can be used as fishing bait."
  };
  window.RDR2HuntingMethods = methods;
})();
