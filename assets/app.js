'use strict';
const $ = (x) => document.getElementById(x),
  main = $('main'),
  overlay = $('overlay'),
  sheet = $('sheet');
const icons = {
  home: 'M3 10 12 3l9 7v10H15v-6H9v6H3Z',
  book: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  teacher:
    'M4 14v-3a8 8 0 0116 0v3 M4 12h3v7H4a2 2 0 01-2-2v-3a2 2 0 012-2M20 12h-3v7h3a2 2 0 002-2v-3a2 2 0 00-2-2M19 19q0 3-6 3',
  game: 'M8 6h8q4 0 5 6l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-6 5-6ZM6 11.5h5M8.5 9v5m7-2h.1M18 10h.1',
  saved: 'M6 3h12a1 1 0 011 1v17l-7-5-7 5V4a1 1 0 011-1Z',
  star: 'm12 2 3.1 6.3 7 .95-5.1 5 .95 7L12 18l-6.1 3.25 1.1-7-5-5 6.9-.95Z',
  next: 'M20 12H4m7-7-7 7 7 7',
  back: 'M4 12h16m-7-7 7 7-7 7',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  close: 'M5 5l14 14M5 19 19 5',
  search: 'M17 10a7 7 0 11-14 0 7 7 0 0114 0Zm-2 5 6 6',
  check: 'M4 12l5 5L20 6',
  pen: 'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4',
  audio: 'M3 9h4l5-5v16l-5-5H3Zm13-1q4 4 0 8m3-11q6 7 0 14',
  off: 'M3 9h4l5-5v16l-5-5H3Zm13 1 6 6m0-6-6 6',
  pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
  info: 'M22 12a10 10 0 11-20 0 10 10 0 0120 0ZM12 16v-5m0-4v.5',
  undo: 'M4 4v7h7M4 11c5-10 17-7 17 2q0 8-10 7',
};
const ico = (n) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[n]}"/></svg>`;
const esc = (x) =>
  String(x == null ? '' : x)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const num = (x) => Number(x).toLocaleString('ar-EG'),
  lat = (x) => `<bdi class="lat" dir="ltr">${esc(x)}</bdi>`;
const hier = (g) =>
  `<span class="h ${g.startsWith('~') ? 'flip' : ''}" dir="ltr">${esc(g.replace(/^~/, '')).replace(/〔([^〕]+)〕/g, '<small class="lat">[$1]</small>')}</span>`;
const mixed = (x) => esc(x).replace(/[a-zA-Zḫḥẖꜥꜣṯḏšꞽ-]+/g, (s) => lat(s));
const b = (a, t, c = 'btn', hint = '') =>
  `<button type="button" class="${c}" data-do="${esc(a)}" ${hint ? 'aria-label="' + esc(hint) + '" title="' + esc(hint) + '"' : ''}>${t}</button>`;
const iconBtn = (a, i, h, c = '') => b(a, ico(i), 'square ' + c, h),
  audioBtn = (id, t = 'اسمع الشرح') => b('audio:' + id, ico('audio') + t, 'play');
const shuffle = (a) => {
  a = [...a];
  for (let n = a.length - 1; n > 0; n--) {
    let j = Math.floor(Math.random() * (n + 1));
    [a[n], a[j]] = [a[j], a[n]];
  }
  return a;
};
const get = (x, k) => x.find((d) => d[0] == k);
let p = { stars: 0, done: [], saved: [], mistakes: [], audio: true, game: 0, phrase: 0 };
try {
  Object.assign(p, JSON.parse(localStorage.getItem('ankh1') || '{}'));
} catch {}
let timer;
function notify(t) {
  clearTimeout(timer);
  $('msg').textContent = t;
  timer = setTimeout(() => ($('msg').textContent = ''), 2600);
}
function persist() {
  try {
    localStorage.setItem('ankh1', JSON.stringify(p));
  } catch {
    notify('الحفظ غير متاح في هذا المتصفح');
  }
  if ($('points')) $('points').textContent = num(p.stars);
}
const signMap = new Map(atlas.map((x) => [x[0], x])),
  lexMap = new Map(lex.map((x) => [x[0], x])),
  sentMap = new Map(corpus.map((x) => ['' + x[0], x]));
let page = 0,
  active = null,
  historyStack = [],
  focusEl,
  playing = null,
  player = new Audio(),
  loc = 0;
const names = ['رحلتي', 'القاموس', 'المعلّم', 'العب'],
  navIcons = ['home', 'book', 'teacher', 'game'];
function silence() {
  player.pause();
  if (playing) {
    playing.classList.remove('playing');
    playing.innerHTML = playing.original;
    playing = null;
  }
}
player.onended = silence;
player.onerror = () => {
  silence();
  notify('تعذّر تشغيل المقطع الصوتي');
};
function sound(n, el) {
  let same = el && el === playing;
  silence();
  if (same) return;
  player.src = 'clips/' + n + '.mp3';
  if (el) {
    playing = el;
    el.original = el.innerHTML;
    el.classList.add('playing');
    el.innerHTML = ico('pause') + 'إيقاف';
  }
  player.play().catch((e) => {
    if (e.name != 'AbortError') {
      silence();
      notify('اضغط زر الاستماع لتشغيل الصوت');
    }
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) silence();
});
function bars() {
  $('bar').innerHTML =
    b(
      'nav:0',
      `<span class="sun">${hier('𓋹')}</span>عَنخ <span class="by">المصرية القديمة</span>`,
      'logo',
    ) +
    `<div class="barActions">${b('stats', ico('star') + '<span id="points">' + num(p.stars) + '</span>', 'score', 'تقدّمي')}${iconBtn('saved', 'saved', 'محفوظاتي')}${iconBtn('about', 'info', 'عن التطبيق والمصادر')}</div>`;
  $('nav').innerHTML = names
    .map((t, i) => b('nav:' + i, ico(navIcons[i]) + t, i === page ? 'on' : ''))
    .join('');
}
function go(i) {
  hide();
  silence();
  page = i;
  active = null;
  bars();
  [home, dictionary, teacher, games][i]();
  window.scrollTo(0, 0);
}
function heading(t, desc, more = '') {
  return `<div class="ttl"><div><h1>${t}</h1><p>${desc}</p></div>${more}</div>`;
}
function section(t, extra = '') {
  return `<div class="section"><h2>${t}</h2>${extra}</div>`;
}
const progress = (a, n) =>
  `<div class="track" role="progressbar" aria-valuenow="${a}" aria-valuemin="0" aria-valuemax="${n}"><i style="width:${(100 * a) / n}%"></i></div>`;
const tile = (x, t, i) => b('open:g' + x, hier(x) + esc(t), 'tile t' + (i % 5));
function stack(a, s, t, d, top = '', f = '') {
  return b(
    a,
    `<span class="mark ${f === 'ok' ? 'ok' : ''}">${hier(s)}</span><span class="grow">${top ? '<span class="idx">' + top + '</span><br>' : ''}<b>${t}</b><small>${d}</small></span><span class="square">${ico(f === 'ok' ? 'check' : 'left')}</span>`,
    'stackitem ' + f,
  );
}
function home() {
  let i = lessons.findIndex((_, k) => !p.done.includes(k)),
    done = i < 0,
    day = Math.floor(Date.now() / 86400000) % 10;
  main.innerHTML = `<section class="hero"><div class="art"></div><div class="intro"><span class="eyebrow">${done ? 'أنجزت كل الدروس' : 'درس ' + num(i + 1) + ' من ' + num(lessons.length)}</span><h1>${done ? 'حان وقت القراءة' : i ? lessons[i][1] : 'اقرأ أوّل نقش'}</h1><p>${done ? 'اكتشف جملة مع المعلّم' : i ? lessons[i][2] : 'ابدأ بالبومة وموجة الماء'}</p>${b(done ? 'nav:2' : 'lesson:' + i, (done ? 'اقرأ مع المعلّم' : i ? 'أكمل رحلتك' : 'ابدأ الدرس') + ico('next'), 'btn gold')}</div></section>
 <div class="homegrid"><div>
 ${section('استكشف القاموس', b('nav:1', 'كل المداخل ' + ico('left'), 'link'))}
 ${b('nav:1:search', ico('search') + 'ابحث في ' + num(lex.length) + ' مدخلًا ومعنى', 'search wide sub')}
 <div class="cards">${[
   ['𓋹', 'الحياة'],
   ['𓇳', 'الشمس'],
   ['𓈗', 'الماء'],
   ['𓉐', 'البيت'],
 ]
   .map(([g, s], j) => tile(g, s, j))
   .join('')}</div>
 ${section('جملة اليوم', b('today:' + day, 'مع المعلّم ' + ico('left'), 'link'))}
 ${phrasePanel(day)}
 ${section('تحدّي سريع') + stack('game:match', '𓆣', 'وصّل العلامات', 'اكتشف الأزواج الأربعة')}
 </div><div>${section('محطّات الرحلة', '<span class="stat">' + num(p.done.length) + ' من ' + num(lessons.length) + '</span>')}${progress(p.done.length, lessons.length)}
 ${lessons.map(([s, t, d], j) => stack('lesson:' + j, s, t, d, 'الدرس ' + num(j + 1), p.done.includes(j) ? 'ok' : i === j ? 'active' : '')).join('')}</div></div>`;
}
function phrasePanel(i) {
  const d = corpus[i];
  return `<div class="today">${hier(d[1])}${lat(d[2])}<h3>${esc(d[5])}</h3><div class="controls center">${audioBtn(i + 10)}${b('open:s' + d[0], 'فكّ الجملة' + ico('left'), 'mini')}</div></div>`;
}
function sndToggle() {
  return iconBtn(
    'toggle',
    p.audio ? 'audio' : 'off',
    p.audio ? 'إيقاف الردود الصوتية' : 'تفعيل الردود الصوتية',
    p.audio ? 'on' : '',
  );
}
function teacher() {
  const i = p.phrase;
  main.innerHTML = `<div class="activity">${heading('اقرأ مع المعلّم', 'اسمع الشرح بالمصري، وافتح «فكّ الجملة» عشان تقرأ كل كلمة.')}
 <div class="row">${b('phrase:-1', ico('right') + 'السابق', 'link')}<span class="stat">${num(i + 1)} من ١٠</span>${b('phrase:1', 'التالي' + ico('left'), 'link')}</div>
 ${phrasePanel(i)}<div class="note center">قراءة دراسية تقريبية. الحركات الأصلية ليست مؤكدة.</div>
 ${section('جرّب بنفسك') + stack('game:sentence', '𓏞', 'اقرأ واختر المعنى', '٥ جمل من الشواهد المترجمة') + stack('arabic', '𓏜', 'شواهد بالعربي', 'اقرأ الشواهد وافتح كلماتها')}
 ${section('اسأل المعلّم')}<div class="askbox">${[
   [
     'إزاي أفرّق بين شكل العلامة ومعناها؟',
     'انظر إلى البومة. الرسم لطائر، لكن وظيفتها في الكلمة قد تكون كتابة الميم. شاهد كيف تعمل في أول درس.',
     0,
   ],
   [
     'أقرأ من اليمين ولا من الشمال؟',
     'في السطر العادي، ابدأ من الناحية التي تنظر إليها الطيور أو الوجوه. جرّب المثال في الاتجاهين.',
     1,
   ],
   [
     'ليه في علامات ما بننطقهاش؟',
     'بعض العلامات يوضّح مجال المعنى فحسب. يَرِد قرص الشمس في «أمس» للإشارة إلى الزمن.',
     4,
   ],
   [
     'ليه الكلمة ليها أكتر من معنى؟',
     'القراءة نفسها قد تُكتب بطرق مختلفة. ابحث عن ꜥnḫ وقارن بين الحياة واليمين والأسير. راقب آخر علامة في كل كتابة.',
     -1,
   ],
   [
     'هل ده النطق الأصلي؟',
     'التسجيلات شرح عربي بالمصري. ما تسمعه من كلمات مصرية قديمة قراءة تعليمية تقريبية. الكتابة لا تسجّل كل الحركات، وتغيّر النطق على مرّ القرون.',
     -2,
   ],
 ]
   .map(
     ([t, d, j]) =>
       `<details><summary>${t}</summary><p>${mixed(d)}</p>${j >= 0 ? b('lesson:' + j, 'جرّب الدرس', 'mini') : j === -1 ? b('lookup:ꜥnḫ', 'قارن المعاني', 'mini') : ''}</details>`,
   )
   .join('')}</div></div>`;
}
const base = (tab = 'w') => ({
  tab,
  q: '',
  only: false,
  filter: '',
  fav: false,
  pics: false,
  limit: 36,
});
let state = base(),
  matchList = [],
  searchTimer;
const tabs = [
  ['w', 'الكلمات'],
  ['g', 'العلامات'],
  ['s', 'الشواهد'],
];
const norm = (x) =>
  String(x)
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0670ـ]/g, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ꞽ|i̯/g, 'j')
    .replace(/ḳ/g, 'q')
    .replace(/Ꜥ/g, 'ꜥ')
    .replace(/[\ufe00-\ufe0f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const loose = (x) =>
  x
    .replace(/[ꜣꜥ]/g, 'a')
    .replace(/ḫ/g, 'kh')
    .replace(/ẖ/g, 'kh')
    .replace(/ḥ/g, 'h')
    .replace(/š/g, 'sh')
    .replace(/ḏ/g, 'dj')
    .replace(/ṯ/g, 'tj')
    .replace(/[.()= -]/g, '');
const cats = [...new Set(lex.map((d) => d[3]))];
const lists = { w: lex, g: atlas, s: corpus },
  map = { w: lexMap, g: signMap, s: sentMap };
const group = (code) => code.match(/^[a-zA-Z]+/)[0];
const cache = {};
function index(tab) {
  if (cache[tab]) return cache[tab];
  return (cache[tab] = lists[tab].map((r) => {
    let f =
      tab == 'g'
        ? [
            r[0],
            r[1],
            r[3],
            r[4],
            r[5],
            groupNames[group(r[1])],
            labels[r[2]],
            'U+' + r[0].codePointAt(0).toString(16),
            notes[r[0]] || '',
          ]
        : tab == 's'
          ? [r[5], r[1], r[2], r[3]]
          : [r[6], r[1], r[2], r[4], r[0]];
    if (tab === 'w') {
      f.push(
        r[6].split(/ أو |،/)[0],
        r[4]
          .split(';')[0]
          .replace(/ \(gen\.\)$/, '')
          .trim(),
      );
    }
    let n = f.map(norm);
    return [n, n.join(' '), loose(n[tab === 'g' ? 3 : tab === 's' ? 2 : 1])];
  }));
}
const topSigns = [...('𓋹𓅓𓈖𓈗𓇳𓉐𓉑𓆣𓂀𓇼𓄣𓅭𓏞𓋞𓆄𓂋𓇯𓈌𓃠𓊛' + core)];
atlas.sort(
  (a, b) =>
    (topSigns.includes(a[0]) ? topSigns.indexOf(a[0]) : 500) -
    (topSigns.includes(b[0]) ? topSigns.indexOf(b[0]) : 500),
);
function dictionary() {
  const { tab, q, filter, fav, only, pics } = state,
    g = tab == 'g',
    w = tab == 'w';
  let options = g ? Object.entries(groupNames) : cats.map((x) => [x, x]);
  main.innerHTML =
    heading(
      fav ? 'محفوظاتي' : 'قاموس المصرية القديمة',
      fav ? 'تصفّح ما حفظته من كل قسم.' : 'ابحث بالمعنى أو الرسم أو النقل الكتابي.',
      b('updates', 'تحديث', 'mini') + iconBtn('favonly', 'saved', 'عرض المحفوظات', fav ? 'on' : ''),
    ) +
    `<div class="tabs">${tabs.map(([k, t]) => b('tab:' + k, t, k == tab ? 'on' : '')).join('')}</div>
 <div class="search">${ico('search')}<input type="text" id="q" autocomplete="off" autocapitalize="off" spellcheck="false" dir="auto" aria-label="ابحث" placeholder="${g ? 'موجة، G17، أو 𓅓' : w ? 'مثلاً بيت، water، nfr، أو 𓋹' : 'مثلاً بيتي جميل، أو 𓉐'}" value="${esc(q)}">${iconBtn('clear', 'close', 'مسح البحث')}</div>
 <div class="filters">${tab !== 's' ? `<select id="filter" aria-label="تصفية"><option value="">${w ? 'كل الأنواع' : 'كل الأشكال'}</option>${options.map(([k, t]) => `<option value="${k}" ${filter === k ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}
 ${b('only', g ? 'الأحادية' : 'معنى عربي', 'pill ' + (only ? 'on' : ''))}
 ${w ? b('pics', 'مع رسم', 'pill ' + (pics ? 'on' : '')) : ''}${b('keys', '𓅓 لوحة العلامات', 'pill')}</div>
 <div id="keypad" hidden></div><div class="row note"><span id="count" aria-live="polite"></span>${b('reset', 'إلغاء الفلاتر', 'link')}</div><div id="results" class="grid ${g ? 'signgrid' : w ? '' : 'sents'}"></div><div id="more"></div>`;
  $('q').oninput = (e) => {
    state.q = e.target.value;
    state.limit = 36;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(search, 110);
  };
  if ($('filter'))
    $('filter').onchange = (e) => {
      state.filter = e.target.value;
      state.limit = 36;
      search();
    };
  search();
}
function search() {
  if (!$('results')) return;
  const { q, tab, filter, fav, only, pics } = state,
    raw = norm(q),
    altReading = loose(raw),
    needle = tab === 'g' ? raw.replace(/^([a-z]+)0+(\d)/, '$1$2') : raw;
  const alt = /^ال[ء-ي]{2,}/.test(needle) ? needle.slice(2) : null;
  const fields = needle ? index(tab) : null,
    out = [[], [], [], []],
    db = lists[tab];
  for (let i = 0; i < db.length; i++) {
    let r = db[i];
    if (fav && !p.saved.includes(tab + r[0])) continue;
    if (only && !(tab === 'g' ? core.includes(r[0]) : tab === 's' ? r[5] : r[6])) continue;
    if (pics && !r[2]) continue;
    if (filter && (tab === 'g' ? group(r[1]) : r[3]) !== filter) continue;
    let rank = 0;
    if (needle) {
      const [n, s, l] = fields[i];
      if (
        n.includes(needle) ||
        (alt && n.includes(alt)) ||
        (tab === 'w' && needle.length > 1 && l === altReading && r[6] && r[2])
      )
        rank = 0;
      else if (l && needle.length > 1 && l === altReading) rank = 1;
      else if (n.some((t) => t.startsWith(needle) || (alt && t.startsWith(alt)))) rank = 2;
      else if (s.includes(needle) || (alt && s.includes(alt))) rank = 3;
      else continue;
    }
    out[rank].push(r);
  }
  matchList = [].concat(...out);
  $('count').textContent = num(matchList.length) + ' نتيجة' + (fav ? ' محفوظة' : '');
  $('results').innerHTML = '';
  renderRows(0);
}
function renderRows(start) {
  const { tab, limit } = state;
  $('results').insertAdjacentHTML(
    'beforeend',
    matchList
      .slice(start, limit)
      .map((r) => entry(tab, r))
      .join(''),
  );
  $('more').innerHTML =
    limit < matchList.length
      ? b('more', 'عرض المزيد', 'btn secondary more')
      : matchList.length
        ? ''
        : `<div class="no">${state.fav ? 'لا توجد محفوظات مطابقة في هذا القسم. اضغط علامة الحفظ في أي بطاقة.' : 'لم نجد نتيجة هنا. جرّب قسمًا آخر أو ابحث بجزء من الكلمة.'}${b('reset', 'عرض الكل', 'mini more')}</div>`;
}
function entry(tab, r) {
  let k = tab + r[0],
    saved = p.saved.includes(k) ? ico('saved').replace('<svg', '<svg class="saved"') : '';
  if (tab == 'g')
    return b(
      'open:' + k,
      `<div class="row">${lat(r[1])}${saved}<span class="tag">${labels[r[2]]}</span></div>${hier(r[0])}<b>${esc(r[3] || r[5] || groupNames[group(r[1])])}</b>${r[4] ? lat(r[4]) : ''}`,
      'entry sign',
    );
  if (tab == 's')
    return b(
      'open:' + k,
      `<div class="row"><span class="tag">${r[5] ? 'عربي' : 'ألماني'}</span>${saved}${r[5] && corpus.slice(0, 10).includes(r) ? ico('audio') : ''}</div>${hier(r[1])}<div class="cut">${lat(r[2])}</div>${r[5] ? '<b>' + esc(r[5]) + '</b>' : '<div class="eng">' + esc(r[3]) + '</div>'}`,
      'entry sent',
    );
  return b(
    'open:' + k,
    `<div class="row">${lat(r[1])}${saved}<span class="tag">${r[3]}</span></div>${r[2] ? hier(r[2]) : '<small>دون رسم محفوظ</small>'}${r[6] ? '<b>' + esc(r[6]) + '</b>' : ''}<div class="eng">${esc(r[4])}</div>`,
    'entry',
  );
}
function keyboard() {
  let node = $('keypad');
  node.hidden = !node.hidden;
  node.innerHTML = `<div class="wordbits">${[...new Set(topSigns)].map((c) => b('insert:' + c, hier(c), 'bit')).join('')}</div>`;
}
function lookup(q, tab = 'w') {
  state = base(tab);
  state.q = q;
  go(1);
}

function hide() {
  silence();
  historyStack = [];
  overlay.hidden = true;
  document.body.style.overflow = '';
  sheet.innerHTML = '';
  if (focusEl && focusEl.isConnected) focusEl.focus({ preventScroll: true });
  focusEl = null;
}
function openDetail(k, replace = false) {
  silence();
  if (!historyStack.length) focusEl = document.activeElement;
  if (!replace) {
    if (historyStack.length) historyStack[historyStack.length - 1].scroll = sheet.scrollTop;
    historyStack.push({ k, scroll: 0 });
  }
  overlay.hidden = false;
  document.body.style.overflow = 'hidden';
  let tab = k[0],
    id = k.slice(1),
    r = map[tab] && map[tab].get(id),
    title = 'عَنخ',
    out = '',
    save = '';
  if (r) {
    title = { w: 'بطاقة الكلمة', s: 'قراءة شاهد', g: 'بطاقة العلامة' }[tab];
    save = iconBtn(
      'save:' + k,
      'saved',
      p.saved.includes(k) ? 'إلغاء الحفظ' : 'حفظ',
      p.saved.includes(k) ? 'on' : '',
    );
    if (tab === 'g') {
      const [g, code, typ, ar, t, shape] = r;
      const extra = {
        i: 'لا يحدّد الفهرس وظيفة لهذه العلامة. يمكن التعرّف عليها من الرسم والكود.',
        c: 'تساعد هذه العلامة على تحديد مجال المعنى في الكلمة. لا تضف لها صوتًا حين تؤدي هذا الدور.',
        r: 'قد تكرّر هذه العلامة قيمة صوتية ترد في كتابة الكلمة.',
        w: 'هذا أحد المعاني التي قد تحملها العلامة. يمكن أن تتغير القراءة بحسب الكلمة.',
        p: 'تساهم هذه العلامة في كتابة الأصوات. الرسم وحده لا يحدّد معنى الكلمة.',
        n: 'علامة تدلّ على قيمة عددية.',
      };
      const spell = spellings.filter((x) => x[0].includes(g));
      const list = lex.filter((x) => x[2].includes(g));
      out = `<div class="detailpic big">${hier(g)}<h2>${esc(ar || shape || groupNames[group(code)])}</h2>${lat(t)}</div>
 <div class="row note"><span>${labels[typ]} · ${groupNames[group(code)]}</span>${lat(code + ' · U+' + g.codePointAt(0).toString(16).toUpperCase())}</div>
 ${shape && ar ? '<p>الشكل · ' + esc(shape) + '</p>' : ''}<div class="explain">${notes[g] || extra[typ]}</div>
 <div class="controls">${b('trace:' + g, ico('pen') + 'ارسم العلامة', 'mini')}${list.length ? b('lookup:' + g, ico('search') + 'في ' + num(list.length) + ' مدخلًا', 'mini') : ''}</div>
 ${spell.length ? section('مثال تعليمي') + spell.map(([s, v, a, d]) => `<div class="panel"><div class="row">${hier(s)}${lat(v)}<b>${a}</b></div><p>${d}</p></div>`).join('') : ''}
 ${list.length ? section('كلمات فيها العلامة') + list.slice(0, 4).map(wordRow).join('') : ''}<p class="note">بيانات العلامة من Unikemet 17 مع شروح تعليمية. قد يكون للعلامة أكثر من استعمال.</p>`;
    } else if (tab === 'w') {
      const [k, t, g, pos, tr, l, ar, src, gen] = r,
        examples = corpus.filter((x) => x[4].includes(k));
      const relatives = lex.filter((x) => x[1] === t && x[0] !== k);
      out = `<div class="detailpic">${g ? hier(g) : '<p>الرسم غير متاح لهذا المدخل.</p>'}${lat(t)}${ar ? '<h2>' + esc(ar) + '</h2>' : ''}</div>
 <div class="row note"><b>${pos} ${gen}</b><span>${!tr ? 'بلا شرح مرجعي' : l === 'EN' ? 'الإنجليزية' : 'الألمانية'}</span></div><div class="eng">${esc(tr) || '—'}</div>
 ${ar ? '<p class="little">المعنى العربي مختصر وقد تكون للكلمة دلالات أخرى.</p>' : ''}
 ${g ? section('افتح علامات الكلمة') + bits(g) : ''}
 ${examples.length ? section('شواهد الاستعمال', '<span class="stat">' + num(examples.length) + '</span>') + `<div id="examples">${examples.slice(0, 4).map(sampleRow).join('')}</div>` + (examples.length > 4 ? b('expand:' + k, 'شواهد أكثر', 'link more') : '') : ''}
 ${relatives.length ? section('نفس النقل، معانٍ أخرى') + relatives.slice(0, 4).map(wordRow).join('') + b('lookup:' + t, 'بحث بهذا النقل', 'link') : ''}
 <div class="line"></div><small>${src === 19 ? 'معجم TLA، إصدار المتن ١٩' : 'أرشيف المعجم لعام ٢٠١٨'} · CC BY-SA 4.0</small><span class="crumb">thesaurus-linguae-aegyptiae.de/lemma/${esc(k)}</span>`;
    } else {
      const [j, g, t, tr, ids, ar, a, z] = r,
        ix = corpus.indexOf(r),
        tokens = g.split(' ');
      out = `<div class="detailpic">${hier(g)}${lat(t)}${ar ? '<h2>' + esc(ar) + '</h2>' : ''}</div>
 ${ix < 10 ? '<div class="controls center note">' + audioBtn(ix + 10) + '</div>' : ''}
 <p class="eng note">${esc(tr)}</p>
 ${section('كلمات الشاهد')}<p class="sub">اضغط على الكلمة لفتح مدخلها. المعنى المعجمي قد يختلف عن ترجمتها في السياق.</p>
 <div class="wordbits">${ids
   .map((x, i) => {
     const d = lexMap.get(x);
     return d
       ? b(
           'open:w' + x,
           (tokens.length === ids.length ? hier(tokens[i]) : '') +
             lat(d[1]) +
             `<b dir="auto">${esc(d[6] || d[4].split(';')[0] || d[3])}</b>`,
           'bit',
         )
       : '<small>رقم ' + esc(x) + ' غير متاح</small>';
   })
   .join('')}</div>
 ${section('العلامات') + bits(g)}<div class="line"></div><p class="sub">${a && z ? 'تأريخ الشاهد التقريبي من ' + num(Math.abs(+a)) + ' إلى ' + num(Math.abs(+z)) + ' ق.م.' : ''}</p><small>متن المصرية المبكرة TLA v18 · سطر ${num(j + 1)} · CC BY-SA 4.0</small>`;
    }
  } else if (k === 'updates') {
    title = 'تحديث القاموس';
    out = Catalog.panel();
  } else if (k === 'about') {
    title = 'عن عَنخ';
    out = `<h2>قاموس المصرية القديمة</h2>${b('updates','تحديث القاموس','mini')}<p>مشروع تعليمي غير ربحي. بلا إعلانات أو اشتراكات. لا يحتاج إلى حساب أو اتصال، وتُحفظ النجوم والمفضلة على جهازك فقط.</p>
 <details><summary>سياسة الخصوصية</summary><p>atumss · com.atumss.ankh.hieroglyphs · 26 ديسمبر 2026</p><p>عَنخ تطبيق تعليمي مجاني من atumss. لا يتطلب حسابًا، ولا يحتوي على إعلانات أو أدوات تحليل سلوك. لا نبيع بياناتك أو نستخدمها للتسويق، ولا نطلب الوصول إلى الميكروفون أو الكاميرا أو الموقع. صوت المعلّم مسجّل مسبقًا.</p><h4>على جهازك</h4><p>تعمل الدروس والقاموس والألعاب دون اتصال. تُحفظ المفضلة والتقدّم ونتائج التمارين وتصحيحات القاموس داخل التطبيق على جهازك. يقرأ التطبيق ملف التصحيحات الذي تختاره عند الاستيراد دون رفعه. يمسح حذف بيانات التطبيق من إعدادات أندرويد أو إلغاء تثبيته البيانات المحلية. تظل ملفاتك المستقلة خارج التطبيق تحت تحكمك.</p><h4>تحديث القاموس</h4><p>عندما تضغط على «ابحث عن تحديث» يطلب التطبيق ملفًا عامًا من raw.githubusercontent.com عبر HTTPS. يتلقى GitHub عنوان الإنترنت IP ومعلومات الطلب التقنية اللازمة للاتصال، ومنها اسم عميل التطبيق. لا يتضمن الطلب كلمات البحث أو التقدّم أو الملفات الشخصية أو معرّفًا خاصًا بك. لا نستخدم عنوان الاتصال لاستنتاج موقعك. تخضع سجلات الخدمة ومدد الاحتفاظ بها لبيان خصوصية GitHub. يمكنك استخدام عَنخ دون طلب تحديث.</p><h4>الدعم والحذف</h4><p>للاستفسار أو طلب حذف رسالة دعم راسلنا على amreozw@gmail.com. إذا تواصلت معنا، نستخدم عنوان بريدك ومحتوى رسالتك للرد فقط، ونحذف المراسلات عند انتهاء الحاجة إليها ما لم يفرض القانون الاحتفاظ بها. تُنشر أي تعديلات على السياسة هنا مع تاريخ التحديث.</p></details>
 <div class="explain">الكتابة الهيروغليفية إحدى طرق كتابة المصرية القديمة. اخترنا شواهد من سياقات مختلفة، فلا تفترض أن الكلمات تنتمي كلها إلى عصر واحد. نقل الصوامت بالحروف ليس تسجيلًا للنطق التاريخي.</div>
 <h3>ماذا ستجد في القاموس؟</h3><p>${num(lex.length)} مدخلًا تشمل أسماء وألقابًا وجذورًا. يوجد رسم في ${num(lex.filter((x) => x[2]).length)} منها. المعاني المرجعية بالإنجليزية أو الألمانية، وأضفنا شروحًا عربية مختصرة لـ${num(lex.filter((x) => x[6]).length)} مدخلًا و${num(corpus.filter((x) => x[5]).length)} شاهدًا. بعض كلمات الشواهد لها معرّفات خارج هذه المجموعة. الشروح والقراءات التعليمية قابلة للمراجعة المتخصصة.</p>
 <p class="note">العلامات مرتّبة خطيًا لتسهيل التفكيك، وقد تختلف عن توزيع النقش الأصلي. تشير الرموز بين معقوفين إلى علامات لا يدعمها الخط. تعرض المصادر أكثر من طريقة للنقل، مثل j وꞽ. المعلّم صوت اصطناعي مسجّل، بإجابات معدّة مسبقًا.</p>
 <h3>المراجع والحقوق</h3><p>المصدر الأكاديمي للكلمات والشواهد هو Thesaurus Linguae Aegyptiae. يحتفظ معجم TLA وتكييفه بترخيص CC BY-SA 4.0. راجعنا أيضًا دروس مكتبة الإسكندرية في العلامات واتجاه الكتابة، ودليل متحف المتروبوليتان. الرسمة مولّدة للتطبيق.</p>
 <details><summary>البيانات والتراخيص بالتفصيل</summary><div class="licenses">${esc(CREDITS)}</div></details><p class="little">عَنخ 1.1.0</p>`;
  } else if (k === 'stats') {
    title = 'تقدّمي';
    out = `<div class="stats">${[
      [p.stars, 'نجوم'],
      [p.done.length, 'دروس'],
      [p.game, 'جولات'],
    ]
      .map(([v, t]) => '<div><b>' + num(v) + '</b><small>' + t + '</small></div>')
      .join(
        '',
      )}</div>${progress(p.done.length, lessons.length)}<p>تحصل على نجمة مع كل إجابة صحيحة. الأسئلة التي أخطأت فيها ترجع لك في المراجعة.</p>
 ${p.mistakes.length ? b('game:review', 'مراجعة ' + num(p.mistakes.length) + ' أسئلة', 'btn more') : ''}${b('saved', 'محفوظاتي · ' + num(p.saved.length), 'mini more') + b('nav:0', 'العودة للدروس', 'link more')}`;
  } else if (tab === 'd') {
    title = 'تدرّب على الرسم';
    out = `<p class="center">مرّر إصبعك فوق العلامة. التدريب حرّ بلا تقييم.</p><div class="pad">${hier(id)}<canvas id="canvas" width="800" height="800"></canvas></div><div class="controls center">${b('undo', ico('undo') + 'تراجع', 'mini') + b('erase', 'امسح الرسم', 'mini') + b('guide', 'إظهار أو إخفاء الدليل', 'mini')}</div>`;
  }
  if (!out) {
    hide();
    return;
  }
  sheet.innerHTML =
    `<div class="row sheetbar"><div class="controls">${historyStack.length > 1 ? iconBtn('up', 'back', 'رجوع') : ''}<h3>${title}</h3></div><div class="controls">${save}${iconBtn('close', 'close', 'إغلاق')}</div></div>` +
    out;
  sheet.scrollTop = historyStack[historyStack.length - 1].scroll || 0;
  sheet.querySelector('button').focus({ preventScroll: true });
  if (tab === 'd') canvasInit();
}
const bits = (g) =>
  `<div class="wordbits">${[...g.replace(/〔.*?〕/g, '')]
    .filter((x) => signMap.has(x))
    .map((x) => b('open:g' + x, hier(x) + lat(signMap.get(x)[1]), 'bit'))
    .join('')}</div>`;
function wordRow(x) {
  return b(
    'open:w' + x[0],
    `<div class="row">${x[2] ? hier(x[2]) : ''}${lat(x[1])}<span dir="auto">${esc(x[6] || x[4].split(';')[0])}</span></div>`,
    'sample',
  );
}
function sampleRow(x) {
  return b(
    'open:s' + x[0],
    hier(x[1]) +
      '<div class="cut">' +
      lat(x[2]) +
      '</div>' +
      `<div dir="auto">${esc(x[5] || x[3])}</div>`,
    'sample',
  );
}
function up() {
  if (historyStack.length <= 1) return hide();
  historyStack.pop();
  openDetail(historyStack[historyStack.length - 1].k, true);
}
let strokes = [],
  redraw;
function canvasInit() {
  const can = $('canvas'),
    ctx = can.getContext('2d');
  let finger = null;
  strokes = [];
  redraw = () => {
    ctx.clearRect(0, 0, 800, 800);
    ctx.lineWidth = 13;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#09695a';
    for (let points of strokes) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (let v of points) ctx.lineTo(...v);
      ctx.stroke();
    }
  };
  const add = (e) => {
    if (e.pointerId !== finger) return;
    let r = can.getBoundingClientRect();
    strokes[strokes.length - 1].push([
      ((e.clientX - r.left) * 800) / r.width,
      ((e.clientY - r.top) * 800) / r.height,
    ]);
    redraw();
  };
  can.onpointerdown = (e) => {
    if (finger != null) return;
    finger = e.pointerId;
    can.setPointerCapture(finger);
    strokes.push([]);
    add(e);
  };
  can.onpointermove = add;
  can.onpointerup = can.onpointercancel = () => (finger = null);
}

function games() {
  main.innerHTML =
    heading('ساحة اللعب', 'العب على مهلك واجمع نجمة لكل إجابة صحيحة.', sndToggle()) +
    `<div class="modecards">${[
      ['match', '𓆣', 'وصّل العلامات', '٤ أزواج من الرسوم والمعاني'],
      ['sentence', '𓏞', 'اقرأ الجملة', 'اختر معنى شاهد قصير'],
      ['quiz', '𓅓', 'لغز العلامة', '٥ أسئلة عن الكلمات والرموز'],
      ['words', '𓉐', 'كلمات من القاموس', '٥ كلمات مصوّرة ومعانيها بالعربي'],
      ['savedquiz', '𓏛', 'اختبر محفوظاتك', 'تدرّب على الكلمات اللي حفظتها'],
      ['number', '𓍢', 'حساب الكاتب', 'احسب قيمة علامات الأعداد'],
      ['draw', '𓂀', 'مرسم الكاتب', 'تدرّب على الخط بإصبعك'],
      [
        'review',
        '𓏜',
        'راجع أخطاءك',
        p.mistakes.length ? num(p.mistakes.length) + ' أسئلة للمراجعة' : 'أي إجابة خاطئة هتلاقيها هنا',
      ],
    ]
      .map(([k, g, t, d]) => stack('game:' + k, g, t, d))
      .join('')}</div>`;
}
// For each word keep its own dictionary ID. Only use distractors with a
// different writing, reading, gloss and first reference sense.
const quizPool = lex.filter(
  (r) =>
    r[6] &&
    r[6].length <= 24 &&
    /^[𓀀-𓐮]{1,7}$/u.test(r[2]) &&
    !['اسم عَلَم', 'لقب', 'جذر'].includes(r[3]),
);
function wordQuestions(saved) {
  let pool = saved
    ? shuffle(
        p.saved
          .filter((k) => k[0] === 'w')
          .map((k) => lexMap.get(k.slice(1)))
          .filter((r) => r && r[4]),
      )
    : shuffle(quizPool);
  const qs = [],
    chosen = new Set();
  for (const r of pool) {
    const ar = !!r[6],
      key = r[1] + '|' + r[2];
    if (chosen.has(key)) continue;
    const gloss = (x) => (ar ? x[6] : x[4].split(';')[0]);
    const distractors = ar ? shuffle(quizPool) : shuffle(lex.filter((x) => x[5] === r[5] && x[4]));
    let options = [gloss(r)];
    for (const x of distractors) {
      if (
        x[1] === r[1] ||
        (x[2] && x[2] === r[2]) ||
        x[4].split(';')[0] === r[4].split(';')[0] ||
        options.includes(gloss(x))
      )
        continue;
      options.push(gloss(x));
      if (options.length === 3) break;
    }
    if (options.length < 3) continue;
    qs.push([
      r[2] || '',
      '',
      r[1],
      'أيّ معنى يناسب هذا المدخل؟',
      options,
      'المعنى المختار لهذا المدخل هو «' + gloss(r) + '». افتح البطاقة لقراءة التفاصيل.',
      'w' + r[0],
    ]);
    chosen.add(key);
    if (qs.length === 5) break;
  }
  return qs;
}
let round = null;
function start(k, n) {
  hide();
  silence();
  active = k;
  if (k === 'draw') {
    active = null;
    openDetail('g𓂀');
    openDetail('d𓂀');
    return;
  }
  if (k === 'match') return matchGame();
  let qs = [],
    title = '',
    idx = +n;
  if (k === 'words' || k === 'savedquiz') {
    title = k === 'words' ? 'كلمات من القاموس' : 'اختبر محفوظاتك';
    qs = wordQuestions(k === 'savedquiz');
    if (!qs.length) {
      active = null;
      state = base();
      go(1);
      notify('احفظ بطاقة كلمة لها معنى، ثم جرّب مرّة أخرى');
      return;
    }
  }
  if (k === 'lesson') {
    qs = lessons[idx][3];
    title = lessons[idx][1];
  }
  if (k === 'review') {
    if (!p.mistakes.length) {
      active = null;
      notify('ممتاز، لا توجد أخطاء بانتظارك');
      return;
    }
    qs = shuffle(p.mistakes).slice(0, 10);
    title = 'مراجعة الأخطاء';
  }
  if (k === 'quiz') {
    title = 'لغز العلامة';
    qs = shuffle(easy)
      .slice(0, 5)
      .map(([g, t]) => [
        g,
        '',
        '',
        'ماذا تعني العلامة هنا؟',
        [
          t,
          ...shuffle(easy.filter((x) => x[0] !== g))
            .slice(0, 2)
            .map((x) => x[1]),
        ],
        notes[g] || 'المعنى هنا «' + t + '». راجع البطاقة لتعرف نقل الكلمة.',
      ]);
  }
  if (k === 'sentence') {
    title = 'اقرأ الجملة';
    let pool = corpus.slice(0, 10);
    qs = shuffle(pool)
      .slice(0, 5)
      .map((d) => [
        d[1],
        '',
        d[2],
        'ما معنى هذا الشاهد؟',
        [
          d[5],
          ...shuffle(pool.filter((x) => x !== d))
            .slice(0, 2)
            .map((x) => x[5]),
        ],
        'المعنى «' + d[5] + '»',
        's' + d[0],
      ]);
  }
  if (k === 'number') {
    title = 'حساب الكاتب';
    let ns = shuffle([11, 12, 22, 31, 41, 14, 23, 102, 111, 121, 131, 201, 202, 212, 221]);
    qs = ns.slice(0, 5).map((x) => {
      let h = Math.floor(x / 100),
        t = Math.floor((x % 100) / 10),
        u = x % 10;
      return [
        '𓍢'.repeat(h) + '𓎆'.repeat(t) + '𓏺'.repeat(u),
        '',
        'الحبل بمائة، والقوس بعشرة، والشرطة بواحد.',
        'كم يساوي هذا العدد؟',
        [x, x + 9, x - 9].map(num),
        'اجمع ' + num(h * 100) + ' و' + num(t * 10) + ' و' + num(u) + ' فيكون الناتج ' + num(x),
      ];
    });
  }
  round = { k, idx, qs, title, pos: 0, score: 0, answered: false };
  question();
}
function activityBar(t) {
  return `<div class="row">${iconBtn('exit', 'back', 'عودة')}<h3>${esc(t)}</h3>${sndToggle()}</div>`;
}
function choiceText(v) {
  return /^[𓀀-𓐮]+$/u.test(v) ? hier(v) : /^[a-zꜥ]+$/.test(v) ? lat(v) : esc(v);
}
function question() {
  silence();
  let { k, qs, idx, pos, title } = round,
    [g, t, desc, q, options] = qs[pos];
  round.answered = false;
  main.innerHTML = `<div class="activity">${activityBar(title)}<div class="row note"><span>سؤال ${num(pos + 1)} من ${num(qs.length)}</span><span>${num(round.score)} إجابات صحيحة</span></div>${progress(pos + 1, qs.length)}
 <div class="panel question">${k === 'lesson' && pos === 0 ? audioBtn(idx, 'اسمع المعلّم') : ''}
 <div class="detailpic">${hier(g)}</div>${t ? '<h2>' + t + '</h2>' : ''}
 <p>${k === 'sentence' || qs[pos][6] ? lat(desc) : mixed(desc)}</p><h3>${q}</h3><div class="choices ${options.some((x) => x.length > 7) ? 'long' : ''}">${shuffle(
   options.map((_, i) => i),
 )
   .map((i) => b('answer:' + i, choiceText(options[i]), 'choice'))
   .join('')}</div>
 <div id="feedback" aria-live="polite"></div></div><div class="center">${b('showbits', 'افتح علامات السؤال في القاموس', 'link more')}</div><div id="qbits" hidden>${bits(g)}</div></div>`;
  window.scrollTo(0, 0);
  if (p.audio && k === 'lesson' && pos === 0) sound(idx, main.querySelector('.play'));
}
function answer(i, el) {
  if (round.answered) return;
  round.answered = true;
  const { qs, pos, k } = round,
    x = qs[pos],
    correct = i === 0;
  silence();
  for (let x of document.querySelectorAll('.choice')) {
    x.disabled = true;
    if (x.dataset.do === 'answer:0') x.classList.add('good');
  }
  p.mistakes = p.mistakes.filter((m) => m[0] !== x[0] || m[3] !== x[3] || m[6] !== x[6]);
  if (correct) {
    p.stars++;
    round.score++;
  } else {
    el.classList.add('bad');
    p.mistakes.push(x);
  }
  persist();
  $('feedback').innerHTML =
    `<div class="feedback ${correct ? '' : 'miss'}"><b>${correct ? 'أحسنت! نجمة لك' : 'الإجابة الصحيحة ' + choiceText(x[4][0])}</b><p>${mixed(x[5])}</p>${x[6] ? b('open:' + x[6], x[6][0] === 'w' ? 'بطاقة الكلمة' : 'فكّ الجملة', 'link') : ''}${b('next', (pos + 1 === qs.length ? 'اعرض النتيجة' : 'التالي') + ico('next'), 'btn wide')}</div>`;
  if (p.audio) sound(correct ? 20 : 21);
  $('feedback').scrollIntoView({ block: 'nearest' });
}
function finish() {
  silence();
  let { k, idx, score, qs } = round;
  active = 'result';
  if (k === 'lesson') {
    if (!p.done.includes(idx)) p.done.push(idx);
    if (p.audio) sound(22);
  } else p.game++;
  persist();
  main.innerHTML = `<div class="activity summary center panel">${hier('𓇼')}<h1>${k === 'lesson' ? 'أتممت الدرس' : 'اكتملت الجولة'}</h1><p class="percent">${num(score)} من ${num(qs.length)}</p><p>${score === qs.length ? 'كل إجاباتك صحيحة!' : 'تقدر تراجع الأسئلة الصعبة وتجرّب تاني.'}</p>
 ${k === 'lesson' && idx + 1 < lessons.length ? b('lesson:' + (idx + 1), 'الدرس التالي' + ico('next'), 'btn wide') : ''}
 ${p.mistakes.length && k !== 'review' ? b('game:review', 'راجع أخطاءك', 'btn wide secondary') : ''}
 ${(k === 'review' && !p.mistakes.length ? '' : b(k === 'lesson' ? 'lesson:' + idx : 'game:' + k, 'العب مرة أخرى', 'btn wide secondary')) + b('exit', 'رجوع', 'link more')}</div>`;
  window.scrollTo(0, 0);
}
let pairs, chosen, busy;
function matchGame() {
  pairs = shuffle(easy).slice(0, 4);
  chosen = null;
  busy = false;
  round = { k: 'match', qs: pairs, score: 0 };
  let keys = [0, 1, 2, 3];
  main.innerHTML = `<div class="activity">${activityBar('وصّل العلامات')}<div class="panel center"><p>اضغط على علامة، ثم اختر معناها.</p><div class="match">${[
    0, 1,
  ]
    .map(
      (side) =>
        '<div>' +
        shuffle(keys)
          .map((i) => b('pair:' + side + ':' + i, side ? pairs[i][1] : hier(pairs[i][0]), 'item'))
          .join('') +
        '</div>',
    )
    .join('')}</div><p id="matched" class="prompt">٠ من ٤</p></div></div>`;
  window.scrollTo(0, 0);
}
function pair(side, i, el) {
  if (busy || el.disabled) return;
  if (!chosen || chosen[0] === side) {
    if (chosen) chosen[2].classList.remove('chosen');
    chosen = [side, i, el];
    el.classList.add('chosen');
    return;
  }
  const ok = i === chosen[1],
    both = [chosen[2], el];
  chosen = null;
  both.forEach((x) => {
    x.classList.remove('chosen');
    x.classList.add(ok ? 'good' : 'bad');
    x.disabled = ok;
  });
  if (p.audio) sound(ok ? 20 : 21);
  if (ok) {
    round.score++;
    p.stars++;
    persist();
    $('matched').textContent = num(round.score) + ' من ٤';
    if (round.score === 4) $('matched').innerHTML = b('matchend', 'اعرض النتيجة', 'btn more');
  } else {
    busy = true;
    $('matched').textContent = 'حاول تاني';
    let ref = round;
    setTimeout(() => {
      if (round === ref && active === 'match') {
        busy = false;
        both.forEach((x) => x.classList.remove('bad'));
        $('matched').textContent = num(round.score) + ' من ٤';
      }
    }, 650);
  }
}
function back() {
  if (!overlay.hidden) {
    up();
    return true;
  }
  if (active || page !== 0) {
    go(active ? page : 0);
    return true;
  }
  return false;
}
window.ankhBack = back;
overlay.addEventListener('click', (e) => {
  if (e.target === overlay) hide();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') back();
  if (e.key === 'Tab' && !overlay.hidden) {
    const els = [...sheet.querySelectorAll('button,summary')],
      x = els.indexOf(document.activeElement);
    if (e.shiftKey && x === 0) {
      els[els.length - 1].focus();
      e.preventDefault();
    } else if (!e.shiftKey && x === els.length - 1) {
      els[0].focus();
      e.preventDefault();
    }
  }
});
document.addEventListener('click', (e) => {
  let el = e.target.closest('[data-do]');
  if (!el) return;
  let [a, x, y] = el.dataset.do.split(':');
  switch (a) {
    case 'nav':
      if (+x === 1) {
        state = base();
      }
      go(+x);
      if (y === 'search') $('q').focus();
      break;
    case 'stats':
    case 'updates':
    case 'about':
      openDetail(a);
      break;
    case 'saved':
      state = base((p.saved[p.saved.length - 1] || '')[0] || 'w');
      state.fav = true;
      go(1);
      break;
    case 'favonly':
      state = { ...base(state.tab), fav: !state.fav };
      dictionary();
      break;
    case 'open':
      openDetail(x);
      break;
    case 'trace':
      openDetail('d' + x);
      break;
    case 'erase':
      strokes = [];
      redraw();
      break;
    case 'undo':
      strokes.pop();
      redraw();
      break;
    case 'guide': {
      let g = sheet.querySelector('.pad .h');
      g.hidden = !g.hidden;
      break;
    }
    case 'up':
      up();
      break;
    case 'close':
      hide();
      break;
    case 'audio':
      sound(+x, el);
      break;
    case 'save': {
      const saved = p.saved.includes(x);
      if (saved) p.saved = p.saved.filter((k) => k !== x);
      else p.saved.push(x);
      persist();
      el.classList.toggle('on', !saved);
      el.title = saved ? 'حفظ' : 'إلغاء الحفظ';
      el.setAttribute('aria-label', el.title);
      notify(saved ? 'اتشالت من المحفوظات' : 'اتحفظت للمراجعة');
      if ($('results')) search();
      break;
    }
    case 'expand': {
      let list = corpus.filter((r) => r[4].includes(x)),
        n = $('examples').children.length;
      $('examples').insertAdjacentHTML(
        'beforeend',
        list
          .slice(n, n + 15)
          .map(sampleRow)
          .join(''),
      );
      if (n + 15 >= list.length) el.remove();
      break;
    }
    case 'tab':
      state = { ...base(x), q: state.q, fav: state.fav };
      dictionary();
      break;
    case 'arabic':
      state = base('s');
      state.only = true;
      go(1);
      break;
    case 'reset':
      state = base(state.tab);
      dictionary();
      break;
    case 'toggle':
      p.audio = !p.audio;
      persist();
      silence();
      el.outerHTML = sndToggle();
      notify(p.audio ? 'الصوت التلقائي شغّال' : 'الصوت التلقائي متوقّف');
      break;
    case 'clear':
      state.q = '';
      $('q').value = '';
      state.limit = 36;
      search();
      $('q').focus();
      break;
    case 'only':
    case 'pics':
      state[a] = !state[a];
      state.limit = 36;
      dictionary();
      break;
    case 'keys':
      keyboard();
      break;
    case 'insert':
      state.q = (state.tab === 'g' ? '' : state.q) + x;
      $('q').value = state.q;
      state.limit = 36;
      search();
      break;
    case 'more':
      state.limit += 36;
      renderRows(state.limit - 36);
      break;
    case 'lookup':
      lookup(x);
      break;
    case 'today':
      p.phrase = Number(x);
      persist();
      go(2);
      break;
    case 'phrase':
      silence();
      p.phrase = (p.phrase + 10 + Number(x)) % 10;
      teacher();
      persist();
      break;
    case 'lesson':
      start('lesson', x);
      break;
    case 'game':
      start(x);
      break;
    case 'answer':
      answer(+x, el);
      break;
    case 'next':
      if (++round.pos < round.qs.length) question();
      else finish();
      break;
    case 'showbits':
      $('qbits').hidden = !$('qbits').hidden;
      if (!$('qbits').hidden) $('qbits').scrollIntoView({ block: 'nearest' });
      break;
    case 'exit':
      go(page);
      break;
    case 'pair':
      pair(+x, +y, el);
      break;
    case 'matchend':
      finish();
      break;
  }
});
go(0);
