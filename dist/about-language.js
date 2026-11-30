import {isChinese,onLanguageChange} from './site-language.js';

// Translate the original text nodes in place. The route's inline game titles,
// marquee artwork, credit links and all GSAP targets keep their identity.
const copy = [
  ['ABOUT ME', '关于我'], ['WIREFRAME / 01', '线框 / 01'],
  ['PLAYTEST #12 — FEEL: OK', '试玩 #12 · 手感良好'],
  ['PROTOTYPE · ASTER STATION · V0.3 ·', '原型 · ASTER 小站 · V0.3 ·'],
  ['BUILD 1127 · NOT FINAL · PLAYTEST ·', '版本 1127 · 开发中 · 试玩 ·'],
  ['Behind the screen, I’m Aster. Max Wang.', '屏幕背后，我是 Aster，Max Wang。'],
  ['Game design · Systems · Combat loops · Economy · Unity · JavaScript · Arduino', '游戏设计 · 系统策划 · 战斗循环 · 经济系统 · Unity · JavaScript · Arduino'],
  ['ABOUT ME ✱ ASTER ✱ PLAYER ONE ✱ BEHIND THE SCREEN ✱', '关于我 ✱ ASTER ✱ 一号玩家 ✱ 屏幕背后 ✱'],
  ['ABOUT · P1','档案 · P1'], ['ABOUT:', '关于'], ['ME','我'], ['So,','那么，'],
  ['PLAY(', '试玩('], [')TEST', ')测试'], ['come play with me','一起来玩吧'],
  ['to build worlds together','一起创造游戏世界'], ['designed by aster','Aster 设计'], ['for players','为玩家而作'],
  ['the','那些'], ['unfinished','未完成的'], ['levels.','关卡。'], ['PLAYER','玩家'], ['ONE','一号'],
  ['アスター','阿斯特'], ['ゲームデザイン','游戏策划'], ['P1 ★ ready','P1 ★ 已就绪'], ['SAVE 01','存档 01'],
  ['GAME DESIGN ✱ SYSTEMS ✱ LOOPS ✱ PRESS START ✱','游戏设计 ✱ 系统 ✱ 循环 ✱ 按下开始 ✱'],
  ['LOOP · 03','循环 · 03'], ['GAME:','游戏'], ['DESIGN','设计'], ['play','游玩'],
  ['systems · economy','系统 · 经济'], ['PRESS(','按下('], [')START',')开始'], ['insert coin','投入硬币'],
  ['to continue','继续游戏'], ['input → action','输入 → 行动'], ['→ feedback','→ 反馈'], ['CONTINUE?','是否继续？'],
  ['combat loops','战斗循环'], ['& towers','与防御塔'], ['LEVEL','等级'], ['UP','提升'], ['COMBO','连击'],
  ['PERSON 01 · ASTER','人物 01 · ASTER'], ['Profile','个人档案'],
  ['01 ROLE','01 职业'], ['Game Designer','游戏设计师'], ['02 NOW · PASADENA','02 现就读 · 帕萨迪纳'],
  ['2024—2028 · ArtCenter College of Design','2024—2028 · 艺术中心设计学院'],
  ['03 BEFORE · NEW YORK','03 曾就读 · 纽约'], ['2022—2023 · School of Visual Arts','2022—2023 · 纽约视觉艺术学院'],
  ['04 ENGINES','04 游戏引擎'], ['05 3D','05 三维制作'], ['06 STORY + CODE','06 叙事与编程'],
  ['Experience.','实习经历'], ['Honor of Kings','王者荣耀'], ['Gutang Animation','古藤动漫'], ['Qixun Xinyou','奇迅新游'],
  ['Tencent · TiMi L1 Studio. Designed and built three event-mode demos over 12 playtested iterations, and reviewed unreleased features with system notes.',
    '在腾讯天美 L1 工作室设计并制作了三个活动玩法原型，经过 12 轮试玩迭代。参与评审尚未上线的功能，并记录系统设计意见。'],
  ['System Design Intern · 2026.05 – 2026.09','系统策划实习生 · 2026.05 – 2026.09'],
  ['Guangzhou. Learned the VFX pipeline and tools on production work, and followed ad mini games from pitch to launch.',
    '在广州参与实际项目，学习特效制作流程与工具，并跟进广告小游戏从提案到上线的全过程。'],
  ['VFX · Tech Art Intern · 2025.07 – 2025.08','特效与技术美术实习生 · 2025.07 – 2025.08'],
  ['Shenzhen. Functional and playtest QA on','在深圳参与《'], ['Cooking City','小镇大厨'], ['and','》和《'], ['Pirates Outlaws','枪与香蕉'],
  [', reporting issues across version builds.','》的功能测试与试玩，跟踪并反馈不同版本中发现的问题。'],
  ['QA Tester Intern · 2019.12','游戏测试实习生 · 2019.12'],
  ['Let’s talk games','聊聊游戏吧'], ['Let’s talk games.','聊聊游戏吧。'],
  ['About a project, an idea, or working together.','聊聊你的项目、想法，或一起做游戏的可能。'],
  ['Contact details','联系方式'], ['EMAIL','邮箱'], ['Email coming soon','邮箱待公布'], ['Artoria on itch.io','Artoria 的 itch.io 主页'], ['Artoria-cpu on GitHub','Artoria-cpu 的 GitHub 主页'],
  ['Profile coming soon','主页待公布'], ['Back to screen ↑','回到屏幕 ↑'],
  ['Games & development notes','游戏与开发笔记'], ['Acknowledgements','致谢'],
  ['"Nostalgia Loop 2 (Beneath the Stars)" by Dylan Kelk/SilverIllusionist (Freesound).',
    '音乐《Nostalgia Loop 2 (Beneath the Stars)》由 Dylan Kelk / SilverIllusionist 创作，来自 Freesound。'],
  ['by','作者为'], [',','，采用'], ['. Adapted as a five-tube video counter.','许可。模型经改编，用于五位辉光管视频计数器。'],
];
const chinese = new Map(copy), english = new Map(copy.map(([en,zh])=>[zh,en]));

function contactTitle(title,zh) {
  if(!title)return;
  const label=zh?'聊聊游戏吧':'Let’s talk games', dot=zh?'。':'.';
  title.setAttribute('aria-label',label+dot);
  const slots=[...title.querySelectorAll(':scope > .type-glyph')];
  if(slots.length){
    const chars=[...label];
    slots.forEach((slot,i)=>{
      const start=Math.ceil(i*chars.length/slots.length),end=Math.ceil((i+1)*chars.length/slots.length);
      const text=chars.slice(start,end).join('');
      // A running cursor may be a child of this span.
      if(slot.firstChild?.nodeType===3)slot.firstChild.data=text;
      else slot.prepend(title.ownerDocument.createTextNode(text));
    });
  }else if(title.firstChild?.nodeType===3)title.firstChild.data=label;
  const punctuation=title.querySelector('.heading-dot .type-glyph, .heading-dot');
  const glyph=punctuation?.querySelector('.type-glyph')||punctuation;
  if(glyph?.firstChild?.nodeType===3)glyph.firstChild.data=dot;
}

export function initAboutLanguage(doc=document){
  const about=doc.getElementById('about'),contact=doc.getElementById('contact');
  const sections=[about,doc.getElementById('experience'),contact].filter(Boolean);
  const title=doc.getElementById('contact-title');
  function apply(){
    const zh=isChinese(doc),words=zh?chinese:english;
    for(const section of sections){
      const walk=doc.createTreeWalker(section,4);
      while(walk.nextNode()){
        const node=walk.currentNode,trimmed=node.data.trim(),value=words.get(trimmed);
        if(value===undefined||title?.contains(node))continue;
        // Formatting whitespace surrounds plain HTML nodes; embedded credit and game links need their own spacing.
        if(section.id==='experience'&&node.parentElement?.closest('.rt-stop:nth-child(3) p')) {
          node.data=zh?value:(trimmed==='在深圳参与《'?value+' ':trimmed==='》和《'?' '+value+' ':value);
        }else node.data=node.data.replace(trimmed,value);
      }
      for(const node of section.querySelectorAll('[data-k],[aria-label]')){
        for(const key of ['data-k','aria-label']){
          if(node.hasAttribute(key)&&words.has(node.getAttribute(key)))node.setAttribute(key,words.get(node.getAttribute(key)));
        }
      }
    }
    contactTitle(title,zh);
    about?.dispatchEvent(new Event('about-copychange'));
  }
  apply();
  return onLanguageChange(apply,doc);
}
