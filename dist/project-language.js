// Paragraph positions match the source catalog so the tower can group controls and project notes.
const chineseProjects = {
  'flappy-bird-cover': {
    description: [
      '我复刻了初代 Flappy Bird，用它练习游戏开发。赛道没有终点，看看自己能把最高分刷到多少。',
      '点击鼠标左键扇动翅膀，从上下两根水管之间飞过去。'
    ]
  },
  'pokenight': {
    description: [
      '在这款第三人称动作喜剧里，你经营着一家宝可梦周边店。一群粉丝抢走了店里的货，你只好带上精灵球，把他们挨个抓回来。',
      '三张地图里有三十多种敌人。你有三种武器，还能搭配不同的招式和技能。这些粉丝玩起 cosplay 相当认真，连扮演的宝可梦的属性和数值都照搬了过来。给武器选对属性，就能打中他们的弱点。',
      '卖掉抓来的粉丝，用赚到的钱升级店铺和技能。继续抓、继续卖，直到攒够钱买下那张惦记了好久的《游戏王》卡。',
      'Artoria-cpu/pokenight2 (https://github.com/Artoria-cpu/pokenight2)'
    ]
  },
  'nothingwrong': {
    description: [
      '按 E 给异常物体贴符。',
      '用 WASD 移动，按住 Shift 奔跑。',
      '按 1 取出或收起符咒。',
      '按 2 取出或收起驱魔铃。',
      '你是一名驱魔人，要找出藏在学校里的邪祟。白天可以先去学校，记住各处原来的样子。',
      '入夜后再回学校，把符贴在发生变化的物体上。有些夜晚一切如常。',
      '别逗留太久。当心四处游荡的鬼魂，可以躲进储物柜等它们走远。',
      '你也能买驱魔铃，让鬼魂停止追赶。',
      '每成功完成一轮都能赚到金币，攒够 10,000 枚即可获胜。'
    ]
  },
  'arkanoid-cover': {
    description: [
      '受 WebGL 渲染管线影响，网页版画面偏暗，下载 PC 版能看得更清楚。',
      '原作链接里的版本不会掉血，我也加了无敌模式。可以在主菜单用 W/S 或上下方向键选择，按空格或回车确认。',
      '操作说明',
      '用 A/D 或左右方向键控制挡板。按空格可在接球模式下发球，在激光模式下发射激光。',
      '我做了 8 个关卡。为了看清每一关原来的样子，我自己也在原作里费了好一番功夫才打过去。'
    ]
  },
  'drawparkingcover': {
    description: [
      'Draw Parking 复刻版',
      '按住鼠标拖动，从车的位置画一条行驶路线。',
      '点击「Start」，车就会沿着你画的路线前进。'
    ]
  },
  'monsteralchemist': {
    description: [
      '你是一名怪物炼金术师。',
      '你的目标很简单：打倒那条龙。',
      '玩法',
      '用 WASD 移动。',
      '点击鼠标左键射击。',
      '碰到散落的身体部件就能把它们捡起来。',
      '在合成场景中，按住鼠标左键，把部件拖到工作台上。',
      '集齐 5 个部件就能拼出一只怪物。',
      '点击「Save」保存怪物。',
      '回到战场，按数字键召唤你做的怪物，让它们替你战斗。'
    ]
  },
  'ta': {
    description: [
      '你是时间刺客，任务是消灭指定目标。',
      '操作说明',
      '按 Esc 暂停，可调整镜头灵敏度和音量，也能重新开始或返回主菜单。',
      '用 WASD 移动，移动时按住 Shift 可加速奔跑。',
      '点击鼠标左键攻击，右键冲刺。冲刺期间无敌，两种动作都会消耗体力。',
      '向下滚动鼠标滚轮，或按 1 至 0 的数字键，调整世界的时间流速。1 对应 0.1 倍速，2 对应 0.2 倍速，依此类推，0 恢复正常。在慢速世界中维持自己的移动速度会消耗魔力，时间恢复正常后魔力会逐渐回满。',
      '你只要被击中一次就会倒下，回到起点或最近激活的检查点。',
      '攻击迎面飞来的子弹可以把它弹回去。子弹会飞向最近的敌人，有时击倒第一个敌人后还会飞向第二个。',
      '成功弹反可回满体力，并恢复部分魔力。',
      '击倒敌人时，这次攻击的体力消耗减半，还能恢复部分魔力。',
      '大部分敌人一击就能打倒。持盾敌人的盾牌只能用弹反的子弹击破。',
      '黑色子弹和激光无法弹反，但敌人发射激光时转身较慢。',
      '敌人发现你时，头顶会出现红色感叹号。准备开枪前，它们会张嘴喊一声「HEY!」。',
      '击倒头顶有黄色方块的敌人才能开门，门上会显示还差几个。',
      '橙色墙面能反射普通子弹和激光。',
      '黄色敌人就是任务目标，击倒它即可过关。',
      '每关都有限时，倒计时结束前没能完成任务就会失败。',
      '精简演示',
      'https://drive.google.com/file/d/1SebT4ldbCB4Dw07FW132fSmc96Ocbieo/view?usp=sharing',
      '完整演示',
      'https://drive.google.com/file/d/1stGajyhlMYg-V0Lz7KP5j3ebKUaTyUht/view?usp=sharing'
    ]
  },
  'underpoweredphobia': {
    description: [
      '守住两波敌人，让闯进基地的敌人少于 3 个即可获胜。',
      '每漏过一个敌人，基地就会失去 1 点生命。',
      '基地生命降为 0 时游戏结束。',
      '点击按钮选择单位，消耗能量将其部署到地图上。放下前可按 E 或 R 旋转，点右键取消。绿色方框表示攻击范围。',
      '能量每秒增加 1 点，但每次部署都会让后续单位变得更贵。',
      '击倒敌人也能获得能量。',
      '游戏演示',
      'https://drive.google.com/file/d/1FtMP2_Bxs3IvwR7O3ODs3s473C8gzkhk/view?usp=sharing',
      'https://drive.google.com/file/d/1xQtD1NLslORVShtHzEjSzcm-F__kSwj2/view?usp=sharing',
      '设计思考',
      '你觉得该增强敌人的攻击力和生命值来调整平衡，还是加入新的游戏规则？'
    ]
  },
  'mariocover': {
    description: [
      '点击「Attack」开始攻击。',
      '先等马力欧跳到敌人头顶。',
      '快踩中敌人时按空格，就能踩下去并接着连跳。',
      '不按或按得太早、太晚，连击就会中断，轮到敌人反击。一次攻击最多连踩 5 下。',
      '轮到敌人出手时，留意它从空中落下的动作。',
      '快被踩中时按空格格挡。不按或时机不对，格挡都会失败。',
      '敌人每回合只攻击一次。',
      '游戏演示',
      'https://drive.google.com/file/d/1lsNTza3IEhcyAvLuERTL4uSFUCHKcUa-/view?usp=sharing'
    ]
  },
  'pacman-3d-cover': {
    description: [
      '这是《吃豆人》的 3D 复刻版。',
      '用 WASD 或方向键移动。',
      '选定一个方向，吃豆人就会一直往前走，直到碰到墙壁。',
      '起初只有 Blinky 追你，随后 Pinky、Inky 和 Clade 也会加入追逐。',
      '碰到幽灵后，吃豆人和幽灵都会回到原位，你会失去一条命。',
      '吃到粉色能量弹后，你有 8 秒可以反过来追幽灵。撞上它们就能得分，还能把它们送回家。这期间幽灵会逃跑，但速度会变慢。',
      '游戏目标',
      '吃小豆子和能量弹都能得分，吃光所有小豆子即可过关。',
      '耗尽所有生命则游戏结束。',
      '游戏演示',
      'https://drive.google.com/file/d/1GeyLJnYd8QQmHPT2f0SZk9cueS5IYRqQ/view?usp=sharing'
    ]
  },
  'test1': {
    description: [
      '瞄准那些红色方块！',
      '用 WASD 移动，移动鼠标转向。',
      '点击左键射击。中弹的敌人会变蓝，碰到其他敌人时也会把它们染蓝。一发子弹最多能连锁感染 15 个敌人。',
      '每击倒一个敌人都会为你充能。能量达到 300/300 时，点击右键发射激光。',
      '你有 10 点生命。撞上敌人会损失 1 点生命并将敌人弹开，生命耗尽则游戏结束。',
      '沿着绿线寻找 4 把钥匙，集齐后打开大门，走进去即可获胜。',
      '场景中的补给道具能恢复 1 点生命。',
      '部分障碍物打三枪就能摧毁，有些墙壁则无法破坏。',
      '在 1.5 秒内击倒 5 个敌人即可开启连击，连击分值会随之变化。连续 3 秒没有击倒新敌人，连击就会中断。',
      '游戏演示',
      '第 2 周',
      'https://drive.google.com/file/d/1x25VLN5HbTUVb6nEc3ow_wumt00PrrFa/view?usp=sharing (https://drive.google.com/file/d/1lEclIswxca0R90KyO2VYJbtZ8lp9scKk/view?usp=sharing)',
      '第 3 周',
      'https://drive.google.com/file/d/1x25VLN5HbTUVb6nEc3ow_wumt00PrrFa/view?usp=sharing',
      '想听听你的意见',
      '你更希望游戏增加新技能、新武器，还是更多种类的敌人？'
    ]
  },
  'cw': {
    description: [
      '用 WASD 移动。',
      '按空格跳跃，最多可以连跳三次。',
      '带翅膀的小怪一旦发现你，就会朝你靠过来。',
      '贴得太近，你就会被它们击退。',
      '点击鼠标左键可以击退面前的小怪。',
      '移动鼠标可以小幅转动镜头。',
      '大怪物会一直追你，快跑！',
      '开场会先让你看到终点，沿着蓝线就能找到路。',
      '收集的金币越多，通关时的得分越高。',
      '你只有 100 秒，超时还没抵达终点就会失败。',
      '着色器参考',
      'PixTrick 的 StencilBufferTutorial（GitHub）提供了模板缓冲区教程的完整文件，作者要求使用时注明出处。https://github.com/PixTrick/StencilBufferTutorial',
      '粒子素材',
      '48 Particle Effect Pack | 符文 | Unity Asset Store (https://assetstore.unity.com/packages/vfx/particles/spells/48-particle-effect-pack-13998)',
      'Particle Attractor | VFX 粒子 | Unity Asset Store (https://assetstore.unity.com/packages/vfx/particles/particle-attractor-86896)',
      '音乐与音效',
      '......已至。 - 塞壬唱片-MSR/秋田真典 - 单曲 - 网易云音乐 (https://music.163.com/#/song?id=2689108030)',
      'Piano Logo Reveal | 免版税音乐 - Pixabay (https://pixabay.com/zh/sound-effects/piano-logo-reveal-201060/)',
      'coin | 免版税音乐 - Pixabay (https://pixabay.com/zh/sound-effects/coin-257878/)',
      'running | 免版税音乐 - Pixabay (https://pixabay.com/zh/sound-effects/running-14658/)',
      'Glass Cinematic Hit | 免版税音乐 - Pixabay (https://pixabay.com/zh/sound-effects/glass-cinematic-hit-161212/)',
      'https://www.myinstants.com/en/instant/dark-souls-death-67150/?utm_source=copy&utm_medium=share',
      'ding | 免版税音乐 - Pixabay (https://pixabay.com/zh/sound-effects/ding-101492/)'
    ]
  },
  'dominosupgrade': {
    description: [
      '下载 PC 版可以获得更好的画面效果。',
      '玩法',
      '用 WASD 移动视角。',
      '按 Q/E 旋转视角。',
      '滚动鼠标滚轮缩放视图。',
      '点击鼠标左键放置骨牌，放下前可用 I/P 旋转预览中的骨牌。',
      '按空格后，场地角落的小球会冲过来撞倒骨牌。',
      '用骨牌接通路线，再放出小球，让最后一块骨牌倒进粒子标出的终点。',
      '每关可以使用的骨牌数量有限，用完就不能再放了。',
      '按 R 重置关卡，按 Z 撤销之前放下的骨牌。',
      '红色区域内不能放置骨牌。',
      '倒计时结束时还没完成路线就会失败。',
      '游戏演示',
      'https://drive.google.com/file/d/1jVHq6RbHe39ZIjKucOBKmCU3URMzr6Ad/view?usp=sharing',
      '原版游戏',
      'Artoria 制作的 Dominos (https://zwang65.itch.io/dominos)',
      'GitHub',
      'Artoria-cpu/EGAM102-01 的 physicupdate 分支 (https://github.com/Artoria-cpu/EGAM102-01/tree/physicupdate)',
      '版本改进',
      '原版一旦放错就得重置整关，现在按 Z 就能撤销上一步。我还在关卡里划出了红色禁放区，想让玩家多试试利用地图上的小球等机关。为了让局面更容易辨认，预设骨牌是黑色的，玩家放下的是白色的。骨牌一旦倒下也会变白，同时发出碰撞声。',
      '我调整了灯光来营造场景氛围，还做了些简单的模型，让人从场景中也能读出一点故事，并配上了音乐。',
      '设计细节',
      '渲染尝试',
      '这是我第一次在游戏里尝试 Unity 的渲染功能。我烘焙了几盏灯，调整了阴影、渐变和雾效，也自己尝试了建模和布光。我还在学习怎样让光源、反射与材质彼此配合。',
      '视听反馈',
      '除了放下骨牌的声音，现在骨牌互相碰撞和倒下也有各自的声音。倒下的骨牌统一变白，玩家看得见也听得出连锁反应进行到了哪里。终点用粒子效果标出，更容易找到。'
    ]
  },
  'zip-zap-cover': {
    description: [
      '游戏介绍',
      '点击鼠标左键控制机械部件开合。',
      '按 R 重置关卡。',
      '把小球或橙色物体移进白圈，保持片刻即可过关。',
      '完成六关即获胜，之后可以回到开始界面选关。',
      '复刻版演示',
      'https://drive.google.com/file/d/1dE-yk6OxnEPvdyFIimldPiWWOUTGVBUp/view?usp=sharing',
      'Zip Zap 原作演示',
      'https://drive.google.com/file/d/10pRCxKyb5UBPpoXC9KLGRzNisa3MJ6-b/view?usp=sharing',
      'GitHub',
      'Artoria-cpu/EGAM102-01 的 zipzap-cover 分支 (https://github.com/Artoria-cpu/EGAM102-01/tree/zipzap-cover)',
      '还原细节',
      '复刻版沿用了原作的点按开合操作。利用开合产生的位移能推球，也能完成关卡中的充能等动作。',
      '和原作一样，物体必须在目标区域停够时间才会进入下一关。',
      '我也还原了过关时的演出：场景里的物体落下，画面慢慢变白，文字浮现。部分关卡里会动的计时器也做了出来。'
    ]
  },
  'game-and-watch-cover-manhole': {
    description: [
      '玩法',
      '按数字键 3、4、2 或 1 架桥。',
      '每个键对应桥板的一个位置。',
      '让行人跨过四个缺口走到终点，就能获得 1 分。',
      '你共有三次失误机会。',
      '项目提交表',
      'https://docs.google.com/document/d/1WsFAsnrTS9rBhoUHmo4TPSrNePjhqKo8y6eEorFKev8/edit?usp=sharing',
      '原作演示',
      'https://drive.google.com/file/d/1CigoRXm9LLJLY6HxXGPxsUPrXtbf9e2B/view?usp=sharing',
      '复刻版演示',
      'https://drive.google.com/file/d/1vUO89XBf9FI4n-5IokQA7MWJhU7C1mw-/view?usp=sharing',
      'GitHub',
      'Artoria-cpu/EGAM102-01 的 cover-game 分支 (https://github.com/Artoria-cpu/EGAM102-01/tree/cover-game)',
      '复刻细节',
      '和原作一样，小人从左下出发，跨过四个缺口，走到左上。每条路分十步，在第四步和第五步跨过缺口。如果这时没及时架好桥，小人就会掉下去，记一次失误。',
      '小人会从左下或右上随机出现。原作在画面清空后会立刻出现下一个行人，这个细节在复刻版里没能实现。',
      '其余规则也沿用了原作。',
      '失误三次，游戏结束。',
      '每成功接住一个行人，加 1 分。',
      '同一时间只能架一块桥板。',
      '小人每移动一步会短暂消失，再以另一帧姿势出现。',
      '界面沿用了原作的排版，背景和精灵素材有的是找来的，有的是对照原作画的。音乐取自原作的录音，经过剪辑，尽量还原了原来的听感。',
      '我在游戏中用了三个动画控制器。',
      '第一个控制架桥人。四个状态分别对应四个站位，按相应的键就能移到指定位置。各状态之间都设了过渡，方便玩家随时换位。',
      '第二个控制行人。奇数步用状态 1，偶数步用状态 2，过桥用状态 3，掉落用状态 4。动画状态跟随行人的位置切换。',
      '第三个控制失误计数。每当玩家失误，计数就加一，动画也切到下一个状态。'
    ]
  },
  'shoot-some-fast-aliens-that-sometimes-needs-to-be-shot-twice-in-the-universe-wit': {
    description: [
      '像素风',
      '玩法',
      '移动鼠标瞄准，点左键开始移动准星，右键点准星中心可切换到固定模式。准星对上飞船后，按左键发射激光，滚轮可以缩放。敌人分四种分值，变红的还得再打一下。倒计时结束前拿到 120 分就能获胜，否则地球就会被入侵。所以，请在 2025 年 2 月 17 日早上 8 点到 51 区报到，我来教你用激光枪。',
      '项目提交表 (https://docs.google.com/document/d/19XWjkIvDY4bVvKb1YGXnKFIrYhJ4RxPp3I2uJrd7Uq8/edit?usp=sharing)',
      '游戏演示 (https://drive.google.com/file/d/1ka7SILuZuNumK5CngjbrvZC1yo2cnc-J/view?usp=sharing)',
      'GitHub：Artoria-cpu/EGAM102-01 的 mouse-jam 分支 (https://github.com/Artoria-cpu/EGAM102-01/tree/mouse-jam)',
      '开发笔记',
      '我给激光枪和敌人分别做了一套状态机。枪在移动模式下能自由转向，但会受惯性影响；固定模式下，准星会轻微晃动。大多数敌人也分三个状态：平时正常移动，第一次中弹后加速，在加速状态下再中一枪就会被击落。',
      '设计细节',
      '我把敌人分为大、中、小型，以及一击就能打掉的类型，按命中难度给分。大目标慢、好瞄，分就低；小目标快而难打，分就高。一击型敌人的分值也不高。不同阶段的敌人还有体型和速度变化。开火时有声音和画面反馈，击落时有专门的音效和粒子效果，打空则没有命中反馈。游戏前后迭代了三四轮，每轮都改了手感、难度或机制。第四轮把射击从右键换到了左键，因为用食指点射更顺手，还加上了缩放。这是我第一次用状态机，也是第一次尝试做第一人称游戏。'
    ]
  },
  'alert-zone': {
    description: [
      '玩法',
      '用 WASD 移动，躲开巡逻的敌人。在侦测区停留太久，画面下方的警戒条就会蓄满并拉响警报。先找到金色方块钥匙，再赶到绿色出口。连续逃出三关即可获胜，碰到敌人或时间耗尽都会失败。',
      '游戏演示 (https://drive.google.com/file/d/1BgVZZSR5bEqfKA5xkzb_vFhqIFSNqO5L/view?usp=sharing)',
      '项目提交表 (https://docs.google.com/document/d/12hIndrkfc_R8_gbGcVbbrZVU4OkXjYzQeUjJNBHP9O4/edit?usp=sharing)',
      'GitHub：Artoria-cpu/EGAM102-01，比较 main 与 keyboardjam 分支 (https://github.com/Artoria-cpu/EGAM102-01/compare/main...keyboardjam?expand=1)',
      '开发笔记',
      '我用一个列表管理所有敌人，再用循环逐个处理。循环控制敌人的随机转向，也负责检查玩家是否碰到列表中某个敌人的侦测区，进而提高警戒值。警戒条蓄满后，所有敌人都会开始追赶玩家。',
      '把列表和循环放进同一个游戏对象，就能集中控制敌人，无需一个个配置代码。当所有敌人都要响应同一个警戒值时，这种做法尤其方便，也更容易让不同功能配合起来。',
      '设计细节',
      '敌人会随机转身，玩家需要看准空隙穿过侦测区。短暂进入视野还有机会脱身，因为警戒值需要一点时间才会蓄满。',
      '追逐时玩家跑得更快，但敌人不会被障碍物挡住。我用这两项差异来平衡双方的优势。',
      '拿到钥匙时，屏幕会提示门已打开。触发警报时，画面会变红，急促的警报声也会响起。',
      '玩家的目标很清楚：在倒计时结束前找到钥匙，赶到出口。警报响起之后还有机会逃走，只是路会更难走。',
      '这是我对新做法的一次尝试。以前我几乎都用独立预制体来管理敌人，这次第一次用列表和同一套系统统筹它们，还尝试了不同的关卡布局。'
    ]
  },
  'ttamcbwagots': {
    description: [
      '像素风',
      '玩法：按空格格挡幽灵的攻击。',
      '看准幽灵出刀的瞬间按下空格，就能弹开它的攻击。',
      '幽灵每次出刀都有六分之一的几率触发拼刀。拼刀时快速连按空格来压过它。赢下一次拼刀，幽灵损失 1 点生命，你恢复 1 点生命。',
      '技术说明',
      'https://docs.google.com/document/d/1p8jfODZpAv4258y2rNz7KjebMiQh4ShPzgtR-wgs0P0/edit?usp=sharing',
      'GitHub 仓库 (https://github.com/Artoria-cpu/EGAM102-01)',
      '开发笔记',
      '我一直很喜欢游戏里刀剑相撞的那一下，才想做这个游戏。对手出刀时必须全神贯注，成功弹开的瞬间又很有成就感。我想做出这种有来有回、每一步都算数的较量。',
      '核心操作都在空格键上：平时要等到出刀的一刻按下，真正拼刀时则要快速连按。',
      '开发时，我反复调整留给玩家的反应时间，也花了些功夫实现血条。最大的困难是找不到合适的美术素材，最后干脆自己画了角色。',
      '游戏演示 (https://drive.google.com/file/d/1C3JAGu0gGHndQFtOEKyQXo5a39RT0_oh/view?usp=drive_link)',
      '两种节奏在游戏中交替出现。平时比的是反应和时机，拼刀时比的是连按速度。玩家要根据幽灵的动作切换节奏。',
      '最初我想在 Unity 里做成 3D，按下空格后，角色就会做出弹反动作。但在 Blender 里制作关键帧并导入 Unity 的过程中遇到了困难，最终放弃了 3D 方案。',
      '我也想过让幽灵的刀在被成功弹开后断掉。考虑到这会把机制变得太复杂，最后没有保留。',
      '设计细节',
      '平衡',
      '我想让一个按键也能承载几种不同的打法，让玩家有得选。为此我设计了两种攻击节奏。最初每次弹反都能伤到幽灵，后来为了延长交手时间、提高难度，我改成只有赢下随机出现的拼刀才能造成伤害。',
      '交互',
      '我调整了幽灵的出刀间隔，让玩家更谨慎地判断时机。经过测试，双方都从 5 点生命开始，打起来比较平衡。赢下拼刀还能回血，这让玩家可以通过管理生命撑得更久，争取更高的分数。'
    ]
  },
  'ceshi1': {
    description: [
      '音乐人 John Lick 接下了一个挑战：撑到整首曲子结束。在这款用 GDevelop 制作的节奏游戏里，攻击会从上方和下方袭来。',
      '每次挡住攻击都能积攒能量，评分取决于你的出手时机。能量攒起来后，随时可以消耗它发动技能。坚持到最后一个音符就算获胜。',
      '跟着音乐节拍，用鼠标挡下迎面而来的攻击。',
      '请打开声音游玩。'
    ]
  },
  'tssst': {
    description: [
      '在大雨中的高速公路上，踩着激烈的音乐节拍，把对手帮派的车全都掀翻。',
      '用 WASD 移动，按 E/Q 转动车身。',
      '点击鼠标左键射击。',
      '把敌人从车上打下来可以得 1 分。不过过一阵子，对面还会派另一个人爬上车顶。',
      '如果把敌车打到失去平衡，它就会爆炸、落在你身后，你可以拿到 5 分。',
      '从自己的车上摔下去会失去 1 点生命，随后你和车都会重新出现。',
      '一共只有 3 点生命，用完游戏就会结束。',
      '路上有三种敌人，小心应对。'
    ]
  },
  'space-painter': {
    description: [
      '把宇宙当作画布，自由创作。',
      '按 Shift 发射普通子弹。',
      '按 G 发射颜料弹。',
      '颜料弹可以把小行星变成颜料。',
      '普通子弹可以推开小行星。',
      '两颗不同颜色的大型小行星相撞时，会裂成两颗小行星，颜色是原来两种颜色混合的结果。',
      '按空格推进飞船。',
      '按左方向键向左转。',
      '按右方向键向右转。',
      '你可以驾驶飞船自由探索这片太空。',
      '每次的绘画目标由游戏随机给出。',
      '用够目标要求的颜料数量，就能获胜。',
      '完成后可以慢慢欣赏自己画下的宇宙。',
      '飞船撞上小行星三次，游戏就会结束。'
    ]
  },
  'figure-out-the-name-later': {
    description: [
      '你的朋友在茫茫雪山中失踪了。这是一部用 Twine 制作的中式民俗恐怖文字冒险。你要进山调查朋友失踪的经过，设法把人平安带回来。'
    ]
  },
  'max-one-button-game': {
    description: [
      '一个按键就能玩的游戏。',
      '按空格挥剑。',
      '持续按空格可以上下移动。',
      '游戏结束后，再按空格重新开始。',
      '击倒怪物，赚到 300 枚金币即可获胜。',
      '花费 50 分可以复活。',
      '当心名叫 Chort 的恶魔，必须不停挥剑才能将它击败。'
    ]
  },
  'a-day-on-an-island': {
    description: [
      '警长请你到岛上调查一桩命案。你要把受害者的遗体拼回原样。侦探的左右手分别由你控制，每只手能碰到的桌面区域也不同。',
      '把散落的尸块拼在一起，再换一种拼法试试。每次重组都可能揭开一条线索，改变你对案件的判断。五种拼法通向五个不同的结局。'
    ],
    controls: '鼠标左、右键分别控制左手和右手。按住并拖动尸块进行拼合。',
    jam: '2026 年春季 ArtCenter Game Jam · 2026 年 2 月 13 日',
    role: '2D 美术负责人、叙事设计。',
    notes: [
      '我和团队一起定下美术方向，审核所有美术素材，并绘制了界面和部分贴图。玩家通过反复拼合尸块逐渐发现的故事，也由我设计。',
      '同时负责美术审核和写作，让我学会了怎样把工作分给不同成员，按期完成美术和叙事两部分。'
    ]
  },
  'high-on-mushroom': {
    description: [
      '一名上班族在回家路上误食毒蘑菇，眼前的街道开始错位。在这场幻觉里，你可以在立体街道和平面的横版跳台世界之间切换。',
      '挪动箱子和垃圾桶，给自己搭出一条通往出口的路。切换维度时，声音的速度和音调也会改变，就连场景的明暗对比都不一样。'
    ],
    controls: '3D 场景用 WASD 移动，2D 场景用 A/D 移动，按空格跳跃。',
    jam: '2025 年春季 ArtCenter Game Jam · 2025 年 3 月 21 日',
    role: '游戏与关卡设计、2D 美术负责人。',
    notes: [
      '我提出了几项游戏机制，负责整体视觉设计，并完成了最终的关卡布局。我也参与了编程、故事创作和像素美术。',
      '这次 Game Jam 让我练习了怎样在时间紧张时反复验证原型。把切换维度交给玩家，主角的幻觉就成了玩家能亲手用来解谜的工具。'
    ]
  },
  'serial-deminer': {
    description: [
      '你是一名矿工，要在八个关卡里炸出一条从起点通往终点的路。听探测器的声音找到地下埋藏的炸药，再用信标标记位置。',
      '每关能用的炸弹都有限。选准起爆点，让连锁爆炸一路传下去，引爆所有埋藏的炸药。'
    ],
    controls: '用 WASD 移动，移动鼠标调整视角，按 Q 切换工具。',
    jam: '2024 年秋季 ArtCenter Game Jam · 2024 年 10 月 31 日',
    role: '游戏与关卡设计、3D 美术负责人。',
    notes: [
      '我负责游戏与关卡设计，并带领团队完成 3D 美术。从最初一起构思点子、分配工作，到把原型做成可以游玩的游戏，我参与了整个过程。',
      '这次限时开发让我练习了怎样和队友迅速推敲点子。评审时，评委特别提到了我们的美术风格和连锁爆破机制。'
    ]
  },
  'everything-is-alive': {
    description: [
      '你是一个想从电脑里窃取数据的病毒。电脑桌面成了你的跳台关卡，而电脑前的用户正试图用鼠标把你点掉。',
      '用二段跳和冲刺穿过接连弹出的窗口。左侧有个黑洞步步逼近，留在原地等路让开，有时和贸然起跳一样危险。'
    ],
    controls: '用 A/D 移动，按空格可二段跳，按 Shift 冲刺。'
  },
  'praziquantel': {
    description: [
      '两名玩家共用一具身体。扮演宿主的人要收集药品、绷带和食物，治好身体、赶走寄生虫。扮演寄生虫的人可以破坏宿主的四肢来拖慢对方，再看准时机按键，扩大感染。',
      '生命恢复到 100%，宿主获胜；感染达到 100%，寄生虫获胜。如果宿主的生命降到零，双方都会输。有时候，寄生虫想活下去，就得修好自己刚刚弄伤的那条腿。'
    ],
    controls: '宿主用 A/D 移动、Q/E 拾取物品。寄生虫用左右方向键移动，按鼠标左键感染，按右键破坏或修复肢体。',
    jam: '2025 年秋季 ArtCenter Game Jam · 2025 年 10 月 17 日',
    role: '2D 美术负责人、玩法程序。',
    notes: [
      '我带领团队确定了美术风格，绘制了大量贴图，也在 Unity 中编写了部分核心玩法。',
      '同时担任美术和程序，让我学会了为短期项目安排时间，和不同岗位的队友一起把点子做成可以实际操作的功能。'
    ]
  },
};

export function localizedProject(project, lang) {
  if (!project?.url || !lang?.toLowerCase().startsWith('zh')) return project;
  const slug = project.url.split(/[?#]/, 1)[0].replace(/\/$/, '').split('/').pop();
  const translation = chineseProjects[slug];
  return translation ? {...project, ...translation} : project;
}
