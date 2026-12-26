'use strict';
// Changes are text only. Do not evaluate scripts or load HTML from an update.
const Catalog = (() => {
  const storageKey='ankh-catalog-v1';
  const types=new Map([
    ['words',[new Map(lex.map(r=>[r[0],r])),6]],
    ['signs',[new Map(atlas.map(r=>[r[0],r])),3]],
    ['examples',[new Map(corpus.map(r=>[String(r[0]),r])),5]]
  ]);
  const locked=new Set(corpus.slice(0,10).map(r=>String(r[0])));
  let version=BUILT_IN.version;
  function inspect(pack) {
    if(!pack || pack.format!=='ankh-ar-1' || pack.base!=='tla-2024-2018-v18-u17' ||
       !Number.isSafeInteger(pack.version) || pack.version<1 ||
       !Array.isArray(pack.changes) || pack.changes.length>50000) throw Error();
    const edits=[], seen=new Set();
    for(const row of pack.changes){
      if(!Array.isArray(row)||row.length!==3||!row.every(x=>typeof x==='string'))throw Error();
      const [kind,key,value]=row, id=kind+'|'+key;
      if(!types.has(kind)||seen.has(id)||(kind==='examples'&&locked.has(key)) ||
        [...value].length>(kind==='examples'?360:120)||/[\x00-\x1f<>\u202a-\u202e\u2066-\u2069]/.test(value)
        || (value&&!/[\u0621-\u064a]/.test(value)))throw Error();
      const [map,col]=types.get(kind),rec=map.get(key);
      if(!rec)throw Error();
      seen.add(id);
      if(rec[col]!==value)edits.push([rec,col,value]);
    }
    return edits;
  }
  try{
    const stored=JSON.parse(localStorage.getItem(storageKey));
    if(stored && stored.version>version){
      const edits=inspect(stored);
      edits.forEach(([r,i,v])=>r[i]=v);
      version=stored.version;
    }
  }catch(_){/* keep the embedded version */}
  function panel(){
    return `<div class="explain"><b>${ui('نسخة القاموس')} ${num(version)}</b>
    <p>${num(lex.filter(r=>r[6]).length)} ${ui('مدخلًا بمعنى عربي. يظل القاموس متاحًا من غير إنترنت.')}</p></div>
    ${BUILT_IN.repo?`<p>${ui('يتصل التطبيق بـ GitHub عند ضغط زر البحث فقط. لا يرسل كلمات البحث أو المفضلة أو تقدّمك.')}</p>
    <div class="crumb">${esc(BUILT_IN.repo)}</div>
    <button class="btn wide" id="checkOnline">${ui('ابحث عن تحديث')}</button>`:''}
    <p>${ui('لو معاك ملف تصحيحات من مصدر موثوق، تقدر تضيفه من جهازك.')}</p>
    <input id="updatePicker" type="file" accept="application/json,.json" hidden>
    <button class="btn wide secondary" id="chooseUpdate">${ui('اختيار ملف JSON')}</button>
    <div class="explain" id="updateNotice" hidden role="status"></div>
    ${version>BUILT_IN.version?'<button id="undoUpdate" class="link more">' + ui('الرجوع للقاموس المرفق') + '</button>':''}`;
  }
  function say(text) {
    const el=document.getElementById('updateNotice');
    if(!el)return;
    el.hidden=false;el.textContent=text;
    return el;
  }
  function save(data){
    try{
      if(data)localStorage.setItem(storageKey,JSON.stringify(data));
      else localStorage.removeItem(storageKey);
      location.reload();
    }catch(_){say(ui('مساحة الحفظ غير كافية. احتفظنا بالنسخة الحالية.'))}
  }
  function confirmBox(text,label,data) {
    const el=say(text);
    if(!el)return;
    const button=document.createElement('button');
    button.textContent=label;
    button.className='mini more';
    button.onclick=()=>save(data);
    el.appendChild(button);
  }
  function review(text) {
    try{
      if(text.length>2097152)throw Error();
      const pack=JSON.parse(text), changes=inspect(pack);
      if(pack.version<=version){say(ui('النسخة الحالية مساوية أو أحدث.'));return}
      const preview=changes.slice(0,3).map(([r,i,v])=>r[0]+' · '+(r[i]||ui('بدون'))+' ⇠ '+(v||ui('بدون'))).join(' / ');
      confirmBox(ui('الإصدار ')+num(pack.version)+ui(' يغيّر ')+num(changes.length)+ui(' من المعاني. ')+preview+
        ui(' سيُعاد فتح التطبيق ويظل تقدّمك محفوظًا.'),ui('طبّق التحديث'),
        {format:pack.format,base:pack.base,version:pack.version,changes:pack.changes});
    }catch(_){say(ui('الملف غير متوافق. احتفظنا بالقاموس الحالي.'))}
  }
  document.addEventListener('click',async e=>{
    const button=e.target;
    if(button.id==='chooseUpdate')document.getElementById('updatePicker').click();
    if(button.id==='undoUpdate')confirmBox(ui('هترجع للمعاني المرفقة مع التطبيق وتحتفظ بتقدّمك.'),ui('تأكيد الرجوع'),null);
    if(button.id==='checkOnline' && BUILT_IN.repo){
      button.disabled=true;say(ui('جاري فحص الإصدار المتاح…'));
      const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),20000);
      try{
        const response=await fetch('/check-updates',{credentials:'omit',cache:'no-store',signal:ctrl.signal});
        if(!response.ok) throw Error();
        const text=await response.text();
        if(button.isConnected)review(text);
      }catch(_){if(button.isConnected)say(ui('تعذّر التحقق الآن. قاموسك متاح دون اتصال.'))}
      finally{clearTimeout(timer);button.disabled=false}
    }
  });
  document.addEventListener('change',e=>{
    const input=e.target;
    if(input.id!=='updatePicker'||!input.files.length)return;
    const file=input.files[0];input.value='';
    if(file.size>2097152||!file.size){say(ui('اختر ملف تحديث صالحًا حتى ٢ ميجابايت.'));return}
    const reader=new FileReader();
    reader.onload=()=>{if(input.isConnected)review(reader.result)};
    reader.onerror=()=>say(ui('تعذّر فتح الملف.'));
    reader.readAsText(file,'UTF-8');
  });
  return {panel};
})();
