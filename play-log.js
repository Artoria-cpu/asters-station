import {tr,isChinese,onLanguageChange} from './site-language.js';

// About, page 4: every game I have played, from a spreadsheet I keep. Grouped into shelves; each row shows the
// name in both languages, a bar for hours played, achievement progress, and a stamp for a perfect run.
// Hours: a number, or null when the game keeps no meaningful count. ach: [unlocked, total] or null.
const S={
  souls:['Soulslike','魂系'],strategy:['Strategy','策略'],rpg:['RPG','角色扮演'],action:['Action & shooters','动作与射击'],
  puzzle:['Puzzle & indie','解谜与独立'],rogue:['Roguelike','肉鸽'],multi:['Multiplayer','多人'],vn:['Visual novels','视觉小说'],
  sandbox:['Sandbox, sim & more','沙盒、模拟及其他'],live:['Live games','长线游戏']
};
const T={
  action:['Action','动作'],side:['2D','横版'],x4:['4X','4X'],auto:['Auto-battler','自走棋'],anime:['Anime','二次元'],td:['Tower defense','塔防'],
  story:['Story','剧情'],turn:['Turn-based','回合'],card:['Card','卡牌'],base:['Base-building','基建'],moba:['MOBA','MOBA'],
  asym:['Asymmetric horror','非对称对抗'],strat:['Strategy','策略'],open:['Open world','开放世界'],sim:['Life sim','模拟'],
  puzzle:['Puzzle','解谜'],survival:['Survival','生存'],shooter:['Shooter','射击'],sandbox:['Sandbox','沙盒'],
  mgmt:['Management','模拟经营'],rhythm:['Rhythm','音游'],indie:['Indie','独立'],coop:['Co-op','合作'],party:['Party','欢乐'],
  comp:['Competitive','竞技'],rogue:['Roguelike','肉鸽'],vn:['Visual novel','视觉小说'],film:['Interactive film','互动电影'],idle:['Idle','挂机']
};
const g=(s,zh,en,tags,hours,ach,note,perfect)=>({s,zh,en,tags,hours,ach,note,perfect:perfect??(!!ach&&ach[0]===ach[1])});
const games=[
  g('souls','艾尔登法环','Elden Ring',['action'],150,[42,42]),
  g('souls','黑暗之魂3','Dark Souls III',['action'],80,[43,43]),
  g('souls','黑神话：悟空','Black Myth: Wukong',['action'],63,[81,81]),
  g('souls','黑暗之魂','Dark Souls: Remastered',['action'],64,[41,41]),
  g('souls','装甲核心6','Armored Core VI: Fires of Rubicon',['action'],40,[30,30]),
  g('souls','匹诺曹的谎言','Lies of P',['action'],35.2,[42,42],['Base game','本体']),
  g('souls','嗜血代码','Code Vein',['action'],45,[43,43]),
  g('souls','无限机兵','AI LIMIT',['action'],30,[39,39]),
  g('souls','只狼','Sekiro: Shadows Die Twice',['action'],60,[27,34]),
  g('souls','空洞骑士','Hollow Knight',['side'],40,[39,63]),
  g('souls','Ender Lilies: Quietus of the Knights','Ender Lilies: Quietus of the Knights',['side'],23,[38,38]),
  g('souls','Ender Magnolia: Bloom in the Mist','Ender Magnolia: Bloom in the Mist',['side'],20,[34,40]),
  g('strategy','文明5','Sid Meier’s Civilization V',['x4'],350,[67,286]),
  g('strategy','文明7','Sid Meier’s Civilization VII',['x4'],133,[12,137]),
  g('strategy','Super Auto Pets','Super Auto Pets',['auto'],1.2,null,['No achievements yet','官方尚未有成就']),
  g('rpg','博德之门3','Baldur’s Gate 3',['strat'],130,[32,54]),
  g('rpg','天国拯救2','Kingdom Come: Deliverance II',['open'],34.7,[16,83],['Still playing','还在游玩中']),
  g('rpg','女神异闻录5','Persona 5 Royal',['sim'],80,[53,53]),
  g('rpg','刺客信条 奥德赛','Assassin’s Creed Odyssey',['action'],90,null),
  g('rpg','刺客信条 起源','Assassin’s Creed Origins',['action'],60,null),
  g('rpg','刺客信条 大革命','Assassin’s Creed Unity',['action'],30,null),
  g('rpg','生化危机8 村庄','Resident Evil Village',['action'],18,[25,56]),
  g('rpg','生化危机4 重制版','Resident Evil 4 (Remake)',['action'],30,[32,46]),
  g('rpg','生化危机9','Resident Evil Requiem',['action'],23.6,[37,49]),
  g('rpg','星之卡比：探索发现','Kirby and the Forgotten Land',['puzzle'],null,null,['Every Waddle Dee rescued','瓦豆鲁迪全齐'],true),
  g('rpg','废墟图书馆','Library of Ruina',['card'],93,[53,76]),
  g('rpg','怪物猎人 世界','Monster Hunter: World',['action'],40,[22,100]),
  g('rpg','赛博朋克2077','Cyberpunk 2077',['open'],90,[31,57]),
  g('rpg','绯红结系','Scarlet Nexus',['action'],26,[26,53]),
  g('rpg','Control','Control',['action'],30,[48,67]),
  g('action','逃离鸭科夫','Escape from Duckov',['survival'],14.2,[22,55]),
  g('action','泰坦陨落2','Titanfall 2',['shooter'],10,[30,50]),
  g('action','生化奇兵','BioShock',['shooter'],15,[36,65]),
  g('action','影之刃0','Phantom Blade Zero',['action'],44,[66,66]),
  g('puzzle','艾迪芬奇的回忆','What Remains of Edith Finch',['indie'],3,[2,9]),
  g('puzzle','奥伯拉丁的回归','Return of the Obra Dinn',['indie'],8.2,[15,16]),
  g('puzzle','闰跃之年','Leap Year',['indie'],3.4,[14,19]),
  g('puzzle','Öoo','Öoo',['indie'],4.2,[12,12]),
  g('puzzle','巴别塔圣歌','Chants of Sennaar',['indie'],8.5,[25,25]),
  g('puzzle','Superhot','Superhot',['action'],10.8,[10,26]),
  g('puzzle','小小梦魇','Little Nightmares',['puzzle'],null,null),
  g('puzzle','小小梦魇2','Little Nightmares II',['puzzle'],null,null),
  g('puzzle','三伏','Sanfu',['indie'],4,[8,9]),
  g('puzzle','烟火','Firework',['indie'],2.9,[10,10]),
  g('puzzle','8号出口','The Exit 8',['indie'],1.1,[2,2]),
  g('puzzle','红怪','Carrion',['indie'],5.6,[12,12]),
  g('puzzle','无人','There Exists Nobody',['indie'],1.2,[7,9]),
  g('puzzle','永不结束的星期一：梦想和死线','Endless Monday: Dreams and Deadlines',['indie'],5.7,[29,55],['100% of the base game','本体全成就'],true),
  g('puzzle','人格解体','Depersonalization',['indie'],15,[5,122]),
  g('puzzle','There Is No Game','There Is No Game: Wrong Dimension',['indie'],6.4,[23,34]),
  g('puzzle','遗忘之城','The Forgotten City',['action'],5.6,[29,40]),
  g('multi','YapYap','YapYap',['coop'],3.9,null,['No achievements yet','官方尚未有成就']),
  g('multi','The Finals','The Finals',['shooter'],6.9,[14,50]),
  g('multi','胡闹厨房','Overcooked',['party'],null,null),
  g('multi','你画我猜','Draw & Guess',['party'],10.3,null),
  g('multi','人类一败涂地','Human: Fall Flat',['party'],5.8,[13,143]),
  g('multi','双人成行','It Takes Two',['puzzle'],20,[9,20]),
  g('multi','双影奇境','Split Fiction',['coop'],16.6,[5,20],['Finished; didn’t chase achievements','都打完了，成就没有刻意收集']),
  g('multi','Reanimal','Reanimal',['coop'],6,null),
  g('multi','恐鬼症','Phasmophobia',['puzzle'],14.5,[8,54]),
  g('multi','糖豆人','Fall Guys',['comp'],12.6,[14,34]),
  g('multi','国王：两位君主','Kingdom Two Crowns',['coop'],6.6,[8,46]),
  g('rogue','杀戮尖塔2','Slay the Spire 2',['card'],17.8,null,['No achievements yet','官方尚未有成就']),
  g('rogue','暖雪','Warm Snow',['rogue'],33.7,[50,158]),
  g('rogue','元气骑士','Soul Knight',['rogue'],null,null),
  g('rogue','吸血鬼幸存者','Vampire Survivors',['rogue'],41.9,[131,243]),
  g('rogue','Hades','Hades',['rogue'],25,[6,49]),
  g('vn','主播女孩重度依赖','Needy Streamer Overload',['vn'],4.3,[14,33]),
  g('vn','魔法使之夜','Witch on the Holy Night',['vn'],8,null),
  g('vn','纸房子','Sweet Home',['vn'],6,[10,17]),
  g('vn','赛博朋克酒保行动','VA-11 Hall-A: Cyberpunk Bartender Action',['vn'],4.6,[8,34]),
  g('vn','人狼村之谜','Raging Loop',['vn'],null,null),
  g('vn','葬花：暗黑桃花源','Lay a Beauty to Rest: The Darkness Peach Blossom Spring',['vn'],4.5,[34,34]),
  g('vn','隐形守护者','The Invisible Guardian',['film'],null,null),
  g('sandbox','我的世界','Minecraft',['sandbox'],null,null,['Ten years and counting','玩了 10 年']),
  g('sandbox','泰拉瑞亚','Terraria',['sandbox','side'],23,[49,155]),
  g('sandbox','脑叶公司','Lobotomy Corporation',['mgmt'],75,null),
  g('sandbox','密教模拟器','Cultist Simulator',['mgmt'],14,[9,83]),
  g('sandbox','Muse Dash','Muse Dash',['rhythm'],40,[29,39]),
  g('sandbox','Task Bar Hero','TBH: Task Bar Hero',['idle'],null,[24,80]),
  g('live','原神','Genshin Impact',['anime','action'],null,null,['Adventure Rank 58','冒险等级 58']),
  g('live','明日方舟','Arknights',['anime','td'],null,null,['Lv. 113','等级 113']),
  g('live','命运冠位指定','Fate/Grand Order',['anime','story'],null,null,['Lv. 134','等级 134']),
  g('live','崩坏：星穹铁道','Honkai: Star Rail',['anime','turn'],null,null,['Trailblaze Lv. 60','开拓等级 60']),
  g('live','鸣潮','Wuthering Waves',['anime','action'],null,null,['Union Lv. 40','联觉等级 40']),
  g('live','重返未来1999','Reverse: 1999',['anime','card'],null,null,['Lv. 30','等级 30']),
  g('live','明日方舟：终末地','Arknights: Endfield',['anime','action','base'],null,null),
  g('live','王者荣耀','Honor of Kings',['moba'],null,null,['Rank: Supreme King','最强王者']),
  g('live','决战平安京','Onmyoji Arena',['moba'],null,null,['Rank: Onmyoji Master','阴阳大师']),
  g('live','黎明杀机','Dead by Daylight',['asym'],122,null,['Gold grade','黄段'])
];
const ORDER=['souls','rpg','strategy','puzzle','action','rogue','multi','vn','sandbox','live'];

export function initPlayLog(section){
  if(!section)return;
  const doc=section.ownerDocument,host=section.querySelector('[data-playlog]');
  if(!host)return;
  let shelf='all';
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  const L=pair=>tr(pair[0],pair[1],doc);
  const counted=games.filter(x=>typeof x.hours==='number');
  const totalHours=Math.round(counted.reduce((a,x)=>a+x.hours,0));
  const perfects=games.filter(x=>x.perfect).length;
  const maxH=Math.max(...counted.map(x=>x.hours));
  function row(x){
    const zh=isChinese(doc),li=el('li','pl-row'+(x.perfect?' is-perfect':''));
    const name=el('div','pl-name');
    name.append(el('b','',zh?x.zh:x.en));
    if(x.zh!==x.en)name.append(el('span','pl-alt',zh?x.en:x.zh));
    const tags=el('div','pl-tags',x.tags.map(k=>L(T[k])).join(' · '));
    const hours=el('div','pl-hours');
    if(typeof x.hours==='number'){
      const bar=el('i','pl-bar');bar.style.setProperty('--w',(Math.sqrt(x.hours/maxH)*100).toFixed(1)+'%');
      hours.append(bar,el('span','pl-h',(x.hours%1?x.hours.toFixed(1):x.hours)+tr(' h',' 小时',doc)));
    }else hours.append(el('span','pl-h pl-h--none',tr('—','—',doc)));
    const ach=el('div','pl-ach');
    if(x.ach){
      const p=x.ach[0]/x.ach[1];
      const meter=el('i','pl-meter');meter.style.setProperty('--p',(p*100).toFixed(1)+'%');
      ach.append(meter,el('span','pl-a',x.ach[0]+'/'+x.ach[1]));
    }
    const note=el('div','pl-note',x.note?L(x.note):'');
    li.append(name,tags,hours,ach,note);
    if(x.perfect)li.append(el('span','pl-stamp',tr('100%','全成就',doc)));
    return li;
  }
  function render(){
    host.replaceChildren();
    const head=el('header','pl-head');
    const title=el('h3','pl-title');title.id='playlog-title';
    title.append(el('span','pl-eyebrow',tr('ABOUT · 04','关于 · 04',doc)),doc.createTextNode(tr('Play Log.','游玩记录',doc)));
    const lead=el('p','pl-lead',tr('Every game I have played and kept a record of: how long, how far, and which ones I finished to the last achievement.','我玩过并记录下来的游戏：玩了多久、走到哪一步，以及哪些打到了全成就。',doc));
    const stats=el('dl','pl-stats');
    for(const [n,l] of [[games.length,['games','游戏']],[totalHours.toLocaleString('en-US')+'+',['hours logged','记录时长（小时）']],[perfects,['perfect runs','全成就']]]){
      const d=el('div','pl-stat');d.append(el('dt','',L(l)),el('dd','',String(n)));stats.append(d);
    }
    const shelves=el('div','pl-shelves');
    const chips=el('div','pl-chips');chips.setAttribute('role','group');chips.setAttribute('aria-label',tr('Filter by genre','按类型筛选',doc));
    for(const key of ['all',...ORDER]){
      const b=el('button','pl-chip',key==='all'?tr('All','全部',doc):L(S[key]));b.type='button';
      b.dataset.shelf=key;b.setAttribute('aria-pressed',String(shelf===key));
      if(key!=='all')b.append(el('small','',' '+games.filter(x=>x.s===key).length));
      b.addEventListener('click',()=>{
        if(shelf===key)return;
        shelf=key;
        for(const chip of chips.children)chip.setAttribute('aria-pressed',String(chip.dataset.shelf===key));
        drawShelves(shelves);
      });
      chips.append(b);
    }
    head.append(title,lead,stats,chips);
    const legend=el('div','pl-legend');
    legend.append(el('span','',tr('Game','游戏',doc)),el('span','',tr('Genre','类型',doc)),el('span','',tr('Hours','时长',doc)),el('span','',tr('Achievements','成就',doc)),el('span','',tr('Notes','备注',doc)));
    host.append(head,legend,shelves);
    drawShelves(shelves);
  }
  function drawShelves(shelves){
    const groups=doc.createDocumentFragment();
    for(const key of ORDER){
      if(shelf!=='all'&&shelf!==key)continue;
      const list=games.filter(x=>x.s===key);
      const group=el('section','pl-shelf');
      const h=el('h4','pl-shelf-title',L(S[key]));h.append(el('small','',String(list.length).padStart(2,'0')));
      const ol=el('ol','pl-list');ol.append(...list.map(row));
      group.append(h,ol);groups.append(group);
    }
    shelves.replaceChildren(groups);
  }
  render();
  onLanguageChange(render,doc);
}
initPlayLog(document.getElementById('playlog'));
