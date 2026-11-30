(function () {
  "use strict";
  // 点位取自逐种攻略原图。普通植物对应玩家准星，兰花对应图中每一个红点。
  // 通过道路、岸线等地标配准到离线底图，坐标单位为底图宽高百分比。
  const entries = [
    {"id":"plants-1","zh":"阿拉斯加人参","en":"Alaskan Ginseng","aliases":["阿拉斯加人蔘","人参","人蔘","ginseng"],"location":{"zh":"布兰迪万瀑布北面的林地。也可在奥克里夫潭以东的岩壁下寻找。","en":"Search the woods north of Brandywine Drop, or the rock ledge east of O’Creagh’s Run."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-alaskan-ginseng-location.jpg","points":[[87.6944,13.04059]]},
    {"id":"plants-2","zh":"花旗参","en":"American Ginseng","aliases":["美国人参","西洋参","人参","人蔘","ginseng"],"location":{"zh":"瓦伦丁西南、达科他河弯道北岸的林缘，也可在谢迪贝莱北面的林地寻找。","en":"Look above the bend in the Dakota southwest of Valentine, or in woods north of Shady Belle."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/American-Ginseng-Location.jpg","points":[[54.80941,39.7649]]},
    {"id":"plants-3","zh":"褐绒盖牛肝菌","en":"Bay Bolete","aliases":["牛肝菌","蘑菇","mushroom"],"location":{"zh":"卡利班之座以西的达科他河弯道，在树下找棕色菌盖。","en":"Look under trees at the Dakota bend west of Caliban’s Seat."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/Bay-Bolete-Location.jpg","points":[[55.75751,39.11593]]},
    {"id":"plants-4","zh":"黑莓","en":"Blackberry","aliases":["黑草莓","黑苺","浆果","berry"],"location":{"zh":"瓦伦丁西南、达科他河北岸，沿林缘寻找结黑果的灌木。","en":"Look for berry bushes above the Dakota River southwest of Valentine."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/Blackberry-Location.jpg","points":[[54.81304,39.52308]]},
    {"id":"plants-5","zh":"黑加仑","en":"Blackcurrant","aliases":["黑醋栗","茶藨子","醋栗","currant"],"location":{"zh":"新奥斯汀风滚草镇以北的干地，或在豁牙山脊和仙人掌清泉寻找。","en":"Check dry scrub north of Tumbleweed, across Gaptooth Ridge and Cholla Springs."},"effects":"currant","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-blackcurrant-location.jpg","points":[[12.93435,72.01794]]},
    {"id":"plants-6","zh":"牛蒡根","en":"Burdock Root","aliases":["牛蒡","burdock"],"location":{"zh":"卡利班之座附近的达科他河岸，也生长在其他河流、湖泊的岸边。","en":"Walk the Dakota bank beside Caliban’s Seat or check other waterside ground."},"effects":"burdock","map":"https://www.powerpyx.com/wp-content/uploads/Burdock-Root-Location.jpg","points":[[57.09711,37.98603]]},
    {"id":"plants-7","zh":"鸡油菌","en":"Chanterelles","aliases":["鸡油菇","蘑菇","mushroom","chanterelle"],"location":{"zh":"莱莫恩斯嘉丽草甸的林地和草地，可沿厄里斯牧场西侧寻找。","en":"Check grassy woodland in Scarlett Meadows, including the ground west of Eris Field."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/Chanterelles-Location.jpg","points":[[74.89789,47.22391]]},
    {"id":"plants-8","zh":"蒲草","en":"Common Bulrush","aliases":["香蒲","水烛","芦苇","bulrush","cattail"],"location":{"zh":"沿卡利班之座旁的达科他河水线找，也可去湖泊浅岸。","en":"Follow the waterline of the Dakota at Caliban’s Seat or check shallow lake margins."},"effects":"sick","map":"https://www.powerpyx.com/wp-content/uploads/Common-Bullrush-Location.jpg","points":[[57.52973,37.99668]]},
    {"id":"plants-9","zh":"匍匐百里香","en":"Creeping Thyme","aliases":["百里香","thyme"],"location":{"zh":"瓦伦丁西南的达科他河弯道，沿岩石和沙质河岸找。","en":"Check the sandy riverbank and rocks at the Dakota bend southwest of Valentine."},"effects":"thyme","map":"https://www.powerpyx.com/wp-content/uploads/Creeping-Thyme-Location.jpg","points":[[54.85013,39.66836]]},
    {"id":"plants-10","zh":"沙漠鼠尾草","en":"Desert Sage","aliases":["鼠尾草","sage"],"location":{"zh":"风滚草镇西南和豁牙山脊的干燥地面。","en":"Look southwest of Tumbleweed or in the dry scrub of Gaptooth Ridge."},"effects":"stamina","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-desert-sage-location.jpg","points":[[11.22515,78.00386]]},
    {"id":"plants-11","zh":"香叶耆","en":"English Mace","aliases":["香叶蓍","香叶蓍草","英国香叶草","英国香草","英国蓍草"],"location":{"zh":"新奥斯汀里奥布拉沃、普莱恩维尤以北；奥克里夫潭以东的四岔路口东南也有。","en":"Try Rio Bravo north of Plainview, or the clearing southeast of the crossroads east of O’Creagh’s Run."},"effects":"horseStamina","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-english-mace-location.jpg","points":[[21.60685,83.98093]]},
    {"id":"plants-12","zh":"常青越橘莓","en":"Evergreen Huckleberry","aliases":["常绿越橘","常青越橘","常绿蓝莓","浆果","berry"],"location":{"zh":"拉凯以南的河岸灌木，沿卡马萨河也能找到。","en":"Check bushes south of Lakay and along the Kamassa River."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/Evergreen-Huckleberry-Location.jpg","points":[[84.00507,51.28868]]},
    {"id":"plants-13","zh":"金茶藨子","en":"Golden Currant","aliases":["金色醋栗","金醋栗","黄醋栗","金茶藨","醋栗","茶藨子","currant"],"location":{"zh":"范霍恩以西、卡马萨河弯道附近；也可沿罗阿诺克山脊的溪流找。","en":"Search the bend of the Kamassa west of Van Horn and streams in Roanoke Ridge."},"effects":"deadeye","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-golden-currant-location.jpg","points":[[86.18528,36.74544]]},
    {"id":"plants-14","zh":"蜂鸟鼠尾草","en":"Hummingbird Sage","aliases":["鼠尾草","sage"],"location":{"zh":"在平颈车站以东、熨斗湖岸附近寻找，也可去莱莫恩林下。","en":"Check near the Flat Iron Lake shore east of Flatneck Station, or shaded woods in Lemoyne."},"effects":"stamina","map":"https://www.powerpyx.com/wp-content/uploads/Hummingbird-Sage-Location-1.jpg","points":[[70.81574,46.42285]]},
    {"id":"plants-15","zh":"半边莲","en":"Indian Tobacco","aliases":["印第安烟草","印度烟草","野烟草","烟草","tobacco"],"location":{"zh":"在卡利班之座附近、马掌望台以西沿达科他河找。","en":"Look along the Dakota near Caliban’s Seat, west of Horseshoe Overlook."},"effects":"deadeye","map":"https://www.powerpyx.com/wp-content/uploads/Indian-Tobacco-Location.jpg","points":[[54.85694,39.7608]]},
    {"id":"plants-16","zh":"乳草","en":"Milkweed","aliases":["马利筋"],"location":{"zh":"平颈车站以东的熨斗湖岸；恩瓦河口和露莓溪两侧也有。","en":"Try the Flat Iron Lake shore east of Flatneck Station, or wet banks in Bayou Nwa and Dewberry Creek."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/Milkweed-Location.jpg","points":[[70.54491,45.88357]]},
    {"id":"plants-17","zh":"夹竹桃鼠尾草","en":"Oleander Sage","aliases":["夹竹桃","oleander"],"location":{"zh":"莱莫恩的恩瓦河口，沿卡马萨河、谢迪贝莱以北的低湿河岸找粉色花丛。","en":"Check the low banks of the Kamassa and the waterways north of Shady Belle in Bayou Nwa."},"effects":"sick","map":"https://www.powerpyx.com/wp-content/uploads/Oleander-Sage-Location-1.jpg","points":[[76.79286,49.07214]]},
    {"id":"plants-18","zh":"牛至","en":"Oregano","aliases":["牛至草"],"location":{"zh":"平颈车站西侧，以及马掌望台营地北面的干燥草地。","en":"Check dry grassland west of Flatneck Station or north of Horseshoe Overlook."},"effects":"oregano","map":"https://www.powerpyx.com/wp-content/uploads/Oregano-Location.jpg","points":[[58.71041,45.03595]]},
    {"id":"plants-19","zh":"伞菇","en":"Parasol Mushroom","aliases":["阳伞菇","伞形蘑菇","蘑菇","mushroom"],"location":{"zh":"平颈车站附近的林地；还可在马掌望台周围找浅色伞形菌盖。","en":"Check the wooded ground around Flatneck Station and Horseshoe Overlook."},"effects":"sick","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-parasol-mushroom-location.jpg","points":[[59.95338,44.29041]]},
    {"id":"plants-20","zh":"草原罂粟","en":"Prairie Poppy","aliases":["草原罂粟花"],"location":{"zh":"大平原黑水镇西南路边和铁路沿线。","en":"Look beside roads southwest of Blackwater and by the rail line in Great Plains."},"effects":"deadeye","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-prairie-poppy-location.jpg","points":[[53.34644,56.99625]]},
    {"id":"plants-21","zh":"舞菇","en":"Ram’s Head","aliases":["羊头菇","灰树花","蘑菇","mushroom"],"location":{"zh":"布兰迪万瀑布以北的森林，在树干旁、树根附近寻找。","en":"Search around trunks on the forest floor north of Brandywine Drop."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/Rams-Head-Location.jpg","points":[[86.24007,13.43722]]},
    {"id":"plants-22","zh":"红树莓","en":"Red Raspberry","aliases":["树莓","红覆盆子","覆盆子","浆果","berry"],"location":{"zh":"平颈车站、马掌望台及瓦伦丁周边的灌木丛。","en":"Check berry bushes around Flatneck Station, Horseshoe Overlook and Valentine."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/Red-Raspberry-Location.jpg","points":[[59.84078,44.12496]]},
    {"id":"plants-23","zh":"丹参","en":"Red Sage","aliases":["红鼠尾草","鼠尾草","sage"],"location":{"zh":"新奥斯汀里奥布拉沃的默瑟堡附近。","en":"Search the scrub around Fort Mercer in Rio Bravo."},"effects":"stamina","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-red-sage-location.jpg","points":[[25.88099,79.86988]]},
    {"id":"plants-24","zh":"香荚兰花","en":"Vanilla Flower","aliases":["香草花","香子兰","香荚兰","vanilla"],"location":{"zh":"恩瓦河口拉凯附近，沿河寻找视线高度处附生在树干上的淡色花。","en":"Check riverside trunks around Lakay in Bayou Nwa, approximately at eye level."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-vanilla-flower-location.jpg","points":[[85.02002,49.84264]]},
    {"id":"plants-25","zh":"紫雪莲","en":"Violet Snowdrops","aliases":["紫色雪花莲","紫雪花","雪花莲","snowdrop"],"location":{"zh":"布兰迪万瀑布附近的冷凉林地，也可去吊犬牧场周边找紫花。","en":"Search cool woodland near Brandywine Drop or around Hanging Dog Ranch."},"effects":"stamina","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-violet-snowdrop-location.jpg","points":[[85.96656,14.54539]]},
    {"id":"plants-26","zh":"野胡萝卜","en":"Wild Carrot","aliases":["野生胡萝卜","胡萝卜","carrot"],"location":{"zh":"平颈车站北面的草地，在开阔处找白色伞形花簇。","en":"Check the grassland north of Flatneck Station for clusters of small white flowers."},"effects":"carrot","map":"https://www.powerpyx.com/wp-content/uploads/Red-Raspberry-Location-1.jpg","points":[[59.84078,44.12496]]},
    {"id":"plants-27","zh":"野生小白菊","en":"Wild Feverfew","aliases":["野生小白菊","小白菊"],"location":{"zh":"新奥斯汀犰狳镇以北，或在仙人掌清泉干燥的沙地找小白花。","en":"Look north of Armadillo and in the dry soil of Cholla Springs."},"effects":"stamina","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-wild-feverfew-location.jpg","points":[[31.92962,67.98713]]},
    {"id":"plants-28","zh":"野薄荷","en":"Wild Mint","aliases":["薄荷","mint"],"location":{"zh":"卡利班之座一侧的达科他河岸，或在其他河流、湿地沿岸寻找。","en":"Walk the Dakota bank by Caliban’s Seat or check wet meadows and stream margins."},"effects":"mint","map":"https://www.powerpyx.com/wp-content/uploads/Wild-Mint-Location.jpg","points":[[57.78508,37.87709]]},
    {"id":"plants-29","zh":"冬青果","en":"Wintergreen Berry","aliases":["冬青浆果","冬青莓","浆果","berry"],"location":{"zh":"布兰迪万瀑布北侧和东格里兹里的凉爽林地，在地面找低矮红果。","en":"Check the cool woods north of Brandywine Drop and in Grizzlies East for low plants with red berries."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-wintergreen-berry-location.jpg","points":[[88.71818,12.76282]]},
    {"id":"plants-30","zh":"蓍草","en":"Yarrow","aliases":["西洋蓍草"],"location":{"zh":"拉格拉斯以东的开阔地；新汉诺威和莱莫恩草地也常见。","en":"Search open ground east of Lagras and meadows across New Hanover and Lemoyne."},"effects":"health","map":"https://www.powerpyx.com/wp-content/uploads/Yarrow-Location.jpg","points":[[86.72587,47.61604]]},
    {"id":"plants-31","zh":"阿库纳星兰","en":"Acuna’s Star Orchid","aliases":["阿库纳星形兰"],"location":{"zh":"恩瓦河口东部和拉格拉斯以东的沼泽，重点查看树干。","en":"Inspect swamp trees east of Lagras in eastern Bayou Nwa."},"effects":[3,3],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-acunas-star-orchid-location.jpg","points":[[85.7142,46.92598],[86.61412,47.07613],[88.85056,47.31161],[87.1063,48.0285],[83.32786,48.27559],[89.10731,48.34532],[88.88258,48.62101],[84.93295,48.66137],[86.31441,48.66123],[88.51766,48.96425]]},
    {"id":"plants-32","zh":"雪茄兰","en":"Cigar Orchid","aliases":[],"location":{"zh":"蓝水沼泽东侧至恩瓦河口的树干。","en":"Check trunks in eastern Bluewater Marsh and Bayou Nwa."},"effects":[3,7],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-cigar-orchid-location.jpg","points":[[89.40656,40.73533],[86.99874,42.65285],[89.4717,42.64978],[88.30419,43.42178],[86.31378,44.19664],[86.89265,44.88434],[86.35854,46.74512],[86.63452,48.24744],[84.61193,50.09324],[85.32993,50.46667]]},
    {"id":"plants-33","zh":"章鱼兰","en":"Clamshell Orchid","aliases":["贝壳兰","蛤壳兰"],"location":{"zh":"圣丹尼斯以南，沿卡利加种植园东南至谢迪贝莱东面的小岛搜树干。","en":"Check shoreline trees south of Saint Denis and the islands east of Shady Belle."},"effects":[5,5],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-clamshell-orchid-location.jpg","points":[[83.65943,54.82803],[83.43955,56.03464],[82.25918,57.17715],[82.55259,59.15186],[83.29315,59.80142],[82.02316,60.67217],[82.04686,61.80431],[82.64973,62.2461],[82.40535,62.43494],[82.19444,63.76746]]},
    {"id":"plants-34","zh":"龙嘴兰","en":"Dragon’s Mouth Orchid","aliases":[],"location":{"zh":"东格里兹里奥克里夫潭附近的潮湿低地。","en":"Search low, damp ground around O’Creagh’s Run in Grizzlies East."},"effects":[5,5],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-dragons-mouth-orchid-location.jpg","points":[[76.07716,17.08066],[78.99531,19.71336],[77.67897,20.25675],[70.65835,21.7346],[81.00378,21.86558],[78.91453,23.19152],[77.84965,23.90884],[73.20704,26.47374],[81.291,26.88504]]},
    {"id":"plants-35","zh":"幽灵兰","en":"Ghost Orchid","aliases":[],"location":{"zh":"谢迪贝莱以东、拉纳赫奇河岸的小岛和沼泽林。","en":"Check swamp woodland and islands along the Lannahechee east of Shady Belle."},"effects":[3,5],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-ghost-orchid-location.jpg","points":[[80.96453,59.81428],[81.41727,59.81424],[81.70741,61.83288],[81.07245,61.99661],[81.94946,62.16098],[81.49065,62.21481],[82.10791,62.81489],[82.60355,63.2217],[82.05937,63.45401],[81.70707,63.59434]]},
    {"id":"plants-36","zh":"夜女兰","en":"Lady of the Night Orchid","aliases":["夜之女王兰"],"location":{"zh":"恩瓦河口西部的树干，沿卡利加种植园北侧水道寻找。","en":"Inspect trunks along the waterways north of Caliga Hall in western Bayou Nwa."},"effects":[1,15],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-lady-of-the-night-orchid-location.jpg","points":[[77.97881,49.94205],[78.56563,50.47711],[79.06633,50.53682],[79.06632,50.95367],[80.18318,50.95364],[80.8268,51.16083],[79.72034,51.50213],[79.95696,52.19687],[79.39852,52.25661],[80.31567,52.53814],[82.14146,52.70752],[81.72594,52.9647],[80.9782,53.47785],[85.07747,53.47654],[82.14239,53.61068],[80.77943,53.95199],[81.2328,54.11774],[81.46185,54.20793],[82.06571,54.46388],[82.14237,55.10986],[82.58817,55.28049]]},
    {"id":"plants-37","zh":"仙履兰","en":"Lady Slipper Orchid","aliases":["女拖鞋兰"],"location":{"zh":"西伊丽莎白的大山谷和高树地区，包括吊犬牧场围栏和蒙托休憩地。","en":"Search Big Valley and Tall Trees, including the fence at Hanging Dog Ranch and Monto’s Rest."},"effects":[2,7],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-lady-slipper-orchid-location.jpg","points":[[49.63871,31.01073],[42.76997,31.77147],[39.58722,36.9003],[39.98552,37.71954],[38.60113,38.48714],[40.84366,40.13938],[39.5876,41.44052],[50.41483,43.37498],[42.57415,55.20917],[43.46951,55.35029],[43.27719,56.62045],[40.74354,57.37429]]},
    {"id":"plants-38","zh":"杓兰","en":"Moccasin Flower Orchid","aliases":[],"location":{"zh":"罗阿诺克山脊、屠夫溪周围的林地、极乐池南岸及其北面的卡马萨河岸。","en":"Search Butcher Creek woodland, the south shore of Elysian Pool, and the Kamassa riverbank north of the pond."},"effects":[2,10],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-moccasin-flower-orchid-location.jpg","points":[[85.27879,26.67612],[86.23906,27.43833],[86.59565,28.46919],[85.36611,29.88108],[86.47581,30.41274],[87.48194,30.41087],[86.80133,30.98248],[87.33695,31.00155],[86.38852,31.30639],[86.81909,31.60747],[87.2171,31.78278],[86.25537,31.87992],[86.71256,32.06858],[87.12685,32.31821],[84.86455,32.87071],[84.3319,33.93392],[85.93136,34.77428],[87.62994,34.92678],[86.47734,36.03189]]},
    {"id":"plants-39","zh":"夜香兰","en":"Night Scented Orchid","aliases":["夜香兰花"],"location":{"zh":"布雷思韦特庄园以南的沼泽林和老哈里沼泽附近树干。","en":"Inspect swamp trees south of Braithwaite Manor and around Old Harry Fen."},"effects":[4,5],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-night-scented-orchid-location.jpg","points":[[81.79351,61.1918],[80.55451,61.46553],[79.28294,62.32798],[77.64643,62.71394],[78.6875,63.92093],[77.75234,63.95124],[76.6836,64.19246],[75.94397,65.56815],[74.494,66.49145],[75.97657,66.775]]},
    {"id":"plants-40","zh":"皇后兰","en":"Queen’s Orchid","aliases":[],"location":{"zh":"恩瓦河口拉格拉斯东北面的半岛和河岸。","en":"Search the peninsula and waterways northeast of Lagras in Bayou Nwa."},"effects":[5,5],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-queens-orchid-location.jpg","points":[[85.01878,45.80972],[83.97007,46.45761],[85.20066,46.45473],[84.27074,46.91102],[85.27446,47.17279],[83.70246,48.09638],[83.3397,48.23562],[85.71312,48.38561],[83.32894,49.26793],[84.44073,49.58482]]},
    {"id":"plants-41","zh":"鼠尾兰","en":"Rat Tail Orchid","aliases":[],"location":{"zh":"蓝水沼泽和拉格拉斯周围，在水道两侧检查树木。","en":"Inspect trees along the waterways near Lagras and in Bluewater Marsh."},"effects":[4,10],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-rat-tail-orchid-location.jpg","points":[[83.51121,44.11275],[83.83116,44.3484],[83.87392,45.10509],[84.4828,45.15877],[85.05208,45.35443],[83.30675,45.38083],[82.8787,45.67033],[84.13392,45.67155],[83.02849,46.05486],[83.6063,46.91073],[83.9808,47.50198],[85.35263,48.01731],[83.2852,48.20777],[85.25523,48.35776],[85.51097,48.74366],[85.02832,49.32262],[83.2958,50.03956],[84.85813,50.19098],[85.81158,50.20465],[83.98064,50.38405]]},
    {"id":"plants-42","zh":"雀子兰","en":"Sparrow’s Egg Orchid","aliases":["麻雀蛋兰","雀蛋兰"],"location":{"zh":"罗阿诺克山脊、安尼斯堡以北卡马萨河两岸的潮湿林地。","en":"Search wet woodland beside the Kamassa north of Annesburg in Roanoke Ridge."},"effects":[5,10],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-sparrows-egg-orchid-location.jpg","points":[[87.01122,18.77246],[87.87584,18.77253],[86.42604,19.57586],[83.49967,19.81716],[85.02807,19.96976],[88.31496,20.05569],[85.77434,20.29532],[84.52268,20.6721],[86.73084,21.06459],[88.10228,21.25486],[87.06615,21.95715],[83.64501,22.64212],[87.50525,23.03646],[87.65041,24.40697],[83.28742,24.49226],[86.49184,24.57818],[85.30937,25.05605],[84.19203,25.16045],[88.02303,25.79463],[85.49706,26.15246],[84.33987,26.70227],[83.00974,27.10989],[85.28304,27.26768],[85.84308,27.52299]]},
    {"id":"plants-43","zh":"蜘蛛兰","en":"Spider Orchid","aliases":[],"location":{"zh":"恩瓦河口西侧、卡马萨河和巴尤埃奇小屋附近的沼泽林。","en":"Check swampland along the Kamassa near Bayall Edge in western Bayou Nwa."},"effects":[4,5],"map":"https://www.powerpyx.com/wp-content/uploads/red-dead-redemption-2-exotic-spiders-orchid-location.jpg","points":[[79.22538,48.97836],[78.48854,50.02343],[78.05265,50.18047],[78.06701,50.68767],[79.49056,50.93613],[79.03226,51.63635],[78.40775,52.23389],[79.46287,52.92722],[79.22593,53.67397],[78.68107,53.91963]]}
  ];
  // 第二批坐标来自 JeanRopke 的植物表与故事模式兰花表。序号按原数据从1计。
  // 源地图与离线底图用23个互不重叠区域配准，区域中心最大残差为原图2.1像素。
  const fieldSites = [
    [1,123,81.15154,23.18687,"奥克里夫潭东面，十字路口西北的岩坡","Rocky slope east of O’Creagh’s Run, northwest of the crossroads"],
    [1,127,81.39549,25.64023,"玛莎小屋附近，铁路线西侧","West of the railway near Martha’s Swain"],
    [2,235,80.54153,60.0808,"谢迪贝莱北面，铁路南侧的林缘","Forest edge south of the railway north of Shady Belle"],
    [2,217,77.99617,58.27479,"博尔格林地北侧的小路旁","Beside the lane north of Bolger Glade"],
    [3,8,46.07508,58.13393,"高树地区，曼萨尼塔哨站北侧树林","Tall Trees, woods north of Manzanita Post"],
    [4,57,55.27342,36.57737,"唐斯牧场西南的林缘","Woodland edge southwest of Downes Ranch"],
    [5,3,27.06483,67.84175,"仙人掌清泉，双子岩以南","Cholla Springs, south of Twin Rocks"],
    [5,8,24.62447,69.76585,"仙人掌清泉西侧的灌木地","Scrubland in western Cholla Springs"],
    [6,309,70.16993,54.84353,"克莱蒙斯岬的熨斗湖岸，罗兹镇西北","Flat Iron Lake shore at Clemens Point, northwest of Rhodes"],
    [7,1,73.43805,45.57144,"厄里斯牧场西侧，林缘小路附近","Woodland trail west of Eris Field"],
    [8,305,63.7913,47.89874,"平颈车站东南的熨斗湖北岸","North shore of Flat Iron Lake southeast of Flatneck Station"],
    [9,291,76.33393,57.98884,"罗兹镇东南的铁路边","Beside the railway southeast of Rhodes"],
    [10,76,10.03367,75.51846,"豁牙山脊，风滚草镇以西","Gaptooth Ridge, west of Tumbleweed"],
    [11,108,81.11728,23.73029,"奥克里夫潭正东，四岔路口东南的空地","Clearing southeast of the four-way junction east of O’Creagh’s Run"],
    [11,107,81.09783,24.15532,"同一路口东南，往南的另一片草地","Second patch farther south of the same crossroads"],
    [12,100,86.76003,39.7488,"范霍恩以西，卡马萨河东岸","East bank of the Kamassa west of Van Horn"],
    [13,146,86.17496,21.55812,"罗阿诺克山脊，卡马萨河与小溪交会处","Creek junction on the Kamassa in Roanoke Ridge"],
    [14,128,75.05464,47.65462,"莱莫恩斯嘉丽草甸，厄里斯牧场以南","Scarlett Meadows, south of Eris Field"],
    [15,82,59.04586,36.50398,"卡利班之座西侧的路口","Trail junction west of Caliban’s Seat"],
    [16,154,71.78756,44.10008,"露莓溪，河床西侧","West bank of Dewberry Creek"],
    [16,118,84.25795,51.12493,"恩瓦河口，拉凯南侧的狭窄水道","Narrow Bayou Nwa channel south of Lakay"],
    [17,13,79.94711,53.52436,"谢迪贝莱以北，卡马萨河弯道的北岸","North bank of the Kamassa bend north of Shady Belle"],
    [18,133,60.35002,40.86548,"马掌望台营地北侧的草地","Grassland north of Horseshoe Overlook"],
    [19,80,60.43562,43.33319,"马掌望台以南，通往平颈车站的路旁","Road to Flatneck Station south of Horseshoe Overlook"],
    [20,17,51.40383,57.83757,"黑水镇西南、大平原的铁路线旁","Railway across the Great Plains southwest of Blackwater"],
    [21,53,88.43172,12.93815,"布兰迪万瀑布北面，铁路线以北的森林","Woodland north of the railway above Brandywine Drop"],
    [22,41,62.00911,33.7968,"瓦伦丁车站东南侧","Southeast of Valentine Station"],
    [23,36,24.87275,79.45105,"默瑟堡北侧道路外的灌木地","Scrub beside the road immediately north of Fort Mercer"],
    [24,44,82.37382,52.47037,"圣丹尼斯西北，普林茨工厂附近的河岸","Riverbank near Prinz & Co. northwest of Saint Denis"],
    [25,29,45.1072,32.88003,"吊犬牧场东侧、小溪河的北岸","North bank of Little Creek River east of Hanging Dog Ranch"],
    [25,39,41.4007,31.13599,"吊犬牧场西北，小溪河上游","Upper Little Creek River northwest of Hanging Dog Ranch"],
    [26,316,59.33742,42.83881,"平颈车站西北、达科他河弯道上方","Above the Dakota bend northwest of Flatneck Station"],
    [27,64,24.63351,71.37599,"仙人掌清泉，犰狳镇西侧的干地","Dry ground in Cholla Springs west of Armadillo"],
    [28,224,81.15574,58.96989,"谢迪贝莱东北，跨湿地的铁路旁","Beside the railway through the marsh northeast of Shady Belle"],
    [29,40,81.11811,23.83136,"东格里兹里，奥克里夫潭东面的十字路口","Grizzlies East, crossroads east of O’Creagh’s Run"],
    [30,158,64.96756,38.83638,"新汉诺威腹地，双叠山口西南草甸","Heartlands meadow southwest of Twin Stack Pass"],
    [30,136,76.50746,59.56926,"莱莫恩，博尔格林地北面的草地","Grassland north of Bolger Glade in Lemoyne"],
    [31,10,86.22321,45.85151,"蓝水沼泽南缘，拉格拉斯东北面的水道","Southern Bluewater Marsh, channel northeast of Lagras"],
    [34,9,68.90018,18.02514,"东格里兹里，卡鲁梅特峡谷西南岸","Southwestern shore of Calumet Ravine, Grizzlies East"],
    [35,11,81.71378,59.17889,"谢迪贝莱东北，小河口北岸","Northern bank of the creek mouth northeast of Shady Belle"],
    [42,19,85.53872,22.1272,"布兰迪万瀑布西南，卡马萨河西岸林地","West-bank woods southwest of Brandywine Drop"]
  ];
  const guideSiteNames = [
    [1,1,"布兰迪万瀑布北面","North of Brandywine Drop"],
    [2,1,"瓦伦丁西南，达科他河弯道","Dakota bend southwest of Valentine"],
    [3,1,"卡利班之座以西","West of Caliban’s Seat"],
    [4,1,"瓦伦丁西南，达科他河北岸","North bank of the Dakota southwest of Valentine"],
    [5,1,"风滚草镇以北","North of Tumbleweed"],
    [6,1,"卡利班之座旁的达科他河岸","Dakota riverbank by Caliban’s Seat"],
    [7,1,"厄里斯牧场南侧","South of Eris Field"],
    [8,1,"卡利班之座，达科他河水线","Dakota waterline at Caliban’s Seat"],
    [9,1,"瓦伦丁西南，达科他河弯道","Dakota bend southwest of Valentine"],
    [10,1,"风滚草镇西南","Southwest of Tumbleweed"],
    [11,1,"里奥布拉沃，普莱恩维尤以北","Rio Bravo, north of Plainview"],
    [12,1,"拉凯以南","South of Lakay"],
    [13,1,"范霍恩以西的卡马萨河弯道","Kamassa bend west of Van Horn"],
    [14,1,"平颈车站以东，熨斗湖北岸","North shore of Flat Iron Lake east of Flatneck Station"],
    [15,1,"马掌望台以西的达科他河弯道","Dakota bend west of Horseshoe Overlook"],
    [16,1,"平颈车站以东的熨斗湖北岸","North shore of Flat Iron Lake east of Flatneck Station"],
    [17,1,"莱莫恩，卡马萨河西面的斯嘉丽草甸","Scarlett Meadows west of the Kamassa in Lemoyne"],
    [18,1,"平颈车站西侧","West of Flatneck Station"],
    [19,1,"平颈车站旁的林地","Woodland at Flatneck Station"],
    [20,1,"黑水镇西南路边","Roadside southwest of Blackwater"],
    [21,1,"布兰迪万瀑布北面","North of Brandywine Drop"],
    [22,1,"平颈车站西北","Northwest of Flatneck Station"],
    [23,1,"里奥布拉沃，默瑟堡东侧","Rio Bravo, east of Fort Mercer"],
    [24,1,"恩瓦河口，拉凯的树干","Tree trunk near Lakay, Bayou Nwa"],
    [25,1,"布兰迪万瀑布西北","Northwest of Brandywine Drop"],
    [26,1,"平颈车站北面","North of Flatneck Station"],
    [27,1,"犰狳镇以北","North of Armadillo"],
    [28,1,"卡利班之座旁的达科他河岸","Dakota bank near Caliban’s Seat"],
    [29,1,"布兰迪万瀑布北面的林地","Woodland north of Brandywine Drop"],
    [30,1,"拉格拉斯以东的开阔地","Open ground east of Lagras"],
    [31,1,"恩瓦河口，拉格拉斯东北岸","Northeastern shore at Lagras, Bayou Nwa"],
    [31,6,"拉格拉斯以东，靠海沼泽","Coastal marsh east of Lagras"],
    [32,2,"蓝水沼泽北部铁路旁","Northern Bluewater Marsh by the railway"],
    [32,1,"蓝水沼泽东侧的海岸","Eastern shoreline of Bluewater Marsh"],
    [32,9,"恩瓦河口，拉凯南侧","Bayou Nwa, south of Lakay"],
    [33,2,"卡利加种植园东南的河岸","Riverbank southeast of Caliga Hall"],
    [33,10,"谢迪贝莱东南的小岛","Island southeast of Shady Belle"],
    [34,6,"奥克里夫潭东岸","Eastern shore of O’Creagh’s Run"],
    [34,7,"奥克里夫潭西南岸","Southwest shore of O’Creagh’s Run"],
    [35,1,"谢迪贝莱东侧河岸","Riverbank east of Shady Belle"],
    [35,9,"拉纳赫奇河北岸湿地","Marsh on the north side of the Lannahechee"],
    [36,1,"恩瓦河口西侧水道","Western waterway in Bayou Nwa"],
    [36,20,"卡利加种植园北侧","North of Caliga Hall"],
    [37,2,"吊犬牧场的围栏旁","Fence at Hanging Dog Ranch"],
    [37,8,"蒙托休憩地林区","Woods at Monto’s Rest"],
    [37,11,"高树地区的林地","Tall Trees woodland"],
    [38,4,"极乐池南岸","Southern shore of Elysian Pool"],
    [38,1,"极乐池北面，卡马萨河东岸","East bank of the Kamassa north of Elysian Pool"],
    [38,9,"屠夫溪聚落附近","Near Butcher Creek"],
    [39,8,"布雷思韦特庄园南侧","South of Braithwaite Manor"],
    [39,4,"老哈里沼泽附近","Near Old Harry Fen"],
    [40,1,"拉格拉斯东北的半岛","Peninsula northeast of Lagras"],
    [40,6,"拉格拉斯西岸","Western shore of Lagras"],
    [41,1,"蓝水沼泽","Bluewater Marsh"],
    [41,11,"拉格拉斯湖岸","Shore of Lagras"],
    [42,3,"安尼斯堡以北的卡马萨河东岸林地","East-bank woods along the Kamassa north of Annesburg"],
    [42,8,"卡马萨河西岸","West bank of the Kamassa"],
    [43,6,"巴尤埃奇小屋旁的小湖","Pond by Bayall Edge"],
    [43,10,"恩瓦河口西部的卡马萨河岸","Kamassa riverbank in western Bayou Nwa"]
  ];
  const labels = {
    health: ["食用可恢复主角的生命核心。", "Eating it replenishes the character’s Health Core."],
    stamina: ["食用可恢复主角的体力核心。", "Eating it replenishes the character’s Stamina Core."],
    deadeye: ["食用可恢复主角的死亡之眼核心。", "Eating it replenishes the character’s Dead Eye Core."],
    currant: ["制作蛇油和奇迹补剂时可作醋栗使用，也可制作马匹饲料。", "Counts as currant for Snake Oil, Miracle Tonic and Horse Meal."],
    burdock: ["可制恢复体力的苦药酒，也用于特效奇迹补剂。", "Used in stamina-restoring bitters and in Special Miracle Tonic."],
    sick: ["主角生吃会中毒、呕吐。", "Eating it raw makes the character sick."],
    horseStamina: ["喂马可恢复马匹体力核心。", "Feeding it to a horse replenishes its Stamina Core."],
    carrot: ["可食用或喂马，恢复生命核心。", "Restores Health Core when eaten or fed to a horse."],
    thyme: ["食用可恢复死亡之眼核心。用它调味的大型猎物肉可获得金色死亡之眼核心。", "Restores Dead Eye Core. Thyme Big Game gives a gold Dead Eye Core."],
    oregano: ["食用可恢复体力核心。用它调味的大型猎物肉可获得金色体力核心。", "Restores Stamina Core. Oregano Big Game gives a gold Stamina Core."],
    mint: ["食用可恢复生命核心。用它调味的大型猎物肉可获得金色生命核心。", "Restores Health Core. Minty Big Game gives a gold Health Core."]
  };
  const ginseng = [1, 2], currant = [5, 13], sage = [10, 14, 23], berries = [4, 12, 22, 29];
  const mushrooms = [3, 7, 19, 21];
  const pair = (zh, en) => ({zh, en});
  const plant = (count, options) => ({count, plants: [options].flat()});
  const other = (count, zh, en) => ({count, ...pair(zh, en)});
  const recipes = [];
  function add(zh, en, aliases, ingredients) {
    recipes.push({zh, en, aliases, ingredients});
  }
  add("强效生命药剂", "Potent Health Cure", ["生命药水","生命补剂","血药","治疗药","强效疗伤药"], [plant(1,ginseng),plant(1,30)]);
  add("特效生命药剂", "Special Health Cure", ["生命药水","生命补剂","血药","治疗药","特效疗伤药"], [plant(2,ginseng),plant(2,30),plant(2,[11,16])]);
  add("强效苦药酒", "Potent Bitters", ["体力药剂","苦酒"], [plant(1,sage),plant(1,6)]);
  add("特效苦药酒", "Special Bitters", ["体力药剂","苦酒"], [plant(2,sage),plant(2,6),plant(2,[25,27])]);
  add("强效蛇油", "Potent Snake Oil", ["死亡之眼药剂"], [plant(1,15)]);
  add("特效蛇油", "Special Snake Oil", ["死亡之眼药剂"], [plant(2,15),plant(2,[...currant,20])]);
  add("强效奇迹补剂", "Potent Miracle Tonic", ["奇迹药剂","奇迹强壮剂","万灵药"], [plant(4,15),plant(4,ginseng),plant(4,sage)]);
  add("特效奇迹补剂", "Special Miracle Tonic", ["奇迹药剂","奇迹强壮剂","万灵药"], [plant(6,currant),plant(6,30),plant(6,6)]);
  add("强效马匹药品", "Potent Horse Medicine", ["马用药","马匹药剂","马药"], [plant(1,ginseng),plant(1,8)]);
  add("特效马匹药品", "Special Horse Medicine", ["马用药","马匹药剂","马药"], [plant(2,ginseng),plant(2,8),plant(2,26)]);
  add("强效马匹兴奋剂", "Potent Horse Stimulant", ["马匹刺激剂","马匹体力药"], [plant(1,sage),plant(1,8)]);
  add("特效马匹兴奋剂", "Special Horse Stimulant", ["马匹刺激剂","马匹体力药"], [plant(2,sage),plant(2,8),plant(2,26)]);
  add("特效马匹复苏剂", "Special Horse Reviver", ["马用复苏药","马匹复活剂","马匹复苏药"], [plant(2,ginseng),plant(2,26),plant(2,19)]);
  add("马匹药膏", "Horse Ointment", ["马用药膏"], [plant(1,sage),plant(1,8),plant(1,30)]);
  add("马匹饲料", "Horse Meal", ["马餐","马粮"], [plant(3,currant),other(3,"甜菜","Beet"),other(3,"干草","Hay")]);
  add("强效草食动物诱饵", "Potent Herbivore Bait", ["食草动物诱饵","食草诱饵"], [plant(1,24),plant(1,25),plant(1,mushrooms)]);
  add("捕食动物诱饵", "Predator Bait", ["食肉动物诱饵","肉食诱饵"], [other(1,"筋肉","Stringy Meat"),plant(1,berries)]);
  add("强效捕食动物诱饵", "Potent Predator Bait", ["食肉动物诱饵","肉食诱饵"], [other(1,"粗糙的鱼肉","Gritty Fish Meat"),plant(1,berries)]);
  add("毒箭", "Poison Arrow", [], [other(1,"普通箭","Arrow"),plant(1,17),other(1,"飞羽","Flight Feather")]);
  add("淬毒飞刀", "Poison Throwing Knife", ["毒飞刀"], [other(1,"飞刀","Throwing Knife"),plant(1,17)]);
  const meats = [
    ["大型猎物肉","Big Game"],["甲壳动物肉","Crustacean"],["珍异鸟肉","Exotic Bird"],
    ["碎鱼肉","Flaky Fish"],["野味肉","Game"],["羊肉","Mutton"],["肥美鸟肉","Plump Bird"],
    ["嫩猪肉","Tender Pork"],["上等牛肉","Prime Beef"],["多汁鱼肉","Succulent Fish"],["成熟鹿肉","Mature Venison"]
  ];
  for (const [id, zh, en] of [[9,"百里香","Thyme"],[18,"牛至","Oregano"],[28,"薄荷","Minty"]]) {
    for (const [meat, english] of meats) {
      add(zh+meat, en+" "+english, ["调味肉","烤肉","seasoned meat",...(english==="Big Game"?["大块猎物肉","大型猎物肉"]:[])],
        [plant(1,id),other(1,meat,english)]);
    }
  }
  const reference = (title, titleEn, url) => ({title,titleEn,url});
  const recipeSource = reference("制作手册与配方", "Pamphlets and recipes", "https://reddead.fandom.com/wiki/Pamphlets_in_Redemption_2");
  const gatheringSource = reference("采集与功效", "Gathering and effects", "https://gamefaqs.gamespot.com/xboxone/200180-red-dead-redemption-2/faqs/76594/plants");
  const orderSource = reference("异宝委托清单", "Exotics requests", "https://www.powerpyx.com/red-dead-redemption-2-all-exotics-locations/");
  const cookingSource = reference("营火烹饪", "Campfire cooking", "https://www.rdr2.org/guides/cooking-and-crafting-guide/");
  const normalize = value => String(value).normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/[\s·-]+/g,"");
  for (const recipe of recipes) {
    const externalIngredients = recipe.ingredients.filter(group=>!group.plants).flatMap(group=>[group.zh,group.en]);
    recipe.terms = [recipe.zh,recipe.en,...recipe.aliases,...externalIngredients].map(normalize);
  }
  for (const [index, entry] of entries.entries()) {
    const number = index+1, order = Array.isArray(entry.effects) && entry.effects;
    entry.number = number;
    entry.exotic = Boolean(order);
    const effect = order ? [
      "「公爵夫人和其他动物」第"+order[0]+"份委托需要"+order[1]+"株。",
      "Collect "+order[1]+" for request "+order[0]+" in Duchesses and Other Animals."
    ] : labels[entry.effects];
    entry.effects = pair(...effect);
    entry.recipes = recipes.filter(recipe => recipe.ingredients.some(group => group.plants?.includes(number)));
    entry.sources = [reference("采集点原图", "Original location map", entry.map), gatheringSource, order ? orderSource : recipeSource];
    if ([9,18,28].includes(number)) entry.sources.push(cookingSource);
    entry.points = entry.points.map(([x,y],i) => ({id:"plant-site-"+number+"-"+(i+1),x,y,guideImage:true,sourceUrl:entry.map}));
    const terms = [entry.zh,entry.en,...entry.aliases,...entry.recipes.flatMap(r=>r.terms)];
    if (order) terms.push("兰花","orchid","异宝","公爵夫人和其他动物","Duchesses and Other Animals");
    entry.terms = terms.map(normalize);
  }
  for (const [number,index,zh,en] of guideSiteNames) {
    Object.assign(entries[number-1].points[index-1], {zh,en});
  }
  const fieldSource = "https://github.com/jeanropke/RDOMap/blob/master/data/";
  for (const [number,index,x,y,zh,en] of fieldSites) {
    const entry = entries[number-1];
    entry.points.push({id:"plant-field-"+number+"-"+index,x,y,zh,en,
      sourceUrl:fieldSource+(entry.exotic ? "singleplayer.json" : "plants.json")});
  }
  function search(raw) {
    const q = normalize(raw);
    if (!q) return entries;
    const number = /^(?:#|图鉴)?(\d{1,3})$/.exec(q);
    if (number) return entries.filter(e => e.number === Number(number[1]));
    return entries.filter(e => e.terms.some(t => t.includes(q)));
  }
  function ingredients(recipe, lang) {
    const joiner = lang === "en" ? " or " : "或";
    return recipe.ingredients.map(group => {
      const options = group.plants?.map(n=>entries[n-1][lang]);
      const name = options ? options.join(joiner) : group[lang];
      return (options?.length > 1 ? "("+name+")" : name)+" × "+group.count;
    }).join(" + ");
  }
  function matchingRecipes(plant, raw) {
    const term = normalize(raw);
    return term ? plant.recipes.filter(recipe=>recipe.terms.some(t=>t.includes(term))) : [];
  }
  window.RDR2PlantCatalog = entries;
  window.RDR2Plants = {search,ingredients,matchingRecipes,recipes};
})();
