'use strict';
// All language data is packaged with the reader. Locale tags never leave the device.
const LocaleUI = (() => {
  const languages = LANGUAGE_NAMES;
  const supported = k => Object.prototype.hasOwnProperty.call(languages, k);
  const aliases = {iw:'he',in:'id',tl:'fil',nb:'no',nn:'no'};
  function resolve(tags) {
    for (let tag of tags) {
      tag = String(tag).toLowerCase().replace(/_/g,'-');
      let key = tag.split('-')[0];
      if (key === 'zh') {
        if (/-hans\b/.test(tag)) return 'zh-CN';
        return /-(hant|tw|hk|mo)\b/.test(tag) ? 'zh-TW' : 'zh-CN';
      }
      if (key === 'yue') return 'zh-TW';
      key = aliases[key] || key;
      if (supported(key)) return key;
    }
    return 'en';
  }
  const automatic = () => resolve(window.ankhDeviceLocales || navigator.languages || [navigator.language]);
  const storageKey = 'ankh-display-language';
  let chosen;
  try {chosen = localStorage.getItem(storageKey)} catch (_) {}
  const preference = supported(chosen) ? chosen : 'auto';
  const code = preference === 'auto' ? automatic() : preference;
  const words = LANGUAGE_DATA[code];
  const translations = new Map(LANGUAGE_DATA.ar.map((s,i)=>[s,words[i] || LANGUAGE_DATA.en[i]]));
  function translate(text) {
    if (code === 'ar' || typeof text !== 'string' || !text) return text;
    const key = text.trim();
    return translations.has(key) ? text.replace(key,()=>translations.get(key)) : text;
  }
  function choose(key) {
    if (key !== 'auto' && !supported(key)) return false;
    try {
      if (key==='auto') localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey,key);
      location.reload();
      return true;
    } catch (_) { return false; }
  }
  document.documentElement.lang=code;
  document.documentElement.dir=['ar','fa','ur','he'].includes(code)?'rtl':'ltr';
  document.title=translate('عَنخ')+' · '+translate('قاموس المصرية القديمة');
  document.querySelector('.loading').textContent=translate('عَنخ');
  document.getElementById('sheet').setAttribute('aria-label',translate('تفاصيل'));
  addEventListener('languagechange',()=>{
    if(preference==='auto' && automatic()!==code) location.reload();
  });
  return {code,languages,automatic,preference,choose,resolve,translate};
})();
const ui=LocaleUI.translate;
