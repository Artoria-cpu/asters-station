import {tr} from './site-language.js';

// Some labels share their container with an arrow or a badge. Update only its text node.
export function gameLabels(root,labels){
  const doc=root.ownerDocument;
  for(const [selector,en,zh,target] of labels){
    const node=root.querySelector?.(selector);
    if(!node)continue;
    const value=tr(en,zh,doc);
    if(target==='first')node.firstChild.textContent=value;
    else if(target)node.setAttribute(target,value);
    else node.textContent=value;
  }
}

export function packPrint(section){
  const doc=section.ownerDocument;
  gameLabels(section,[
    ['.section-head .eyebrow','group projects','团队项目'],
    ['.pack-intro-note','Eight cards. One pack.','八张卡牌，一个卡包。'],
    ['.pack-open-note','Scroll down or click to tear it open.','向下滚动或点击，撕开卡包。'],
    ['.pack-series','PLAYER FIRST · VOL. 01','玩家至上 · 第一辑'],
    ['.pack-tear-mark','TEAR HERE','从这里撕开'],
    ['.pack-count','8 CARDS. MADE TO PLAY.','八张卡牌，为玩而作。'],
    ['.pack-instruction','Scroll or click to tear open','滚动或点击撕开'],
    ['#games-title','GAMES','游戏作品','aria-label']
  ]);
  const title=section.querySelector?.('.pack-title');
  if(title)title.replaceChildren(tr('group','团队',doc),doc.createElement('br'),tr('projects','项目',doc));
}
