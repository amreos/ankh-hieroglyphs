'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const num = n => Number(n).toLocaleString('ar-EG');
const titles = {words:'الكلمات', signs:'العلامات', examples:'الشواهد', missing:'مراجع ناقصة'};
let type='words', selected=null, page=0, data, request=0, detailRequest=0, waiting, timeout;
function message(text) {
  $('note').textContent=text;
  clearTimeout(timeout);
  timeout=setTimeout(()=>$('note').textContent='',4300);
}
async function api(url, options) {
  const res=await fetch(url,options);
  const result=await res.json();
  if(!res.ok) throw new Error(result.error || 'تعذر حفظ التغيير');
  return result;
}
function summary(report) {
  data=report;
  $('version').textContent='الإصدار '+num(report.version)+' · على هذا الجهاز';
  $('sections').innerHTML=Object.entries(titles).map(([k,title])=>{
    const n=k==='missing'?report.unlinked:data.tables[k].total;
    return `<button data-type="${k}" class="${k===type?'on':''}">${title}<b>${num(n)}</b></button>`;
  }).join('');
  $('hint').textContent=type==='missing'?'أرقام واردة في الشواهد ولم نجد لها مدخلًا في هذه النسخة.':
    'بالعربي '+num(report.tables[type].translated)+' من '+num(report.tables[type].total);
}
function listEntry(r,i){
  const [key,g,t,cat,ref,ar]=r;
  const label=ar||ref||'بلا ترجمة';
  return `<button class="entry" data-i="${i}"><span class="g">${esc(g)||'—'}</span>
    <span class="rec"><strong class="cut" dir="ltr">${esc(t)}</strong><span class="cut" dir="auto">${esc(label)}</span></span>
    <small class="id" dir="ltr">${esc(type==='signs'?t:key)}</small></button>`;
}
async function search(pick=true) {
  const token=++request;
  const q=new URLSearchParams({type,q:$('query').value,scope:$('scope').value,page});
  const {results}=await api('search?'+q);
  if(token!==request)return;
  $('results').innerHTML=results.slice(0,30).map(listEntry).join('')||'<p class="content">لا توجد نتائج مطابقة.</p>';
  $('prev').disabled=page===0;
  $('next').disabled=results.length<31;
  $('page').textContent='صفحة '+num(page+1);
  $('results').querySelectorAll('[data-i]').forEach((btn,i)=>{
    btn.onclick=()=>select(results[i],true).catch(error);
    if(!pick&&selected&&results[i][0]===selected[0])btn.classList.add('on');
  });
  if(pick){
    if(results.length)await select(results[0],false);
    else{++detailRequest;selected=null;$('detail').textContent='جرّب كلمة أو فلترًا مختلفًا.'}
  }
}
async function select(row,open) {
  const generation=++detailRequest;
  selected=row;
  const [id,g,t,cat,ref,ar,lang]=row;
  const {changes,refs,locked}=await api('info?'+new URLSearchParams({type,key:id}));
  if(generation!==detailRequest)return;
  document.querySelectorAll('.entry').forEach(el=>el.classList.toggle('on',el.querySelector('.id').textContent===(type==='signs'?t:id)));
  const tag=type==='examples'?'سطر '+num(Number(id)+1):type==='signs'?t:'TLA '+id;
  $('detail').innerHTML=`<div class="row spread"><h2>${esc(titles[type])}</h2><span class="id" dir="auto">${esc(tag)}</span></div>
    <div class="box"><span class="g">${esc(g)}</span><bdi dir="ltr">${esc(t)}</bdi></div>
    <small>${type==='signs'?'الوصف والقراءة':esc(cat)} ${lang?' · '+esc(lang):''}</small><p dir="auto">${esc(ref)||'—'}</p>
    ${locked?(type==='missing'?'<p class="muted">راجع مواضع هذا المعرّف قبل ربطه بمدخل.</p>':'<b>'+esc(ar)+'</b><p class="muted">هذا الشاهد مرتبط بتسجيل صوتي. يلزم مراجعة النص والصوت معًا.</p>'):`
    <label for="arabic">المعنى العربي</label><textarea rows="2" id="arabic" maxlength="${type==='examples'?360:120}">${esc(ar)}</textarea>
    <label for="source">المرجع أو سبب التعديل</label>
    <input id="source" maxlength="300" placeholder="مثال • تصحيح إملائي">
    <button class="submit" id="save">حفظ في القاموس</button>`}
    ${changes.length?'<h3>سجل التعديلات</h3>':''}
    ${changes.map((c,i)=>`<div class="ref"><p>${esc(c.before_text||'فارغ')} ⇠ ${esc(c.after_text||'فارغ')}</p><small>${esc(c.source_note)} · ${esc(c.modified)} UTC</small>
      ${i===0&&!locked?'<div><button id="undo">استرجاع المعنى السابق</button></div>':''}</div>`).join('')}
    ${refs.length?'<h3>شواهد من المتن</h3>':''}
    ${refs.map(([i,tr,m])=>`<div class="ref"><small>سطر ${num(i+1)}</small><p dir="ltr">${esc(tr)}</p><p dir="auto">${esc(m)}</p></div>`).join('')}`;
  if(open){document.body.classList.add('edit');if(innerWidth<=800)window.scrollTo(0,0)}
  document.querySelector('aside').scrollTop=0;
  if($('undo'))$('undo').onclick=()=>{
    $('arabic').value=changes[0].before_text;
    $('source').value='تراجع عن التعديل '+changes[0].revision;
    $('arabic').focus();
    message('راجع النص واضغط حفظ لتأكيد الاسترجاع');
  };
  if($('save'))$('save').onclick=async()=>{
    const button=$('save');
    const updated=$('arabic').value.trim().normalize('NFC');
    const note=$('source').value.trim();
    if(!updated&&ar&&!confirm('مسح المعنى العربي المحفوظ؟'))return;
    button.disabled=true;
    try{
      const report=await api('change',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({kind:type,key:id,value:updated,note,expected:ar})});
      summary(report);
      if(generation===detailRequest){row[5]=updated;await select(row,false);await search(false)}
      message('تم الحفظ في الإصدار '+num(report.version));
    }catch(e){button.disabled=false;error(e)}
  };
}
function error(e){message(e.message)}
function reset(){
  document.body.classList.remove('edit');
  page=0;selected=null;
  $('scope').disabled=type==='missing';
  search().catch(error);
}
$('sections').onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  type=btn.dataset.type;$('query').value='';$('scope').value='all';summary(data);reset();
};
$('query').oninput=()=>{clearTimeout(waiting);waiting=setTimeout(reset,250)};
$('scope').onchange=reset;
$('back').onclick=()=>document.body.classList.remove('edit');
$('prev').onclick=()=>{page--;search().catch(error);window.scrollTo(0,0)};
$('next').onclick=()=>{page++;search().catch(error);window.scrollTo(0,0)};
api('stats').then(report=>{summary(report);reset()}).catch(error);

