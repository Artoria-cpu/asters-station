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
  const win=doc.defaultView,reduce=win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let shelf='all',observer=null,open=false;
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  const L=pair=>tr(pair[0],pair[1],doc);
  const counted=games.filter(x=>typeof x.hours==='number');
  const totalHours=Math.round(counted.reduce((a,x)=>a+x.hours,0));
  const perfects=games.filter(x=>x.perfect).length;
  const maxH=Math.max(...counted.map(x=>x.hours));
  const top=counted.reduce((a,x)=>x.hours>a.hours?x:a);
  const fmtH=h=>h%1?h.toFixed(1):String(h);
  // Things that come in as they reach the screen: rows rise, bars fill, numbers count up.
  const watch=n=>{if(reduce||!observer){n.classList.add('is-in');return;}observer.observe(n);};
  function countUp(node){
    const end=+node.dataset.count,dec=node.dataset.dec|0,suffix=node.dataset.suffix||'';
    if(reduce||!end){node.textContent=end.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})+suffix;return;}
    const t0=win.performance.now(),dur=900;
    const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-(1-k)**3;node.textContent=(end*e).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})+suffix;if(k<1)win.requestAnimationFrame(step);};
    win.requestAnimationFrame(step);
  }
  function row(x,i){
    const zh=isChinese(doc),li=el('li','pl-row'+(x.perfect?' is-perfect':''));
    li.style.setProperty('--i',String(i%12));
    const name=el('div','pl-name');
    name.append(el('b','',zh?x.zh:x.en));
    const sub=[x.zh!==x.en?(zh?x.en:x.zh):null,x.tags.map(k=>L(T[k])).join(' / ')].filter(Boolean);
    name.append(el('span','pl-sub',sub.join('  ·  ')));
    if(x.note)name.append(el('span','pl-note',L(x.note)));
    const hours=el('div','pl-hours');
    if(typeof x.hours==='number'){
      const bar=el('i','pl-bar');bar.style.setProperty('--w',(Math.sqrt(x.hours/maxH)*100).toFixed(1)+'%');
      const n=el('span','pl-h',fmtH(x.hours));n.dataset.count=String(x.hours);n.dataset.dec=x.hours%1?'1':'0';
      hours.append(bar,n,el('small','',tr('h','小时',doc)));
    }else hours.append(el('span','pl-h pl-h--none','—'));
    const ach=el('div','pl-ach');
    if(x.ach){
      const meter=el('i','pl-meter');meter.style.setProperty('--p',(x.ach[0]/x.ach[1]*100).toFixed(1)+'%');
      ach.append(el('span','pl-a',x.ach[0]+' / '+x.ach[1]),meter);
    }
    li.append(name,hours,ach);
    if(x.perfect){const st=el('span','pl-stamp',tr('100%','全成就',doc));st.style.setProperty('--r',((i*37%15)-10)+'deg');li.append(st);}
    return li;
  }
  function render(){
    observer?.disconnect();
    observer=reduce||!('IntersectionObserver' in win)?null:new win.IntersectionObserver(entries=>{
      for(const e of entries){if(!e.isIntersecting)continue;e.target.classList.add('is-in');observer.unobserve(e.target);
        e.target.querySelectorAll('[data-count]').forEach(countUp);}
    },{rootMargin:'0px 0px -8% 0px',threshold:.12});
    host.replaceChildren();
    const zh=isChinese(doc);
    // The poster: a huge title set across the sheet, a giant outlined number behind it, and stickers stuck on top.
    const head=el('header','pl-head');
    const ghost=el('span','pl-ghost',totalHours.toLocaleString('en-US'));
    ghost.setAttribute('aria-hidden','true');head.append(ghost);
    const eyebrow=el('p','pl-eyebrow',tr('ABOUT · 04 — EVERYTHING I PLAYED','关于 · 04 —— 我玩过的一切',doc));
    const title=el('h3','pl-title');title.id='playlog-title';
    title.setAttribute('aria-label',tr('Play Log.','游玩记录',doc));
    const words=zh?['游玩','记录']:['PLAY','LOG.'];
    words.forEach((w,wi)=>{const line=el('span','pl-line');[...w].forEach((ch,ci)=>{const c=el('span','pl-ch',ch);c.style.setProperty('--d',String(wi*4+ci));line.append(c);});title.append(line);});
    const stickers=el('div','pl-stickers');
    const stk=(cls,big,small,count,suffix='')=>{const s=el('div','pl-sticker '+cls);const b=el('b','',big);if(count!=null){b.dataset.count=String(count);b.dataset.suffix=suffix;}s.append(b,el('span','',small));return s;};
    stickers.append(
      stk('s-a','0',tr('games logged','款游戏',doc),games.length),
      stk('s-b','0',tr('hours on the clock','小时游玩时长',doc),totalHours,'+'),
      stk('s-c','★ 0',tr('perfect runs','款全成就',doc),null));
    stickers.lastChild.querySelector('b').textContent='★ '+perfects;
    const most=el('div','pl-most');
    most.append(el('span','',tr('MOST PLAYED','玩得最久',doc)),el('b','',zh?top.zh:top.en),el('em','',fmtH(top.hours)+tr(' h',' 小时',doc)));
    const lead=el('p','pl-lead',tr('Every game I have played and kept a record of: how long, how far, and which ones I took to the last achievement.','我玩过并记录下来的每一款游戏：玩了多久、走到哪一步，以及哪些一路打到了最后一个成就。',doc));
    const chips=el('div','pl-chips');chips.setAttribute('role','group');chips.setAttribute('aria-label',tr('Filter by genre','按类型筛选',doc));
    for(const key of ['all',...ORDER]){
      const b=el('button','pl-chip',key==='all'?tr('All','全部',doc):L(S[key]));b.type='button';
      b.dataset.shelf=key;b.setAttribute('aria-pressed',String(shelf===key));
      b.append(el('small','',String(key==='all'?games.length:games.filter(x=>x.s===key).length)));
      b.addEventListener('click',()=>{
        if(shelf===key)return;
        shelf=key;
        for(const chip of chips.children)chip.setAttribute('aria-pressed',String(chip.dataset.shelf===shelf));
        for(const group of shelves.children)group.hidden=shelf!=='all'&&group.dataset.shelf!==shelf;
      });
      chips.append(b);
    }
    head.append(eyebrow,title,stickers,most,lead);
    host.append(head);
    watch(head);
    // The log itself is sealed in an envelope under the poster: a cobalt flap with a wax seal. Clicking the flap
    // folds it up and lets the letter (filters + shelves) slide out; the flap, or the tab that follows you down the
    // list, folds it closed again.
    const env=el('div','pl-env'+(open?' is-open':''));
    const flap=el('button','pl-flap');flap.type='button';flap.setAttribute('aria-controls','pl-letter');
    const NS='http://www.w3.org/2000/svg';
    const face=(cls,points)=>{const f=el('span','pl-flap-face '+cls);const svg=doc.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 100 40');
      svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');const poly=doc.createElementNS(NS,'polygon');poly.setAttribute('points',points);
      poly.setAttribute('vector-effect','non-scaling-stroke');svg.append(poly);f.append(svg);return f;};
    const front=face('is-front','0,0 100,0 50,40'),back=face('is-back','0,40 100,40 50,0');
    const seal=el('span','pl-seal');seal.append(el('i','','▼'));
    front.append(seal,el('span','pl-flap-say',tr('OPEN THE LOG','拆开看看',doc)));
    back.append(el('span','pl-flap-say',tr('▲ FOLD IT BACK','▲ 收起来',doc)));
    flap.append(front,back);
    const folds=el('span','pl-env-folds');folds.setAttribute('aria-hidden','true');
    const fsvg=doc.createElementNS(NS,'svg');fsvg.setAttribute('viewBox','0 0 100 100');fsvg.setAttribute('preserveAspectRatio','none');
    for(const pts of ['0,100 50,38','100,100 50,38']){const l=doc.createElementNS(NS,'polyline');l.setAttribute('points',pts);l.setAttribute('vector-effect','non-scaling-stroke');fsvg.append(l);}
    folds.append(fsvg);
    const count=el('span','pl-env-count',games.length+tr(' GAMES INSIDE',' 款游戏在里面',doc));
    const letter=el('div','pl-letter');letter.id='pl-letter';
    const inner=el('div','pl-letter-in'),page=el('div','pl-letter-page');
    const fold=el('button','pl-fold',tr('▲ Fold it back','▲ 收起',doc));fold.type='button';fold.setAttribute('aria-controls','pl-letter');
    const sync=()=>{env.classList.toggle('is-open',open);flap.setAttribute('aria-expanded',String(open));fold.setAttribute('aria-expanded',String(open));
      flap.setAttribute('aria-label',open?tr('Fold the play log away','收起游玩记录',doc):tr('Open the play log','展开游玩记录',doc));letter.inert=!open;};
    flap.addEventListener('click',()=>{open=!open;sync();});
    fold.addEventListener('click',()=>{open=false;sync();
      const top=env.getBoundingClientRect().top;if(top<0)win.scrollTo({top:win.scrollY+top-win.innerHeight*.3,behavior:reduce?'auto':'smooth'});flap.focus({preventScroll:true});});
    page.append(chips);inner.append(page);letter.append(inner);
    env.append(folds,count,flap,letter);host.append(env);
    const shelves=el('div','pl-shelves');
    for(const key of ORDER){
      const list=games.filter(x=>x.s===key);
      const group=el('section','pl-shelf');group.dataset.shelf=key;group.hidden=shelf!=='all'&&shelf!==key;
      const h=el('h4','pl-shelf-title');
      h.append(el('span','pl-shelf-no',String(ORDER.indexOf(key)+1).padStart(2,'0')),el('span','pl-shelf-name',L(S[key])),el('span','pl-shelf-count',list.length+tr(' games',' 款',doc)));
      const ol=el('ol','pl-list');list.forEach((x,i)=>ol.append(row(x,i)));
      group.append(h,ol);shelves.append(group);
      watch(h);ol.querySelectorAll('.pl-row').forEach(watch);
    }
    page.append(shelves,fold);sync();
    if(reduce||!observer)host.querySelectorAll('[data-count]').forEach(countUp);
  }
  render();
  onLanguageChange(render,doc);
}
initPlayLog(document.getElementById('playlog'));
