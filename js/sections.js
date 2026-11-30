// ---- Разделы: Календарь, Задачи, Привычки, Финансы ----
// Каждый раздел регистрирует себя в SEC: name, icon, title(), html(), move(n), today(), create(), newLabel
const SEC = {};
// Какие разделы во вкладках телефона и в боковой панели ПК и в каком порядке — выбирает пользователь (js/layout.js: navSecs()).
// «Профиль» и «Настройки» — внизу панели и в шапке. «Цели» — вкладка внутри «Задач» (решение пользователя 4 октября 2026);
// SEC.goals — только заголовок, пример и боковой блок для этой вкладки.
const SEC_ALL = ['home', 'cal', 'tasks', 'habits', 'fin', 'timer', 'profile', 'profedit', 'settings'];
// При запуске — «Главная» (или последний раздел, если так выбрано в настройках)
let sec = S.settings.startSec === 'last' && SEC_ALL.includes(S.settings.sec) ? S.settings.sec : 'home';
SEC.cal = { name:'Календарь', icon:IC.cal, newLabel:'Создать' };

function setSec(s) {
  if (!SEC[s] || s === sec) return;
  // Куда въезжает страница: на вкладку правее — справа, левее — слева, не вкладка (профиль, настройки) — проявляется (22 ноября 2026: всегда справа дёргало)
  const tl = navSecs(), ia = tl.indexOf(sec), ib = tl.indexOf(s), dir = ia < 0 || ib < 0 ? 'f' : ib < ia ? -1 : 1;
  if (s === 'settings') { stOpen = null; stQ = ''; }   // Настройки всегда открываются со списка разделов и без поиска (pages.js)
  sec = s; S.settings.sec = s; save();
  if (s === 'habits' || s === 'fin') miniAnchor = pd(secYM + '-01'); else syncMini();
  closeQuick(); if (sheetOpen()) closeSheet();
  window.scrollTo(0, 0);
  render(dir);
}
ACT.sec = el => setSec(el.dataset.s);

// ---- История страниц: «назад» смахиванием от левого края (телефон; просьба пользователя 23 октября 2026: «если человек зашел не на ту
// страницу ему не приходилось лезть через весь экран, а нужно было просто смахнуть рукой»; выбор — «Назад от края», «Страница едет за пальцем»).
// Каждая новая страница запоминает прошлую (navStack: раздел, вид, вкладка, раздел настроек, друг, прокрутка; на телефоне — снимок экрана
// для анимации, у последних NAV_SNAPS). «Назад» — на прошлую, а если возвращаться некуда — на Главную. Вернулись туда, откуда пришли
// (вкладкой, «‹ Все настройки»), — это шаг назад, а не новый. Жест — js/input.js; на Android «Назад» системы делает то же (шаг в истории браузера)
const NAV_MAX = 20, NAV_SNAPS = 5;
let navStack = [], navCur = null, navRestoring = false, navHist = false, navPend = false;
// Одна страница — раздел (Календарь и Задачи при «Плане» — одна), раздел настроек на телефоне, друг; вид и вкладка внутри — та же страница
const navKey = () => (planOn() && (sec === 'cal' || sec === 'tasks') ? 'plan' : sec) + '|' + (sec === 'settings' && stPhone() ? stOpen || '' : '') + '|' + (sec === 'friend' ? fr.cur || '' : '');
const navLoc = () => ({ s: sec, v: view, t: tView, st: stOpen, fr: fr.cur, pe: peTab, y: scrollY });
const navCanBack = () => navStack.length > 0 || sec !== 'home';
const navOk = s => !!SEC[s] && secOn(s);   // раздел с тех пор выключили — туда не возвращаемся
addEventListener('scroll', () => { if (navCur) navCur.loc.y = scrollY; }, { passive: true });
// Снимок страницы для жеста: копия .app; шапка зависит от страницы (body[data-…]) — то, что в ней видно сейчас, переносим прямо в копию
function navSnap() {
  const app = $('.app'); if (!app) return null;
  const c = app.cloneNode(true), lh = app.querySelector('header'), ch = c.querySelector('header');
  if (lh && ch) { const L = [lh, ...lh.querySelectorAll('*')], C = [ch, ...ch.querySelectorAll('*')];
    L.forEach((el, i) => { const s = getComputedStyle(el), x = C[i]; if (!x) return; x.style.setProperty('display', s.display, 'important');
      if (el.id === 'ttl') { x.style.textAlign = s.textAlign; x.style.paddingLeft = s.paddingLeft; } }); }
  return c;
}
// render() в начале: открылась другая страница — прошлая уходит в историю
function navTrack() {
  const k = navKey();
  if (!navCur || k === navCur.k) { navCur = { k, loc: navLoc() }; if (!navStack.length) navGuard(); return; }
  if (!navRestoring) {
    const top = navStack[navStack.length - 1];
    if (top && top.k === k) navStack.pop();
    else {
      navStack.push({ k: navCur.k, loc: navCur.loc, snap: innerWidth < 900 ? navSnap() : null });
      if (navStack.length > NAV_MAX) navStack.shift();
      navStack.slice(0, -NAV_SNAPS).forEach(x => { x.snap = null; });
    }
  }
  navCur = { k, loc: navLoc() };
  if (!navRestoring) navGuard();
}
// Назад: прошлая страница целиком, как её оставили (вид, вкладка, прокрутка); anim — страница въезжает слева («Назад» Android)
function navBack(anim) {
  let it = navStack.pop(); while (it && !navOk(it.loc.s)) it = navStack.pop();
  const L = it ? it.loc : sec !== 'home' ? { s: 'home', y: 0 } : null;
  if (!L) return false;
  navRestoring = true;
  try {
    if (L.v) view = L.v; if (L.t) tView = L.t; if (L.fr) fr.cur = L.fr; if (L.pe) peTab = L.pe;
    if (L.s !== sec) { sec = L.s; S.settings.sec = sec; save(); if (sec === 'habits' || sec === 'fin') miniAnchor = pd(secYM + '-01'); else syncMini(); }
    if (sec === 'settings') stOpen = L.st || null;
    closeQuick(); if (sheetOpen()) closeSheet();
    render(anim ? -1 : 0);
  } finally { navRestoring = false; }
  window.scrollTo(0, L.y || 0); if (navCur) navCur.loc.y = L.y || 0;
  navGuard();
  return true;
}
// Android: «Назад» системы — шаг в истории браузера. Пока есть куда вернуться, в истории лежит один свой шаг (как у окон — shHistOpen)
function navGuard() {
  if (navHist || !navCanBack()) return;
  if (shBack) { navPend = true; return; }   // окно ещё закрывается и его шаг назад не дошёл — свой шаг добавим после (calendar.js, popstate)
  navPend = false; navHist = true; try { history.pushState({ pnav: 1 }, ''); } catch (e) {}
}
const navPop = () => { navHist = false; navBack(true); };

// ---- Свой адрес у каждой страницы (30 ноября 2026; выбор пользователя «Приложение — свой адрес»): app.parsimony.ru/#/profile, #/calendar/week,
// #/goals, #/settings/look, #/u/ник… Обновили страницу — та же страница; ссылку можно отправить; вписали адрес — открылась та страница.
// Адрес меняется без новых шагов в истории (replaceState): «Назад» работает как раньше — navGuard / navPop. Свои записи в истории помечены
// (state не пустой), шаг «Назад» на них — navPop; новый шаг с пустым state и адресом #/… — адрес вписали руками или нажали ссылку (routeGo).
// Ссылки по старым правилам (#share=, #friend=, #u=, #d=, #s=, #m=, #ai) по-прежнему разбирают свои обработчики и стирают их (hashClear)
const routeIs = h => typeof h === 'string' && h.indexOf('#/') === 0;
const routeOwn = h => /^#(share|friend|u|d|s|m)=|^#ai$/.test(h || '');
const hashClear = () => { try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} };
const ROUTE_SEC = { home: 'home', calendar: 'cal', tasks: 'tasks', goals: 'tasks', habits: 'habits', finance: 'fin', timer: 'timer', profile: 'profile', settings: 'settings',
  leaders: 'leaders', coins: 'shop', shop: 'shop', plans: 'plans', admin: 'admin' };
function routeOf() {
  if (sec === 'cal') return '#/calendar/' + view;
  if (sec === 'tasks') return tView === 'goals' ? '#/goals' : tView === 'all' ? '#/tasks/all' : '#/tasks';
  if (sec === 'fin') return '#/finance';
  if (sec === 'profedit') return '#/profile/edit';
  if (sec === 'settings') return '#/settings' + (stOpen && stPhone() ? '/' + stOpen : '');
  if (sec === 'leaders') return '#/leaders' + (frScope === 'all' ? '/all' : '');
  if (sec === 'shop') return cnTab === 'shop' ? '#/shop' : '#/coins';
  if (sec === 'admin') return '#/admin' + (adm.tab && adm.tab !== 'sum' ? '/' + adm.tab : '');
  if (sec === 'person') return pr && pr.nick ? '#/u/' + pr.nick : '#/home';
  if (sec === 'friend') { const f = fr.list.find(x => x.uid === fr.cur); return f && f.nick ? '#/u/' + f.nick : fr.cur ? '#/friend/' + fr.cur : '#/profile'; }
  return '#/' + sec;
}
// Адрес → что открыть: { s — раздел, v — вид календаря, t — вкладка задач, st — раздел настроек, scope, tab, nick, uid } или null
function routeRead(h) {
  const m = /^#\/([a-z]*)(?:\/([\w.@-]{1,40}))?\/?$/i.exec(h || ''); if (!m) return null;
  const a = (m[1] || 'home').toLowerCase(), b = (m[2] || '').toLowerCase();
  if (a === 'u') { const n = b.replace(/^@/, ''); return FR_NICK.test(n) ? { s: 'person', nick: n } : null; }
  if (a === 'friend') return /^[0-9a-f-]{36}$/.test(b) ? { s: 'friend', uid: b } : null;
  const s = ROUTE_SEC[a]; if (!s) return null;
  const r = { s };
  if (s === 'cal' && ['month', 'week', 'day', 'list'].includes(b)) r.v = b;
  if (s === 'tasks') r.t = a === 'goals' ? 'goals' : b === 'all' ? 'all' : 'main';
  if (s === 'profile' && b === 'edit') r.s = 'profedit';
  if (s === 'settings' && ST_SEC.some(x => x[0] === b)) r.st = b;
  if (s === 'leaders') r.scope = b === 'all' ? 'all' : 'friends';
  if (s === 'shop') r.tab = a === 'shop' ? 'shop' : 'tasks';
  if (s === 'admin' && ADM_KEY[b]) r.tab = b;
  return r;
}
// Можно ли туда: раздел есть и включён; админка — только админу, тарифы — когда включены, друг — только свой
const routeOk = r => !!r && !!SEC[r.s] && (r.s === 'person' || navOk(r.s)) && (r.s !== 'admin' || NAME_ADMIN) && (r.s !== 'plans' || plansOn())
  && (r.s !== 'friend' || fr.list.some(x => x.uid === r.uid && x.state === 'ok'));
const routeSub = r => { if (r.v) view = r.v; if (r.t) tView = r.t; if (r.scope) frScope = r.scope; if (r.s === 'shop') cnTab = r.tab; if (r.s === 'admin' && r.tab) adm.tab = r.tab; if (r.uid) fr.cur = r.uid; };
// При запуске — до первой отрисовки (страница по нику и данные страниц — после неё, routeAfter)
function routeSet(r) {
  if (r.s === 'person') return;
  routeSub(r);
  if (r.s === 'settings') stOpen = r.st && stPhone() ? r.st : null;
  sec = r.s; S.settings.sec = sec;
  if (sec === 'habits' || sec === 'fin') miniAnchor = pd(secYM + '-01'); else syncMini();
}
function routeAfter(r) {
  if (r.s === 'person') return openPerson(r.nick);
  if (r.s === 'friend' || r.s === 'leaders') frLoad(true);
  if (r.s === 'leaders' && frScope === 'all') frLoadAll(true);
  if (r.s === 'shop') coinsLoad();
  if (r.s === 'plans') planLoad();
  if (r.s === 'admin') admLoad(adm.tab);
  if (r.s === 'settings' && r.st && !stPhone()) stJump(r.st);
}
// Вписали адрес или нажали ссылку #/… — как переход кнопкой (прошлая страница уходит в историю «назад»)
function routeGo(h) {
  const r = routeRead(h);
  if (!routeOk(r)) return routeSync();   // непонятный адрес или туда нельзя — остаёмся, в адресе — текущая страница
  if (r.s === 'person') return openPerson(r.nick);
  if (r.s === 'settings' && r.st) return stJump(r.st);
  if (sheetOpen()) closeSheet();
  routeSub(r);
  if (r.s === 'settings') stOpen = null;
  if (sec === r.s) { window.scrollTo(0, 0); render(); } else setSec(r.s);
  if (r.s !== 'settings') routeAfter(r);
}
// Адрес текущей страницы — в строку браузера (render() и после шагов в истории); свою запись в истории помечаем
function routeSync() {
  const h = location.hash; if (routeOwn(h)) return;   // ссылку по старым правилам ещё не разобрали — не трогаем
  const r = routeOf(); if (h === r && history.state) return;
  try { history.replaceState(history.state || { pbase: 1 }, '', location.pathname + location.search + r); } catch (e) {}
}
// Safari может не присылать popstate на переход по ссылке #/… — тогда ловим hashchange (после popstate, если он был)
addEventListener('hashchange', () => setTimeout(() => { const h = location.hash; if (routeIs(h) && !history.state && h !== routeOf()) routeGo(h); }, 0));

// Месяц как строка «2026-10»
const ymOf = k => k.slice(0, 7);
const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const ymDays = ym => { const [y, m] = ym.split('-').map(Number), n = new Date(y, m, 0).getDate(); return [...Array(n)].map((_, i) => ym + '-' + String(i + 1).padStart(2, '0')); };
const ymTitle = ym => { const [y, m] = ym.split('-').map(Number); return MON[m - 1] + ' ' + y; };
// В шапке телефона мало места: текущий год не пишем
// На телефоне в шапке мало места: текущий год не пишем, другой — с коротким месяцем («Сен 2025»)
const ymHead = ym => innerWidth >= 900 ? ymTitle(ym) : ym.slice(0, 4) !== todayK().slice(0, 4) ? MON[Number(ym.slice(5)) - 1].slice(0, 3) + ' ' + ym.slice(0, 4) : MON[Number(ym.slice(5)) - 1];
const ymGen = ym => { const [y, m] = ym.split('-').map(Number); return MONG[m - 1]; };
let secYM = ymOf(todayK());   // месяц, открытый в «Привычках» и «Финансах»

// Навигация: боковая панель на ПК и вкладки внизу на телефоне
const navHTML = () => `<nav class="sb-nav">${navSecs().map(s => `<button class="sb-nv${s === sec ? ' on' : ''}" data-act="sec" data-s="${s}">${I(SEC[s].icon, 17)}${SEC[s].name}${SEC[s].beta ? '<em class="beta" title="Экспериментальный раздел">β</em>' : ''}${s === 'timer' ? '<span class="tm-mini"></span>' : ''}</button>`).join('')}</nav>`;
let planLast = 'cal';
function tabbarRender() {
  const tb = $('#tabbar'); if (!tb) return;
  // «План» (телефон): одна кнопка на месте первого из Календаря и Задач; открывает тот из них, что был последним
  const all = navSecs(), plan = planOn(), P = s => plan && (s === 'cal' || s === 'tasks');
  if (P(sec)) planLast = sec;
  const L = plan ? all.filter(s => s !== (all.indexOf('cal') < all.indexOf('tasks') ? 'tasks' : 'cal')) : all; tb.dataset.n = L.length;
  // Те же вкладки — меняем только отметку текущей, кнопки не пересоздаём: нажатая кнопка не «прыгает» посреди анимации нажатия (22 ноября 2026)
  const key = L.join(',') + '|' + plan;
  if (tb.dataset.key === key && tb.children.length === L.length) {
    L.forEach((s, i) => { const b = tb.children[i], p = P(s), on = p ? P(sec) : s === sec; b.classList.toggle('on', on); b.dataset.s = p ? planLast : s; if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    return;
  }
  tb.dataset.key = key;
  tb.innerHTML = L.map(s => { const p = P(s), on = p ? P(sec) : s === sec, go = p ? planLast : s, nm = p ? 'План' : SEC[s].name;
    return `<button class="tb-b${on ? ' on' : ''}" data-act="sec" data-s="${go}" aria-label="${nm}"${on ? ' aria-current="page"' : ''}>${I(p ? IC.cal : SEC[s].icon, 22)}<span>${nm}</span></button>`; }).join('');
}

// ---- «Вы пропустили»: разовые дела прошлых дней без галочки ----
// Повторяющийся распорядок (работа, обед) сюда не попадает — иначе он был бы здесь каждый день.
const missedList = () => {
  const t = todayK(), from = addDays(t, -30);
  return S.events.filter(e => !isRec(e) && !e.done && e.date < t && e.date >= from)
    .sort((a, b) => b.date.localeCompare(a.date) || (a.time || '').localeCompare(b.time || ''));
};
// thin — тонкая строка «Пропущено: N · Разобрать» в Плане и Задачах; целиком плашка только на Главной (аудит 18 октября 2026: была на четырёх экранах)
function missedBar(full, thin) {
  const l = missedList(); if (!l.length) return '';
  if (thin) return `<button class="missbar thin" data-act="missopen">${I(IC.alert, 16)}<span><b>Пропущено: ${plural(l.length, ['дело', 'дела', 'дел'])}</b></span><em>Разобрать</em></button>`;
  const names = l.slice(0, full ? 3 : 2).map(e => esc(e.title)).join(', ') + (l.length > (full ? 3 : 2) ? '…' : '');
  return `<button class="missbar" data-act="missopen">${I(IC.alert, 18)}<span><b>Вы пропустили: ${plural(l.length, ['дело', 'дела', 'дел'])}</b><small>${names}</small></span><em>Разобрать</em></button>`;
}
let missMove = null;   // у какого дела открыт выбор новой даты
// Среди пропущенного есть шаг цели — подначка сверху (js/goals.js)
const missedTaunt = l => { const e = l.find(x => x.goal && goalById(x.goal)), tx = e ? goalTaunt(goalById(e.goal), e.title) : '';
  return tx ? `<div class="gl-taunt" style="margin-bottom:10px">${I(IC.alert, 15)}<span>${esc(tx)}</span></div>` : ''; };
function openMissed(keep) {
  const l = missedList();
  if (!l.length) { closeSheet(); render(); return toast('Пропущенных дел нет 👍'); }
  sheet(`<div class="sh-head"><h3>Вы пропустили</h3><button class="ic" data-act="close" aria-label="Закрыть">${I(IC.x, 18)}</button></div>
  <p class="set-note" style="margin:0 0 10px">Разовые дела за последние 30 дней, которые не отмечены выполненными. Перенесите их или отметьте.</p>
  ${missedTaunt(l)}
  <div class="mslist">${l.map(e => `<div class="msrow" style="--c:${cat(e.cat).color}">
    <div class="ms-top"><i></i><div class="ms-t"><b>${esc(e.title)}</b><small>${esc(relDay(e.date))}${e.time ? ', ' + esc(e.time) : ''} · ${esc(cat(e.cat).name)}${e.goal && goalById(e.goal) ? ' · ' + esc(goalById(e.goal).emoji + ' ' + goalById(e.goal).title) : ''}</small></div></div>
    <div class="ms-btns">${missMove === e.id
      ? `<button class="btn" data-act="missto" data-id="${e.id}" data-d="${todayK()}">Сегодня</button><button class="btn" data-act="missto" data-id="${e.id}" data-d="${addDays(todayK(), 1)}">Завтра</button><input class="fin ms-date" type="date" data-id="${e.id}" min="${todayK()}" required aria-label="Другая дата">`
      : `<button class="btn" data-act="missmove" data-id="${e.id}">${I(IC.cal, 15)} Перенести</button><button class="btn" data-act="missdone" data-id="${e.id}">${I(IC.check, 15)} Выполнено</button>`}</div></div>`).join('')}</div>
  ${l.length > 1 ? `<button class="btn" style="width:100%;margin-top:12px" data-act="missalldone">Отметить все выполненными</button>` : ''}`, keep);
}
function missedMoveTo(id, d) {
  const e = S.events.find(x => x.id === id); if (!e || !d) return;
  snap(); e.date = d; missMove = null; save(); render(); openMissed(true);
  toast(`«${e.title}» перенесено на ${relDay(d)}`, true);
}
ACT.missopen = () => { missMove = null; openMissed(); };
ACT.missmove = el => { missMove = el.dataset.id; openMissed(true); };
ACT.missto = el => missedMoveTo(el.dataset.id, el.dataset.d);
ACT.missdone = el => { const e = S.events.find(x => x.id === el.dataset.id); if (!e) return; snap(); e.done = true; save(); render(); openMissed(true); toast('Отмечено выполненным', true); };
ACT.missalldone = () => { const l = missedList(); snap(); l.forEach(e => e.done = true); save(); closeSheet(); render(); toast(`Отмечено выполненными: ${l.length}`, true); };
document.addEventListener('change', e => { if (e.target.classList.contains('ms-date')) missedMoveTo(e.target.dataset.id, e.target.value); });

// ---- Пример для пробы: заполнить раздел, чтобы увидеть, как он выглядит; потом убрать одной кнопкой ----
const demoBar = (key, on) => on
  ? `<div class="demobar">${I(IC.spark, 16)}<span>Это <b>пример</b> — не ваши записи</span><button class="btn" data-act="demooff" data-s="${key}">Убрать</button></div>`   // одной строкой (было ~90 px на каждой странице)
  : '';
const emptyCard = (key, title, text) => `<div class="card empty-card"><b>${title}</b><p>${text}</p><div class="row"><button class="btn pri" data-act="add">${I(IC.plus, 16)} ${SEC[key].newLabel}</button><button class="btn" data-act="demoon" data-s="${key}">${I(IC.spark, 16)} Показать на примере</button></div></div>`;
ACT.demoon = el => { const s = SEC[el.dataset.s]; if (!s || !s.demo) return; s.demo(true); guestDo(save); render(); toast('Добавлен пример — посмотрите, как всё выглядит'); };
ACT.demooff = el => { const s = SEC[el.dataset.s]; if (!s || !s.demo) return; s.demo(false); guestDo(save); render(); toast('Пример убран'); };

// Горизонтальная прокрутка таблиц сохраняется между перерисовками; при первом показе — к сегодняшнему дню
const hsKeep = {};
function hsSave() { $$('[data-hs]').forEach(e => { hsKeep[e.dataset.hs] = e.scrollLeft; }); }
function hsRestore() {
  $$('[data-hs]').forEach(e => {
    const k = e.dataset.hs;
    if (k in hsKeep) { e.scrollLeft = hsKeep[k]; return; }
    const t = e.querySelector('.is-today');
    if (t) { const pad = (e.querySelector('.sticky-col') || {}).offsetWidth || 0; e.scrollLeft = Math.max(0, t.offsetLeft - pad - (e.clientWidth - pad) / 2); }
  });
}

// Деньги: «12 345 ₽»
const NF = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const NF0 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const rub = v => NF.format(Math.round((v || 0) * 100) / 100) + ' ₽';
const rub0 = v => NF0.format(Math.round(v || 0)) + ' ₽';
const pctTxt = p => p == null ? '—' : Math.round(p * 100) + '%';
