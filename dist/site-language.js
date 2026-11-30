export function isChinese(doc=globalThis.document) {
  return doc?.documentElement?.lang?.toLowerCase().startsWith('zh') ?? false;
}

export function tr(english,chinese,doc=globalThis.document) {
  return isChinese(doc) ? chinese : english;
}

export function onLanguageChange(callback, doc=globalThis.document) {
  doc?.addEventListener?.('site-languagechange',callback);
  return () => doc?.removeEventListener?.('site-languagechange',callback);
}

export function initLanguageControls(doc=document) {
  const buttons=[...doc.querySelectorAll('[data-set-language]')];
  const fields=[];
  for(const [marker,attribute] of [['data-zh',null],['data-zh-label','aria-label'],['data-zh-alt','alt'],['data-zh-content','content']]){
    for(const node of doc.querySelectorAll('['+marker+']')){
      fields.push({node,attribute,en:attribute?node.getAttribute(attribute):node.textContent,zh:node.getAttribute(marker)});
    }
  }
  const apply=()=>{
    for(const {node,attribute,en,zh} of fields){
      const copy=tr(en,zh,doc);
      if(attribute)node.setAttribute(attribute,copy);else node.textContent=copy;
    }
    buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.setLanguage===doc.documentElement.lang)));
  };
  onLanguageChange(apply,doc);
  for(const button of buttons)button.addEventListener('click',()=>{
    const lang=button.dataset.setLanguage;
    if(lang===doc.documentElement.lang)return;
    doc.documentElement.lang=lang;
    try{doc.defaultView.localStorage.setItem('aster.site.language',lang);}catch{}
    doc.dispatchEvent(new CustomEvent('site-languagechange',{detail:{lang}}));
  });
  apply();
}
