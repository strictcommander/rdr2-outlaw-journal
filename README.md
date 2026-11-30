# RDR2 亡命手记

！写在前面！请勿与线上模式混用！是否会影响线上模式未经验证！如果使用该软件后线上模式被封号后果自负！

本指南和截图使用 **RDR2 亡命手记 1.0.1201.314（Windows x64）**。它可以读取《荒野大镖客：救赎 2》PC 故事模式存档。打开主页，能看到任务进度、已发现的图鉴，以及捕兽人和皮尔森还缺哪些材料。

本作的主页、游戏图鉴和互动地图改编自 **Jam8ee** 的《RDR2 Checklist / 荒野大镖客：救赎 2 全收集清单》。原作署名 **© 2026 Jam8ee**。感谢Jam8ee，没有Jam8ee的创作就不会有 RDR2 亡命手记。[原作网站](https://rdr2tracker.com/) · [原作 GitHub 仓库](https://github.com/LeonWu12345/rdr2-checklist) · [更多来源与作者](#引用来源与作者)

## 安装和第一次读档

1. 在[最新版下载页](https://github.com/strictcommander/rdr2-outlaw-journal/releases/latest)展开 **Assets**，下载 ZIP 并解压，双击 `RDR2_亡命手记_安装包.exe` 安装。也可以直接下载同版 `RDR2_Outlaw_Journal_Setup.exe` 安装。完成后，从桌面或开始菜单打开 **RDR2 亡命手记**。
2. 第一次打开时，按任务名和保存时间选一个故事模式存档。如果列表里没有，点“浏览本机文件…”，到 Windows 的“文档”下打开 `Rockstar Games\Red Dead Redemption 2\Profiles`，进入自己的玩家资料目录，选择名为 `SRDR` 加数字的文件。
3. 读完后，窗口顶部会显示当前存档和“游戏总完成度”。以后每次在游戏里保存后，等保存结束，再点“更新”。要查看另一条游戏进度，点“更换存档”。下次打开程序会显示上次读取的结果。

![亡命手记主页：当前存档、游戏总完成度和分类清单](docs/images/home.png)

## 看进度，查缺料

- **主页清单**可以按章节、完成状态或关键词筛选任务、九大挑战和收集品。顶部的“游戏总完成度”取自游戏存档，清单上的完成数按已勾选的项目统计。点“识别明细”可查看本次从存档读出的任务阶段和数量。
- **捕兽人和皮尔森缺料**可以查看全部 116 件捕兽人服装，也可以只选一套或一件。“待做需求”把该范围内尚未做的衣服所需材料相加，扣除“店内余量”后就是“还差”。同一张皮在全套合计里只扣一次。切到“皮尔森”可查背包和营地升级，那里使用营地自己的余量。
- **地图和图鉴**可以按中英文名称搜索。点清单地点会打开对应图钉，点图鉴条目能查栖息地或获取方式。去地图后，点“返回上一步”可以接着看原来的筛选结果。
- **全部成就**列出故事和线上模式共 51 项。解锁状态和时间来自本机 Steam 账号记录。若电脑上有多个账号，可在选档时选择。缺少 Steam 记录时，对应条目会显示“Steam 未知”，仍可手动跟踪。

例如，在主页搜 **兔皮**，就能看到两位制作人各缺几张。点 **查看配方** 查每件服饰或营地升级要用几张，点 **查看栖息地** 打开互动地图。下图使用演示存档，实际数量取决于你的游戏进度。

![在亡命手记中搜索兔皮并展开服饰和背包配方](docs/images/materials.png)

## 手动勾选和读档差异

清单和图鉴可以手动勾选、取消或写备注。再次更新时，如果存档中的已知结果与手动勾选不同，程序会重新读档核对，再列出有差异的项目。可以逐项选择“手动”或“读档”，也可以批量选择，最后点“保存所选结果”。同一差异只需确认一次。若选“取消本次更新”，仍显示原来的进度。

## 存档、备份和卸载

程序只读游戏存档。清单勾选和备注按存档文件路径分别保存，成就的手动勾选按 Steam 账号保存。要备份这些记录，关闭程序后复制 `%LOCALAPPDATA%\RDR2Collection\progress.json`。游戏存档本身需另行备份。

在 Windows“设置 → 应用 → 已安装的应用”里找到“RDR2 亡命手记”即可卸载。卸载后，游戏存档和个人清单记录都会保留。

## 从源码构建 Windows 安装包

在 Windows x64 上使用 Python 3.13 x64 和 .NET Framework 4.x 的 64 位 C# 编译器。当前构建使用 Python 3.13.7 和 Electron 45.5.0。下载 Electron 的 `electron-v45.5.0-win32-x64.zip`，在仓库根目录解压到 `electron-win64`，确认其中有 `electron.exe`。 [Electron 45.5.0 官方发行页](https://github.com/electron/electron/releases/tag/v45.5.0)

在仓库根目录打开 PowerShell，依次运行以下命令。

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r .\collector_app\requirements.txt
.\collector_app\build_windows.ps1 `
  -Python (Resolve-Path .\.venv\Scripts\python.exe) `
  -ElectronDirectory (Resolve-Path .\electron-win64) `
  -BuildDirectory .\build-win64 `
  -Output .\dist\RDR2_亡命手记_安装包.exe
```

构建脚本要求构建目录和输出文件尚未存在。它会把 `collector_app/data/` 中的配方和存档字段表，以及 `collector_app/web/` 中的页面、地图瓦片和地点数据一同打包。构建无需提供个人存档。

## 引用来源与作者

| 用在手记里的内容 | 作者与出处 |
| --- | --- |
| 大陆高清底图 | **Jotrius / J10 Railroad Engineer** 绘制。[Nexus Mods 原图](https://www.nexusmods.com/reddeadredemption2/mods/676) |
| 瓜玛底图 | **DJRLincs** 整理，游戏地图原图来自 **Rockstar Games / Social Club**。[地图项目](https://github.com/DJRLincs/djrlincs_sharedmap#credits) |
| 地点和坐标 | **Ujjwal Kumar（Victor-Jnr）** 的 [RDR2 Complete Guide](https://github.com/Victor-Jnr/rdr2-complete-guide) 和 **Jean Ropke** 与社区贡献者维护的 [RDOMap](https://github.com/jeanropke/RDOMap)。 |
| 存档中的任务阶段和收集品标记 | **Halen84** 整理的游戏脚本用于核对任务阶段，**femga** 整理的地图数据用于核对恐龙骨等地点。[游戏脚本](https://github.com/Halen84/RDR3-Decompiled-Scripts) · [地图数据](https://github.com/femga/rdr3_discoveries) |
| 动物、图鉴和陌生人任务 | **PowerPyx** 的动物位置图、**Suprak_the_Stud** 的 GameFAQs 图鉴攻略，以及 **GTA Base** 的陌生人任务资料。[PowerPyx 动物位置图](https://www.powerpyx.com/red-dead-redemption-2-all-animal-locations-zoologist-skin-deep/) · [GameFAQs 动物图鉴](https://gamefaqs.gamespot.com/xboxone/200180-red-dead-redemption-2/faqs/76594/animals) · [GTA Base 任务攻略](https://www.gtabase.com/red-dead-redemption-2/strangers/he-s-british-of-course) |
| 捕兽人服装与皮料 | **Schwoby** 整理了每套服装的部件和所需材料。[套装配方](https://rdr2.schwobygames.com/trapperGarmentSets.html) · [单件服装](https://rdr2.schwobygames.com/trapperClothing.html) |
| 护身符与特殊材料 | **Matt Gibbs** 撰写的鲍鱼壳碎片攻略、**Vladis** 撰写的黄金多节手镯攻略，以及 **Rockstar Games** 对特别版饰品的说明。[RDR2.org](https://www.rdr2.org/guides/abalone-shell-fragment-guide/) · [PrimeWikis](https://primewikis.com/guides/rdr2-gold-jointed-bracelet/) · [Rockstar 支持](https://support.rockstargames.com/articles/3RTJKG5Kg6mHaDFPJX96RC/accessing-the-eagle-talon-talisman-or-iguana-scale-trinket-in-red-dead-redemption-2) |
| 动物栖息地补充 | **Iain Wilson** 的动物分布攻略、**Josh Hawkins** 的役牛地点攻略，以及 **Ben Chard、Jarrod Garripoli、Nathan Garvin** 合写的动物图鉴。[GamesRadar+](https://www.gamesradar.com/red-dead-redemption-2-animal-locations-guide/) · [Shacknews](https://www.shacknews.com/article/115166/where-to-find-oxen-in-red-dead-redemption-2) · [Gamer Guides](https://www.gamerguides.com/red-dead-redemption-2/guide/extras/compendium/animals-general/) |
| 动物产物与品种 | **Red Dead Wiki** 社区的动物产物表和 **OutlawDB** 的品种条目。[动物产物表](https://reddead.fandom.com/wiki/Animal_Products_in_Redemption_2) · [公牛图鉴](https://outlawdb.com/en/rdr2/animals/bull-rdr-2) |
| 标题字与图标 | “亡命手记”四字取自 **The Ma Shan Zheng Project Authors** 的 Ma Shan Zheng 字体。界面也使用了 **Typodermic** 的 Chinese Rocks 字体和 **Icons8** 的图标。[Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) · [Typodermic](https://typodermicfonts.com/) · [Icons8](https://icons8.com/) |

各项素材与软件组件的许可见[第三方来源与许可](THIRD_PARTY_NOTICES.md)。
