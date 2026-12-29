/* «Жасанды интеллект негіздері» оқыту платформасы – негізгі қосымша. Әзірлеуші: Худабай Бейбітжан */
(function () {
  const C = window.CONFIG, COURSE = window.COURSE, META = window.SECTION_META, TM = window.TOPIC_META;
  const SECTIONS = COURSE.sections;
  const FINAL = { id: 'final', title: 'Курстың қорытынды тесті', topics: [] };
  const ALL = SECTIONS.concat(FINAL); // бөлімдер + қорытынды тест
  const TOPICS = {};
  SECTIONS.forEach((s, si) => s.topics.forEach((t, ti) => { TOPICS[t.id] = { t, s, si, ti }; }));
  const TOTAL = Object.keys(TOPICS).length;
  const tv = t => ({ youtube: TM[t.id].youtube, src: 'videos/t' + t.id.replace(/\./g, '') + '.mp4', poster: 'img/p' + t.id.replace(/\./g, '') + '.jpg' });
  const app = document.getElementById('app');

  /* ================= Көмекші функциялар ================= */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const p2 = n => String(n).padStart(2, '0');
  const fmtDate = d => { if (!d) return '—'; const x = new Date(d); return isNaN(x) ? '—' : `${p2(x.getDate())}.${p2(x.getMonth() + 1)}.${x.getFullYear()} ${p2(x.getHours())}:${p2(x.getMinutes())}`; };
  const L = s => { const id = s && s.id ? s.id : s; return id === 'final' ? 'Қорытынды тест' : 'ОН ' + id; };
  function toast(msg, ms) {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), ms || 2600);
  }
  function modal(html) {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><button class="icon-btn x" aria-label="Жабу">✕</button>' + html + '</div>';
    document.body.appendChild(bg);
    const key = e => { if (e.key === 'Escape') close(); };
    const close = () => { bg.remove(); document.removeEventListener('keydown', key); };
    document.addEventListener('keydown', key);
    bg.addEventListener('click', e => { if (e.target === bg) close(); });
    $('.x', bg).onclick = close;
    return { el: $('.modal', bg), close };
  }
  const grade = p => p >= 90 ? 5 : p >= 73 ? 4 : p >= 50 ? 3 : 2;

  /* ================= Сессия және прогресс ================= */
  const S = { user: null, progress: null, teacher: null };
  function emptyProgress() { return { viewed: {}, video: {}, vb: {}, trainers: {}, tests: {}, slides: {}, mini: {}, unlocked: {}, proctor: {} }; }
  function normProgress(p) { const e = emptyProgress(); p = p || {}; Object.keys(e).forEach(k => { if (!p[k] || typeof p[k] !== 'object') p[k] = {}; }); return p; }
  function loadSession() {
    try { const u = JSON.parse(localStorage.getItem('zhi_user')); if (u && u.login) S.user = u; } catch (e) {}
    try { S.progress = normProgress(JSON.parse(localStorage.getItem('zhi_progress_' + (S.user ? S.user.login : '')))); } catch (e) { S.progress = emptyProgress(); }
    try { const t = JSON.parse(sessionStorage.getItem('zhi_teacher')); if (t) S.teacher = t; } catch (e) {}
  }
  function storeLocal() {
    if (!S.user) return;
    localStorage.setItem('zhi_user', JSON.stringify(S.user));
    localStorage.setItem('zhi_progress_' + S.user.login, JSON.stringify(S.progress));
  }
  function mergeProgress(a, b) { // екі прогресті біріктіру (ең жақсы нәтиже сақталады)
    a = normProgress(JSON.parse(JSON.stringify(a || {}))); b = normProgress(b);
    ['viewed', 'trainers', 'slides', 'proctor'].forEach(k => Object.keys(b[k]).forEach(id => { if (!a[k][id]) a[k][id] = b[k][id]; }));
    ['video', 'mini'].forEach(k => Object.keys(b[k]).forEach(id => { a[k][id] = Math.max(a[k][id] || 0, b[k][id] || 0); }));
    Object.keys(b.vb).forEach(id => { // бейненің көрілген 5 секундтық бөліктері
      const x = String(a.vb[id] || ''), y = String(b.vb[id] || ''), n = Math.max(x.length, y.length);
      let r = ''; for (let i = 0; i < n; i++) r += (x[i] === '1' || y[i] === '1') ? '1' : '0';
      a.vb[id] = r;
    });
    Object.keys(b.tests).forEach(id => {
      const x = a.tests[id], y = b.tests[id];
      if (!x) { a.tests[id] = y; return; }
      a.tests[id] = { best: Math.max(x.best || 0, y.best || 0), attempts: Math.max(x.attempts || 0, y.attempts || 0),
        passed: !!(x.passed || y.passed), last: (x.last || '') > (y.last || '') ? x.last : y.last };
    });
    return a;
  }
  // Оқытушы ашқан бөлімдер серверден келеді
  function applyUnlocked(u) {
    if (!u) return;
    const fresh = Object.keys(u).filter(id => !P().unlocked[id]), changed = fresh.length || Object.keys(P().unlocked).some(id => !u[id]);
    P().unlocked = u; storeLocal();
    if (fresh.length) toast('Оқытушы сізге ашты: ' + fresh.map(L).join(', '), 4500);
    if (changed && !PR && /^#?\/?(course|section|)(\/|$)/.test(location.hash.replace(/^#\//, '')) || changed && !PR && $('.locked-card')) router();
  }
  let saveTimer = null, saving = false;
  function saveProgress(immediate) {
    storeLocal();
    if (!S.user) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      if (saving) return saveProgress();
      saving = true;
      const who = S.user;
      try { const r = await API.save(who.login, who.passHash, S.progress); if (!r.ok) console.warn(r.error); else if (S.user === who) applyUnlocked(r.unlocked); }
      catch (e) { console.warn('Сақтау қатесі', e); }
      saving = false;
    }, immediate ? 50 : 2500);
  }
  function setUser(profile, passHash) {
    S.user = { login: profile.login, passHash, surname: profile.surname, name: profile.name, group: profile.group };
    let localP = null;
    try { localP = JSON.parse(localStorage.getItem('zhi_progress_' + profile.login)); } catch (e) {}
    S.progress = mergeProgress(profile.progress || {}, localP || {});
    S.progress.unlocked = (profile.progress || {}).unlocked || {};
    storeLocal();
  }
  function logout() {
    clearTimeout(saveTimer);
    localStorage.removeItem('zhi_user'); S.user = null; S.progress = emptyProgress();
    location.hash = '#/'; renderTop();
  }

  /* ================= Қолжетімділік ================= */
  const P = () => S.progress;
  const isTeacher = () => !!S.teacher;
  // тест арқылы ашылу (оқытушы ашқанын есептемегенде)
  function naturalUnlocked(i, p) {
    const ok = s => !!(p.tests[s.id] && p.tests[s.id].passed);
    if (i === 0) return true;
    return ALL[i] === FINAL ? SECTIONS.every(ok) : ok(SECTIONS[i - 1]);
  }
  const sectionUnlocked = i => isTeacher() || naturalUnlocked(i, P()) || !!P().unlocked[ALL[i].id];
  const sectionPassed = s => !!(P().tests[s.id] && P().tests[s.id].passed);
  const VIDEO_REQ = C.VIDEO_PERCENT || 90;
  const vidOk = (t, p) => (p.video[t.id] || 0) >= VIDEO_REQ;
  /* Бөлім тестіне рұқсат: барлық бейне, теория, тренажер */
  function reqStatus(s, p) {
    p = p || P();
    const f = k => s.topics.filter(t => p[k][t.id]).length, n = s.topics.length;
    const r = { total: n, theory: f('viewed'), slides: f('slides'), trainers: f('trainers'), mini: f('mini'), videos: s.topics.filter(t => vidOk(t, p)).length };
    r.theoryOk = r.theory === n; r.videoOk = r.videos === n; r.trainerOk = r.trainers === n;
    r.ok = r.theoryOk && r.videoOk && r.trainerOk;
    return r;
  }
  function sectionPercent(s, p) {
    p = p || P(); const r = reqStatus(s, p), pass = !!(p.tests[s.id] && p.tests[s.id].passed);
    return Math.round((r.theory + r.slides + r.videos + r.trainers + (pass ? 2 : 0)) / (r.total * 4 + 2) * 100);
  }
  const coursePercent = p => Math.round(SECTIONS.reduce((a, s) => a + sectionPercent(s, p), 0) / SECTIONS.length);
  /* Деңгей: тапсырылған бөлім тесттері бойынша */
  function levelOf(p) {
    const n = SECTIONS.filter(s => p.tests[s.id] && p.tests[s.id].passed).length;
    if (n === 3 && p.tests.final && p.tests.final.passed) return 'Курсты толық меңгерді';
    return n ? ['', 'Базалық деңгей', 'Орта деңгей', 'Жоғары деңгей'][n] : (coursePercent(p) > 0 ? 'Бастапқы деңгей' : 'Бастамаған');
  }
  const passedCount = () => SECTIONS.filter(sectionPassed).length;
  const doneSteps = t => [vidOk(t, P()), !!P().viewed[t.id], !!P().slides[t.id], !!P().trainers[t.id]];

  /* ================= Жоғарғы панель ================= */
  function renderTop() {
    const box = $('#topActions');
    const demo = !API.remote ? '<span class="mode-badge" title="Сервер қосылмаған: деректер тек осы браузерде сақталады">Демо режим</span>' : '';
    if (S.user) {
      const ini = ((S.user.surname || '')[0] || '') + ((S.user.name || '')[0] || '');
      box.innerHTML = demo + `<button class="user-chip" id="uchip"><span class="avatar">${esc(ini.toUpperCase())}</span><span class="nm">${esc(S.user.name)} · ${esc(S.user.group)}</span></button>`;
      $('#uchip').onclick = () => {
        const m = modal(`<h2 style="margin-top:0">${esc(S.user.surname)} ${esc(S.user.name)}</h2>
          <p class="muted">Тобы: <b>${esc(S.user.group)}</b> · Логин: <b>${esc(S.user.login)}</b></p>
          <p>Деңгейіңіз: <b>${levelOf(P())}</b> · курстың ${coursePercent(P())}% орындалды</p>
          <div class="row-btn"><a class="btn primary" href="#/profile">Менің нәтижем</a><button class="btn danger" id="lo">Шығу</button></div>`);
        $('#lo', m.el).onclick = () => { m.close(); logout(); };
        $('a', m.el).onclick = () => m.close();
      };
    } else box.innerHTML = demo + '<a class="btn ghost" href="#/register">Тіркелу</a><a class="btn primary" href="#/login">Кіру</a>';
  }
  const themeIcon = () => { $('#themeBtn').textContent = document.documentElement.classList.contains('dark') ? '☀' : '☾'; };
  $('#themeBtn').onclick = () => { localStorage.setItem('zhi_theme', document.documentElement.classList.toggle('dark') ? 'dark' : 'light'); themeIcon(); };
  themeIcon();
  $('#burger').onclick = () => $('#nav').classList.toggle('open');
  $('#collegeName').textContent = C.COLLEGE;

  /* ================= Мазмұн блоктары ================= */
  function renderBlocks(blocks) {
    let h = '', ul = false;
    const closeUl = () => { if (ul) { h += '</ul>'; ul = false; } };
    blocks.forEach(b => {
      if (b.t === 'li') { if (!ul) { h += '<ul>'; ul = true; } h += '<li>' + esc(b.x) + '</li>'; return; }
      closeUl();
      if (b.t === 'h') h += '<h3>' + esc(b.x) + '</h3>';
      else if (b.t === 'p') h += '<p>' + esc(b.x) + '</p>';
      else if (b.t === 'code') h += '<pre class="code">' + esc(b.x) + '</pre>';
      else if (b.t === 'img') h += `<figure class="fig"><img src="${esc(b.src)}" alt="${esc(b.cap)}" loading="lazy"><figcaption>${esc(b.cap)}</figcaption></figure>`;
      else if (b.t === 'levels') h += '<div class="levels">' + b.items.map((l, i) => `<div class="level l${i}"><div class="lh"><b>${esc(l.n)}</b><span>${esc(l.k)}</span></div>${l.x.map(x => '<p>' + esc(x) + '</p>').join('')}</div>`).join('') + '</div>';
      else if (b.t === 'ex' || b.t === 'warn') h += `<div class="box ${b.t}"><div class="t">${esc(b.title)}</div>${b.lines.map(x => '<div>' + esc(x) + '</div>').join('')}</div>`;
      else if (b.t === 'table') h += tbl(b.rows);
    });
    closeUl();
    return h;
  }
  const tbl = ([head, ...rows]) => '<div class="tbl-wrap"><table class="data"><thead><tr>' + head.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c).replace(/\n/g, '<br>') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  const ytId = u => { const m = String(u).match(/(?:watch\?v=|youtu\.be\/|embed\/)([\w-]{11})/); return m ? m[1] : null; };

  function reqChecklist(sec) {
    const r = reqStatus(sec), miss = f => sec.topics.filter(f);
    const row = (ok, text, list, tab) => `<a class="req-row ${ok ? 'ok' : ''}" href="#/topic/${(list[0] || sec.topics[0]).id}?tab=${tab}"><span class="ri">${ok ? '✅' : '⬜'}</span><span>${text}${list.length ? `<span class="muted sm">Қалғаны: ${list.map(t => t.id).join(', ')}</span>` : ''}</span></a>`;
    return `<div class="card req-card"><h3 style="margin-top:0">Тестке рұқсат алу шарттары</h3>
      ${row(r.videoOk, `Бейнесабақтарды көру: <b>${r.videos} / ${r.total}</b> (әрқайсысының кемінде ${VIDEO_REQ}%)`, miss(t => !vidOk(t, P())), 'video')}
      ${row(r.theoryOk, `Теорияны оқу: <b>${r.theory} / ${r.total}</b>`, miss(t => !P().viewed[t.id]), 'theory')}
      ${row(r.trainerOk, `Тренажерлерді орындау: <b>${r.trainers} / ${r.total}</b>`, miss(t => !P().trainers[t.id]), 'trainer')}
      <div class="muted sm">Презентация (${r.slides} / ${r.total}) мен мини-тест (${r.mini} / ${r.total}) міндетті емес, бірақ оқытушы көреді.</div></div>`;
  }

  /* ================= Бүйір панелі ================= */
  const steps = t => { const d = doneSteps(t); return `<span class="steps" title="Бейне, теория, презентация, тренажер">${d.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>`; };
  function sidebar(sec, activeId) {
    const tr = P().tests[sec.id], open = isTeacher() || reqStatus(sec).ok;
    return `<aside class="side"><div class="side-head"><div class="muted sm">${L(sec)} · ${sectionPercent(sec)}% орындалды</div><h3><a href="#/section/${sec.id}">${esc(sec.title)}</a></h3></div>
      <div class="side-list">${sec.topics.map(t => `<a class="side-item ${t.id === activeId ? 'active' : ''}" href="#/topic/${t.id}"><span class="num">${t.id}</span><span>${esc(t.title)}${steps(t)}</span></a>`).join('')}
        <a class="side-item ${activeId === 'test' ? 'active' : ''}" href="#/test/${sec.id}"><span class="num">📝</span><span>Бөлім тесті<span class="sub ${tr && tr.passed ? 'ok' : 'acc'}">${tr ? (tr.passed ? 'Өтті, ' : 'Үздік нәтиже: ') + tr.best + '%' : open ? 'Тапсыруға болады' : '🔒 Шарттар орындалмаған'}</span></span></a></div>
      <div class="side-sections"><div class="lbl">Курс</div>${ALL.map((s, i) => `<a class="sec-btn ${s === sec ? 'cur' : ''}" href="${s === FINAL ? '#/test/final' : '#/section/' + s.id}"><span>${s === FINAL ? '' : i + 1 + '. '}${esc(s.title)}</span><span class="n">${sectionPassed(s) ? '✅' : sectionUnlocked(i) ? '' : '🔒'}</span></a>`).join('')}</div></aside>`;
  }
  const redrawSide = (sec, id) => { const x = $('.side'); if (x) x.outerHTML = sidebar(sec, id); };

  function needLogin() {
    if (S.user || isTeacher()) return false;
    app.innerHTML = `<div class="wrap"><div class="card auth-box" style="text-align:center"><h2 style="margin-top:0">Сабақты көру үшін жүйеге кіріңіз</h2>
      <p class="muted">Тіркелсеңіз, нәтижеңіз сақталады және оқытушы деңгейіңізді көреді.</p>
      <div class="row-btn" style="justify-content:center"><a class="btn primary" href="#/register">Тіркелу</a><a class="btn" href="#/login">Кіру</a></div></div></div>`;
    return true;
  }
  function lockedScreen(i) {
    const s = ALL[i], prev = s === FINAL ? SECTIONS.find(x => !sectionPassed(x)) || SECTIONS[2] : SECTIONS[i - 1];
    app.innerHTML = `<div class="wrap"><div class="crumbs"><a href="#/course">Курс</a> / ${esc(s.title)}</div>
      <div class="card locked-card"><div class="lk">🔒</div><h1>${esc(s.title)}</h1>
      <p>${s === FINAL ? 'Қорытынды тест үш бөлімнің тесті де тапсырылғаннан кейін ашылады.' : `Бұл бөлім алдыңғы бөлімнің тестінен кемінде <b>${C.PASS_PERCENT}%</b> жинағаннан кейін ашылады.`} Оқытушы да ашып бере алады.</p>
      <div class="row-btn" style="justify-content:center"><a class="btn primary" href="#/section/${prev.id}">«${esc(prev.title)}» бөліміне өту</a><button class="btn" id="chk">Ашылғанын тексеру</button></div></div></div>`;
    $('#chk').onclick = async e => { if (!S.user) return; e.target.disabled = true; try { const r = await API.loginHash(S.user.login, S.user.passHash); if (r.ok) { applyUnlocked((r.profile.progress || {}).unlocked || {}); if (!sectionUnlocked(i)) toast('Бөлім әлі жабық'); } } catch (x) { toast('Байланыс жоқ'); } const b = $('#chk'); if (b) b.disabled = false; };
  }

  /* ================= БЕТТЕР ================= */
  const routes = {};
  const TOKENS = [['Астана – Қазақстанның', [['елордасы', 91], ['ең', 5], ['солтүстігі', 3], ['өзені', 1]]], ['Нейрондық желі мысалдардан', [['үйренеді', 84], ['тұрады', 9], ['қашады', 4], ['ұйықтайды', 3]]],
    ['ЖИ жауабын міндетті түрде', [['тексеру', 88], ['көшіру', 6], ['жасыру', 4], ['жырту', 2]]], ['Жақсы промптта рөл, міндет және', [['контекст', 76], ['формат', 19], ['сурет', 4], ['бауырсақ', 1]]]];
  routes.home = () => {
    const p = P();
    app.innerHTML = `<div class="wrap">
      <section class="hero"><div class="ht"><h1>Жасанды интеллект негіздері</h1>
        <p>Айым мен Зеректің анимациялық сабақтарын көріп, тренажерде жаттығып, өз ЖИ-агентіңізді қорғауға дейін жетіңіз. 3 бөлім, 10 тақырып, 48 сағат.</p>
        <div class="cta">${S.user ? '<a class="btn primary" href="#/course">Оқуды жалғастыру</a><a class="btn" href="#/profile">Менің нәтижем</a>' : '<a class="btn primary" href="#/register">Тіркеліп, оқуды бастау</a><a class="btn" href="#/login">Аккаунтым бар</a>'}</div></div>
        <div class="zerek">${$('#zerekSvg').innerHTML}<div class="guess"><div class="gl">Зерек келесі сөзді болжайды (үлгі сандар)</div><p class="gs"></p><div class="gb"></div><button class="btn small" id="gn">Басқа сөйлем</button></div></div></section>
      ${S.user ? `<div class="card hello"><div><div class="muted sm">${esc(S.user.name)}, деңгейіңіз</div><div class="lv">${levelOf(p)}</div></div><div class="progress"><i style="width:${coursePercent(p)}%"></i></div><b>${coursePercent(p)}%</b></div>` : ''}
      <h2>Курс бағдарламасы</h2>${courseList()}
      <h2>Оқу қалай жүреді</h2><ol class="path"><li><b>Бейнесабақ</b>Әр тақырыптың өз анимациясы бар</li><li><b>Теория мен слайдтар</b>УМК мәтіні, сызбалар, презентация</li><li><b>Тренажер</b>Нейрон баптау, RAG, агент симуляторы</li><li><b>Бөлім тесті</b>${C.TEST_QUESTIONS} сұрақ, ${C.PASS_PERCENT}% жинасаңыз, келесі бөлім ашылады</li></ol></div>`;
    let gi = 0; const g = () => { const [s, o] = TOKENS[gi++ % TOKENS.length]; $('.gs').textContent = s + ' …'; $('.gb').innerHTML = o.map(([w, v], i) => `<div class="${i ? '' : 'top'}"><span>${w}</span><i><em style="--w:${v}%"></em></i><b>${v}%</b></div>`).join(''); };
    g(); $('#gn').onclick = g;
  };
  function courseList() {
    return `<div class="course">${SECTIONS.map((s, i) => { const un = sectionUnlocked(i), pass = sectionPassed(s), pct = S.user ? sectionPercent(s) : 0;
      return `<section class="sec ${un ? '' : 'locked'}" style="--c:${META[s.id].color}"><a class="sec-h" href="#/section/${s.id}"><span class="ic">${META[s.id].icon}</span><span><span class="muted sm">Бөлім ${i + 1} · ${L(s)}</span><b>${esc(s.title)}</b></span>
        ${pass ? '<span class="badge ok">✓ Тест тапсырылды</span>' : un ? `<span class="badge go">Ашық · ${pct}%</span>` : '<span class="badge lock">🔒 Жабық</span>'}</a>
        <div class="tcards">${s.topics.map(t => `<a class="tcard" href="${un ? '#/topic/' + t.id : '#/section/' + s.id}"><img src="${tv(t).poster}" alt="" loading="lazy" width="480" height="270"><span class="tn">${t.id}</span><span class="tt">${esc(t.title)}</span>${steps(t)}</a>`).join('')}</div></section>`; }).join('')}
      <a class="sec sec-h fin ${sectionUnlocked(3) ? '' : 'locked'}" style="--c:${META.final.color}" href="#/test/final"><span class="ic">🏁</span><span><span class="muted sm">${C.FINAL_QUESTIONS} сұрақ · ${C.FINAL_MINUTES} минут</span><b>Курстың қорытынды тесті</b></span>${sectionPassed(FINAL) ? '<span class="badge ok">✓ Тапсырылды</span>' : sectionUnlocked(3) ? '<span class="badge go">Ашық</span>' : '<span class="badge lock">🔒 Жабық</span>'}</a></div>`;
  }
  routes.course = () => { app.innerHTML = `<div class="wrap"><h1>Курс бағдарламасы</h1><p class="muted">Бөлім тестінен ${C.PASS_PERCENT}% жинасаңыз, келесі бөлім ашылады. Тақырып астындағы төрт белгі: бейне, теория, презентация, тренажер.</p>${courseList()}</div>`; };

  /* ---------- Тіркелу / Кіру ---------- */
  routes.register = () => {
    app.innerHTML = `<div class="wrap"><div class="card auth-box"><h2 style="margin-top:0">Студентті тіркеу</h2>
      <p class="muted">Аты-жөніңізді толық жазыңыз: оқытушы нәтижеңізді осы атпен көреді.</p>
      <form id="rf"><div class="field"><label for="r1">Тегі</label><input id="r1" name="surname" required maxlength="40" autocomplete="family-name"></div>
        <div class="field"><label for="r2">Аты</label><input id="r2" name="name" required maxlength="40" autocomplete="given-name"></div>
        <div class="field"><label for="r3">Тобы</label><input id="r3" name="group" required maxlength="30" placeholder="Мысалы: БҚ-9-24-2" autocomplete="off"><span class="hint" id="gh">Тобыңызды өзіңіз жазыңыз</span></div>
        <div class="field"><label for="r4">Логин</label><input id="r4" name="login" required maxlength="40" placeholder="Мысалы: aibek_s" autocomplete="username" autocapitalize="none"><span class="hint">Латын әріптері, сандар, _ . - (3–40 таңба)</span></div>
        <div class="field"><label for="r5">Құпиясөз</label><input id="r5" name="password" type="password" required minlength="6" autocomplete="new-password"><span class="hint">Кемінде 6 таңба. Басқа сайттағы құпиясөзіңізді қолданбаңыз</span></div>
        <div class="field"><label for="r6">Құпиясөзді қайталаңыз</label><input id="r6" name="password2" type="password" required minlength="6" autocomplete="new-password"></div>
        <div class="err" id="rerr" role="alert"></div><button class="btn primary" style="width:100%" type="submit">Тіркелу</button></form>
      <div class="switch-auth">Аккаунтыңыз бар ма? <a href="#/login">Кіру</a></div></div></div>`;
    $('#r3').oninput = e => { const g = groupKey(e.target.value); $('#gh').textContent = g ? 'Тізімде былай көрінеді: ' + g : 'Тобыңызды өзіңіз жазыңыз'; };
    $('#rf').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target).entries());
      Object.keys(f).forEach(k => { if (k.indexOf('password') < 0) f[k] = f[k].trim(); });
      const err = $('#rerr'), btn = $('button[type=submit]', e.target);
      if (!f.surname || !f.name || !groupKey(f.group)) { err.textContent = 'Тегіңізді, атыңызды және тобыңызды жазыңыз'; return; }
      if (f.password !== f.password2) { err.textContent = 'Құпиясөздер сәйкес емес'; return; }
      if (!/^[A-Za-z0-9_.\-]{3,40}$/.test(f.login)) { err.textContent = 'Логин латын әріптері мен сандардан тұруы керек (3–40 таңба)'; return; }
      f.login = f.login.toLowerCase(); err.textContent = ''; btn.disabled = true; btn.textContent = 'Тіркелуде…';
      try {
        const r = await API.register(f);
        if (!r.ok) { err.textContent = r.error; btn.disabled = false; btn.textContent = 'Тіркелу'; return; }
        setUser(r.profile, r.passHash); saveProgress(true); renderTop(); toast('Тіркелдіңіз. Алғашқы сабақтан бастаңыз.');
        location.hash = '#/topic/' + SECTIONS[0].topics[0].id;
      } catch (ex) { err.textContent = 'Байланыс қатесі. Интернетті тексеріп, қайталаңыз.'; btn.disabled = false; btn.textContent = 'Тіркелу'; }
    };
  };
  routes.login = () => {
    app.innerHTML = `<div class="wrap"><div class="card auth-box"><h2 style="margin-top:0">Студенттің кіруі</h2>
      <form id="lf"><div class="field"><label for="l1">Логин</label><input id="l1" name="login" required autocomplete="username" autocapitalize="none"></div>
        <div class="field"><label for="l2">Құпиясөз</label><input id="l2" name="password" type="password" required autocomplete="current-password"></div>
        <div class="err" id="lerr" role="alert"></div><button class="btn primary" style="width:100%" type="submit">Кіру</button></form>
      <div class="switch-auth">Тіркелмегенсіз бе? <a href="#/register">Тіркелу</a><br>Құпиясөзді ұмытсаңыз, оқытушыға хабарласыңыз.<br><a href="#/teacher">Оқытушы ретінде кіру</a></div></div></div>`;
    $('#lf').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target).entries()), btn = $('button[type=submit]', e.target), back = t => { $('#lerr').textContent = t; btn.disabled = false; btn.textContent = 'Кіру'; };
      btn.disabled = true; btn.textContent = 'Тексерілуде…';
      try {
        const r = await API.login(f.login.trim().toLowerCase(), f.password);
        if (!r.ok) return back(r.error);
        setUser(r.profile, r.passHash); proctorRecover(); saveProgress(true); renderTop(); toast('Қош келдіңіз, ' + r.profile.name + '!');
        location.hash = '#/course';
      } catch (ex) { back('Байланыс қатесі. Интернетті тексеріп, қайталаңыз.'); }
    };
  };

  /* ---------- Бөлім беті ---------- */
  routes.section = id => {
    const sec = SECTIONS.find(s => s.id === id); if (!sec) return routes.home();
    if (needLogin()) return;
    const si = SECTIONS.indexOf(sec);
    if (!sectionUnlocked(si)) return lockedScreen(si);
    const r = reqStatus(sec), tr = P().tests[sec.id];
    app.innerHTML = `<div class="wrap"><div class="layout"><div><div class="crumbs"><a href="#/course">Курс</a> / Бөлім ${si + 1}</div>
      <h1>${esc(sec.title)}</h1><div class="progress" style="margin:14px 0 22px"><i style="width:${sectionPercent(sec)}%"></i></div>
      <div class="trows">${sec.topics.map(t => { const d = doneSteps(t); return `<a class="trow" href="#/topic/${t.id}"><img src="${tv(t).poster}" alt="" width="480" height="270"><span><span class="tn">${t.id}</span><b>${esc(t.title)}</b>
        <span class="tags">${['🎬 Бейне', '📖 Теория', '🖥 Слайдтар', '🎮 Тренажер'].map((x, i) => `<span class="${d[i] ? 'on' : ''}">${x}${d[i] ? ' ✓' : ''}</span>`).join('')}</span></span></a>`; }).join('')}</div>
      ${reqChecklist(sec)}
      <div class="row-btn"><a class="btn primary" href="#/test/${sec.id}">${r.ok || isTeacher() ? '📝 Бөлім тестін тапсыру' : '🔒 Бөлім тесті'}${tr ? ` (${tr.best}%)` : ''}</a><a class="btn" href="${esc(META[sec.id].pptx)}" download>⬇ Бөлім презентациясы (PPTX)</a></div>
      </div>${sidebar(sec, '')}</div></div>`;
  };

  /* ---------- Тақырып беті ---------- */
  function bindVideo(v, t, sec) {
    // Тек шынымен ойнатылған 5 секундтық бөліктер есептеледі, алға айналдыру есептелмейді
    const B = 5; let last = 0, prevT = null;
    const mark = (from, to) => {
      const n = Math.ceil(v.duration / B), bits = String(P().vb[t.id] || '').padEnd(n, '0').slice(0, n).split('');
      for (let i = Math.floor(from / B); i <= Math.min(n - 1, Math.floor(to / B)); i++) bits[i] = '1';
      P().vb[t.id] = bits.join('');
      const pct = Math.round(bits.filter(x => x === '1').length / n * 100);
      if (pct > (P().video[t.id] || 0)) {
        const was = vidOk(t, P()); P().video[t.id] = pct; const o = $('#vpct'); if (o) o.textContent = pct + '%';
        if (!was && pct >= VIDEO_REQ) { toast('Бейнесабақ көрілді ✓'); saveProgress(true); refresh(t, sec); }
        else if (Date.now() - last > 15000) { last = Date.now(); saveProgress(); } else storeLocal();
      }
    };
    v.addEventListener('timeupdate', () => { if (!v.duration || v.seeking) return; const c = v.currentTime; if (prevT !== null && c > prevT && c - prevT < 1.5) mark(prevT, c); prevT = c; });
    v.addEventListener('seeking', () => { prevT = null; }); v.addEventListener('seeked', () => { prevT = v.currentTime; });
    v.addEventListener('pause', () => { if (S.user && document.body.contains(v)) saveProgress(); });
    v.addEventListener('ended', () => { if (!vidOk(t, P())) toast(`Бейненің ${P().video[t.id] || 0}% көрілді. Өткізіп жіберген бөліктерді көріңіз.`, 4000); });
    v.addEventListener('error', () => { $('#verr').textContent = 'Бейне жүктелмеді. Интернетті тексеріп, бетті жаңартыңыз.'; });
  }
  const TABS = [['video', '🎬 Бейне'], ['theory', '📖 Теория'], ['slides', '🖥 Презентация'], ['trainer', '🎮 Тренажер'], ['mini', '✅ Мини-тест'], ['prac', '🛠 Практикум'], ['more', '🔗 Қосымша']];
  function refresh(t, sec) {
    redrawSide(sec, t.id); const d = doneSteps(t).concat(t.id in P().mini);
    $$('.tab').forEach((b, i) => b.classList.toggle('done', !!d[i]));
  }
  routes.topic = (id, q) => {
    const T = TOPICS[id]; if (!T) return routes.home();
    if (needLogin()) return;
    const { t, s: sec, si, ti } = T;
    if (!sectionUnlocked(si)) return lockedScreen(si);
    const textLen = t.blocks.reduce((n, b) => n + (b.x || '').length + (b.lines || []).join('').length + (b.rows || []).flat().join('').length, 0);
    const needSec = Math.max(30, Math.min(120, Math.round(textLen / 40))); let readSec = 0;
    const d0 = doneSteps(t).indexOf(false), start = q && TABS.some(x => x[0] === q.tab) ? q.tab : TABS[d0 < 0 ? 4 : d0][0];
    const prev = ti > 0 ? '#/topic/' + sec.topics[ti - 1].id : '#/section/' + sec.id, next = ti < sec.topics.length - 1 ? '#/topic/' + sec.topics[ti + 1].id : '#/test/' + sec.id;
    app.innerHTML = `<div class="wrap"><div class="layout"><div><div class="crumbs"><a href="#/course">Курс</a> / <a href="#/section/${sec.id}">${esc(sec.title)}</a></div>
      <h1><span class="tn">${t.id}</span> ${esc(t.title)}</h1><p class="muted">${esc(t.type)} · барлығы ${t.hours[0]} сағат (теория ${t.hours[1]}, тәжірибе ${t.hours[2]})</p>
      <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button class="tab" role="tab" data-tab="${k}">${n}</button>`).join('')}</div><div id="tabBody"></div>
      <div class="pg"><a class="btn" href="${prev}">← Алдыңғы</a><a class="btn primary" href="${next}">${ti < sec.topics.length - 1 ? 'Келесі тақырып →' : 'Бөлім тестіне →'}</a></div></div>${sidebar(sec, t.id)}</div></div>`;
    const body = $('#tabBody'), nextTab = (k, n) => `<div class="row-btn nx"><button class="btn primary" data-go="${k}">${n}</button></div>`;
    function show(k) {
      const cv = $('video', body); if (cv) cv.pause();
      $$('.tab').forEach(b => { b.classList.toggle('active', b.dataset.tab === k); b.setAttribute('aria-selected', b.dataset.tab === k); }); const ab = $('.tab.active'); if (ab) ab.parentNode.scrollLeft = ab.offsetLeft - ab.parentNode.offsetLeft - 40;
      history.replaceState(null, '', '#/topic/' + t.id + '?tab=' + k);
      if (k === 'video') {
        const m = tv(t), v = t.vid;
        body.innerHTML = `<div class="player">${m.youtube ? `<iframe src="https://www.youtube.com/embed/${esc(m.youtube)}?rel=0" allowfullscreen></iframe>` : `<video id="vid" controls playsinline preload="metadata" poster="${m.poster}" src="${m.src}"></video>`}</div>
          <p class="muted">Көрілді: <b id="vpct">${P().video[t.id] || 0}%</b> (кемінде ${VIDEO_REQ}% керек, алға айналдырған бөлік есептелмейді) <span class="err" id="verr"></span></p>
          <div class="vgrid"><div><h3>Бейнедегі кезеңдер</h3><div class="chaps">${v.chapters.map(c => `<button data-t="${c[0]}"><b>${c[0]}</b>${esc(c[1])}</button>`).join('')}</div></div>
          <div><h3>Көру кезіндегі сұрақтар</h3><ol class="selfq">${v.watch.map(x => '<li>' + esc(x) + '</li>').join('')}</ol></div></div>${nextTab('theory', 'Теорияға өту →')}`;
        const el = $('#vid'); if (el) { bindVideo(el, t, sec); $$('.chaps button').forEach(b => b.onclick = () => { const [a, c] = b.dataset.t.split(':'); el.currentTime = a * 60 + +c; el.play().catch(() => {}); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); }
      } else if (k === 'theory') {
        body.innerHTML = `<div class="lesson"><div class="meta-box"><b>Жоспар</b><ol class="plan-list">${t.plan.map(p => '<li>' + esc(p) + '</li>').join('')}</ol></div>${renderBlocks(t.blocks)}
          <h3>Өзін-өзі бақылау сұрақтары</h3><ol class="selfq">${t.self.map(x => '<li>' + esc(x) + '</li>').join('')}</ol></div><div class="read-end" id="readEnd"></div>${nextTab('slides', 'Презентацияға өту →')}`;
        const box = $('#readEnd'); let reached = false;
        const upd = () => { const ok = !!P().viewed[t.id]; box.className = 'read-end ' + (ok ? 'ok' : ''); box.innerHTML = ok ? '✅ <b>Теория оқылды.</b>' : `📖 Соңына дейін мұқият оқыңыз. ${readSec < needSec ? `«Оқылды» белгісіне дейін <b>${needSec - readSec} сек</b> қалды.` : 'Беттің соңына жетіңіз.'}`; };
        upd();
        if (!P().viewed[t.id]) {
          new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) reached = true; }).observe(box);
          const timer = setInterval(() => {
            if (!document.body.contains(box) || P().viewed[t.id]) return clearInterval(timer);
            if (document.visibilityState === 'visible') readSec++;
            if (readSec >= needSec && reached) { P().viewed[t.id] = new Date().toISOString(); saveProgress(true); toast('Теория оқылды ✓'); refresh(t, sec); }
            upd();
          }, 1000);
        }
      } else if (k === 'slides') {
        body.innerHTML = `<div id="slidesHost"></div><p class="muted">Пернелер: ← → ауыстыру, F – толық экран. Соңғы слайдқа жетсеңіз, презентация «қаралды» болады. <a href="${esc(META[sec.id].pptx)}" download>Бөлімнің PPTX файлын жүктеу</a></p>${nextTab('trainer', 'Тренажерге өту →')}`;
        Slides.mount($('#slidesHost'), t, si, () => { if (!P().slides[t.id]) { P().slides[t.id] = new Date().toISOString(); saveProgress(); refresh(t, sec); } });
      } else if (k === 'trainer') {
        body.innerHTML = `<p class="muted">${esc(TM[t.id].trainer)}. ${P().trainers[t.id] ? '<span class="badge ok">✓ Орындалды</span> Қайта жаттыға аласыз.' : 'Барлық бөлікті осы беттен шықпай орындаңыз.'}</p><div id="trHost" class="trainer"></div>${nextTab('mini', 'Мини-тестке өту →')}`;
        Trainers.mount(t.id, $('#trHost'), () => { if (!P().trainers[t.id]) { P().trainers[t.id] = new Date().toISOString(); saveProgress(true); toast('Тренажер орындалды ✓'); refresh(t, sec); } });
      } else if (k === 'mini') miniTest(body, t, sec);
      else if (k === 'prac') {
        body.innerHTML = `<div class="lesson"><h2 style="margin-top:0">${esc(t.prac.name)}</h2>${renderBlocks(t.prac.blocks)}<div class="box warn"><div class="t">Тапсыру</div><div>Есепті «Тегі_тақырып нөмірі» атауымен бір файлға (Word не PDF) жинап, оқытушыға тапсырыңыз. Ішінде промпттар, скриншоттар, қорытынды және ЖИ пайдалану туралы мәлімдеме болсын.</div></div>
          <h3>Бейнесабаққа арналған тапсырмалар</h3>${tbl([['Деңгей', 'Тапсырма', 'Бағалау критерийі']].concat(t.vid.tasks))}</div>`;
      } else {
        body.innerHTML = `<div class="lesson"><h3 style="margin-top:0">Талқылау сұрақтары</h3><ol class="selfq">${t.vid.talk.map(x => '<li>' + esc(x) + '</li>').join('')}</ol>
          <h3>Онлайн ресурстар</h3><div class="links">${TM[t.id].res.map(([n, u]) => `<a class="link-item" href="${esc(u)}" target="_blank" rel="noopener"><span class="ic">🔗</span><span>${esc(n)}</span></a>`).join('')}</div>
          <h3>YouTube-тағы бейнелер</h3><div class="yts">${t.links.map(v => `<div class="yt" data-yt="${ytId(v.u)}"><button><img src="https://i.ytimg.com/vi/${ytId(v.u)}/mqdefault.jpg" alt="" loading="lazy"><span>▶</span></button><a href="${esc(v.u)}" target="_blank" rel="noopener">${esc(v.t)}</a></div>`).join('')}</div></div>`;
        $$('.yt button', body).forEach(b => b.onclick = () => { b.outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.parentNode.dataset.yt}?autoplay=1&rel=0" title="YouTube бейнесі" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`; });
      }
      $$('[data-go]', body).forEach(b => b.onclick = () => { show(b.dataset.go); $('.tabs').scrollIntoView({ behavior: 'smooth' }); });
    }
    $$('.tab').forEach(b => b.onclick = () => show(b.dataset.tab));
    refresh(t, sec); show(start);
  };
  function miniTest(body, t, sec) {
    const qs = shuffle(t.mini).map(q => { const ix = shuffle([0, 1, 2, 3]); return { q: q.q, o: ix.map(i => q.o[i]), a: ix.indexOf(q.a) }; }); let n = 0, right = 0;
    body.innerHTML = `<p class="muted">5 сұрақ. Жауабы бірден көрінеді, оқу мақсатында қанша рет болса да өтуге болады. ${t.id in P().mini ? `Үздік нәтижеңіз: <b>${P().mini[t.id]}%</b>` : ''}</p>${qs.map((q, i) => `<div class="q-card" data-i="${i}"><div class="qt">${i + 1}. ${esc(q.q)}</div>${q.o.map((o, j) => `<button class="opt" data-j="${j}"><span class="l">${'ABCD'[j]}</span><span>${esc(o)}</span></button>`).join('')}</div>`).join('')}<div class="mr" role="status"></div>`;
    $$('.q-card', body).forEach(c => { const q = qs[+c.dataset.i]; $$('.opt', c).forEach(o => o.onclick = () => {
      const j = +o.dataset.j; $$('.opt', c).forEach(x => { x.disabled = true; if (+x.dataset.j === q.a) x.classList.add('right'); }); if (j === q.a) right++; else o.classList.add('wrong');
      if (++n === qs.length) { const pct = Math.round(right / n * 100); P().mini[t.id] = Math.max(P().mini[t.id] || 0, pct); saveProgress(true); refresh(t, sec);
        $('.mr', body).innerHTML = `<div class="card"><b>${right} / ${n} дұрыс (${pct}%).</b> ${pct >= 80 ? 'Тақырып меңгерілді.' : 'Қателескен сұрақтар бойынша теорияны қайта қараңыз.'} <button class="btn small" style="margin-left:8px">Қайта өту</button></div>`; $('.mr button', body).onclick = () => miniTest(body, t, sec); }
    }); });
  }

  /* ---------- Бөлім тесті және қорытынды тест ---------- */
  routes.test = id => {
    const sec = ALL.find(s => s.id === id); if (!sec) return routes.home();
    if (needLogin()) return;
    const si = ALL.indexOf(sec), fin = sec === FINAL;
    if (!sectionUnlocked(si)) return lockedScreen(si);
    const pool = COURSE.tests[sec.id], N = Math.min(fin ? C.FINAL_QUESTIONS : C.TEST_QUESTIONS, pool.length), min = fin ? C.FINAL_MINUTES : C.TEST_MINUTES, old = P().tests[sec.id];
    const crumbs = `<div class="crumbs"><a href="#/course">Курс</a> / ${fin ? '' : `<a href="#/section/${sec.id}">${esc(sec.title)}</a> / `}Тест</div>`, side = fin ? '' : sidebar(sec, 'test');
    if (!isTeacher() && !reqStatus(sec).ok) {
      app.innerHTML = `<div class="wrap"><div class="layout"><div>${crumbs}<h1>Бөлім тесті әлі жабық</h1><p class="muted">Тест ашылуы үшін төмендегі шарттарды орындаңыз.</p>${reqChecklist(sec)}</div>${side}</div></div>`; return;
    }
    app.innerHTML = `<div class="wrap"><div class="layout ${fin ? 'one' : ''}"><div>${crumbs}<h1>${fin ? 'Курстың қорытынды тесті' : 'Бөлім тесті: ' + esc(sec.title)}</h1><div id="testHost"><div class="card">
        <p><b>${N}</b> сұрақ, <b>${min}</b> минут, әр сұрақта бір дұрыс жауап. Өту шегі – <b>${C.PASS_PERCENT}%</b>${fin ? '' : ', сонда келесі бөлім ашылады'}. Қайта тапсыруға болады, ең жақсы нәтиже сақталады.</p>
        ${old ? `<p>Үздік нәтижеңіз: <b>${old.best}%</b> (${old.attempts} әрекет) ${old.passed ? '<span class="badge ok">✓ Өтті</span>' : ''}</p>` : ''}
        ${PR_ON ? `<div class="box warn"><div class="t">🛡 Тест бақылаумен өтеді, камера қолданылмайды</div><ul><li>Басқа қойындыға, терезеге немесе қолданбаға өту – беттен шығу.</li><li>1-рет шықсаңыз – ескерту. <b>${PR_MAX}-рет шықсаңыз, тест тоқтатылып, нәтижесі 0% болады.</b></li>
          <li>Тест кезінде бетті жапсаңыз не жаңартсаңыз, тест тоқтатылады.</li><li>Мәтінді көшіру өшірілген. Әр шығу оқытушыға көрінеді.</li></ul><div>Бастамас бұрын басқа терезелерді жауып, хабарландыруларды өшіріңіз.</div></div>` : ''}
        ${!S.user ? '<p class="muted">Оқытушы режимі: нәтиже сақталмайды.</p>' : ''}<button class="btn primary" id="startT">Тестті бастау</button></div></div></div>${side}</div></div>`;
    $('#startT').onclick = () => runTest(sec, si, pool, N, min);
  };
  /* ---------- Прокторинг (камерасыз) ----------
     Тест кезінде беттен шығу бақыланады: басқа қойынды, басқа терезе, бетті жабу/жаңарту.
     1-шығу – ескерту, C.PROCTOR_MAX_EXITS-ші шығу – тест тоқтатылады (0%).
     Бұзушылықтар P().proctor ішінде сақталып, прогреспен бірге серверге жіберіледі. */
  const PR_ON = C.PROCTORING !== false, PR_MAX = C.PROCTOR_MAX_EXITS || 2, PR_KEY = 'zhi_proctor_active';
  const PR_KIND = { tab: 'басқа қойындыға өтті немесе бетті жасырды', win: 'басқа терезеге өтті', nav: 'тест бетінен кетті', close: 'бетті жапты немесе жаңартты' };
  let PR = null;
  function recordAttempt(sid, correct, total, pct, passed) {
    if (!S.user) return;
    const old = P().tests[sid] || { best: 0, attempts: 0, passed: false };
    P().tests[sid] = { best: Math.max(old.best || 0, pct), attempts: (old.attempts || 0) + 1, passed: old.passed || passed, last: new Date().toISOString() };
    storeLocal();
    API.attempt(S.user.login, S.user.passHash, P(), { section: sid, correct, total, percent: pct, passed })
      .then(r => { if (!r.ok) toast('Нәтижені серверге сақтау қатесі: ' + r.error, 4000); else P().unlocked = r.unlocked || P().unlocked; })
      .catch(() => toast('Интернет байланысы жоқ – нәтиже кейін сақталады', 4000));
  }
  function proctorLog(x, end) { // x: {id, sec, e: [[уақыты, түрі, секунд]], c}
    if (!S.user || (!end && !x.e.length && !x.c)) return;
    const log = P().proctor;
    log[x.id] = { s: x.sec, e: x.e, c: x.c || 0, end: end ? 1 : 0 };
    Object.keys(log).sort().slice(0, -40).forEach(k => delete log[k]); // соңғы 40 жазба
  }
  function proctorStart(sec, total, onEnd) {
    const x = { id: new Date().toISOString(), sec: sec.id, e: [], c: 0, total, login: S.user ? S.user.login : '' };
    let away = false, awayAt = 0, blurT = null, holdUntil = 0, box = null;
    const mark = () => { if (!x.login) return; try { localStorage.setItem(PR_KEY, JSON.stringify(Object.assign({ ts: Date.now() }, x))); sessionStorage.setItem(PR_KEY, x.id); } catch (e) {} };
    const leave = kind => {
      if (away || PR !== api) return;
      away = true; awayAt = Date.now(); x.e.push([new Date().toISOString(), kind, 0]); mark();
      if (x.e.length >= PR_MAX) { api.end(); return; }
      warn();
    };
    const back = () => {
      clearTimeout(blurT); document.body.classList.remove('pr-away');
      if (!away) return;
      away = false; x.e[x.e.length - 1][2] = Math.round((Date.now() - awayAt) / 1000); mark();
    };
    const warn = () => {
      if (box) box.remove();
      box = document.createElement('div'); box.className = 'modal-bg pr-box';
      box.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true"><h2 style="margin-top:0">⚠️ Сіз тест бетінен шықтыңыз</h2>
        <p>Беттен шығу: <b>${x.e.length} / ${PR_MAX}</b>. Бұл жазылып, оқытушыға көрінеді.</p>
        <p><b>Тағы ${PR_MAX - x.e.length} рет шықсаңыз, тест тоқтатылып, нәтижесі 0% болады.</b></p>
        <button class="btn primary">Түсіндім, тестті жалғастыру</button></div>`;
      document.body.appendChild(box);
      const b = $('button', box); b.onclick = () => { box.remove(); box = null; }; b.focus();
      const c = $('#prCnt'); if (c) { c.textContent = `🛡 Шығу: ${x.e.length} / ${PR_MAX}`; c.classList.add('bad'); }
    };
    const onVis = () => document.hidden ? leave('tab') : back();
    const onBlur = () => {
      document.body.classList.add('pr-away'); clearTimeout(blurT);
      // 1 секундтан қысқа жоғалту (хабарлама, жүйелік терезе) есептелмейді
      blurT = setTimeout(() => { if (!document.hasFocus() && Date.now() > holdUntil) leave('win'); }, 1000);
    };
    const onUnload = e => { holdUntil = Date.now() + 8000; e.preventDefault(); e.returnValue = ''; };
    const block = e => { e.preventDefault(); if (e.type === 'copy' || e.type === 'cut') { x.c++; mark(); toast('Тест кезінде көшіруге болмайды'); } };
    const onKey = e => { if ((e.ctrlKey || e.metaKey) && ['KeyP', 'KeyS', 'KeyU'].includes(e.code)) e.preventDefault(); };
    const L = [[document, 'visibilitychange', onVis], [window, 'blur', onBlur], [window, 'focus', back], [window, 'beforeunload', onUnload],
      [document, 'copy', block], [document, 'cut', block], [document, 'contextmenu', block], [document, 'dragstart', block], [document, 'keydown', onKey]];
    L.forEach(([t, n, h]) => t.addEventListener(n, h));
    document.body.classList.add('pr-on');
    const beat = setInterval(mark, 5000);
    const api = {
      stop() { // тыңдаушыларды өшіру
        if (PR !== api) return;
        PR = null; clearInterval(beat); clearTimeout(blurT); if (box) box.remove();
        L.forEach(([t, n, h]) => t.removeEventListener(n, h));
        document.body.classList.remove('pr-on', 'pr-away');
        localStorage.removeItem(PR_KEY); sessionStorage.removeItem(PR_KEY);
      },
      finish() { api.stop(); proctorLog(x, false); return x; },
      end(kind) { // тестті тоқтату
        if (PR !== api) return;
        if (kind) x.e.push([new Date().toISOString(), kind, 0]);
        api.stop(); proctorLog(x, true); recordAttempt(x.sec, 0, total, 0, false); onEnd(x, kind);
      }
    };
    PR = api; mark();
    return api;
  }
  // Тест кезінде бет жабылып немесе жаңартылып кетсе – келесі ашылғанда әрекет тоқтатылған болып жазылады
  function proctorDetect() { // бет ашылғанда: аяқталмаған тест болса, «күтудегі» жазбаға көшіру
    if (!S.user) return;
    let x = null; try { x = JSON.parse(localStorage.getItem(PR_KEY)); } catch (e) {}
    if (!x || x.login !== S.user.login) return;
    if (sessionStorage.getItem(PR_KEY) !== x.id && Date.now() - x.ts < 90000) return; // тест басқа қойындыда жүріп жатыр
    localStorage.setItem(PR_KEY + '_closed', JSON.stringify(x));
    localStorage.removeItem(PR_KEY); sessionStorage.removeItem(PR_KEY);
    toast(`${L(x.sec)}: тест тоқтатылды: тест кезінде бет жабылды немесе жаңартылды`, 6000);
  }
  function proctorRecover() { // сервердегі прогрес біріктірілгеннен кейін шақырылады
    let x = null; try { x = JSON.parse(localStorage.getItem(PR_KEY + '_closed')); } catch (e) {}
    if (!x || !S.user || x.login !== S.user.login) return;
    localStorage.removeItem(PR_KEY + '_closed');
    if (P().proctor[x.id]) return;
    x.e.push([new Date(x.ts).toISOString(), 'close', 0]);
    proctorLog(x, true); recordAttempt(x.sec, 0, x.total, 0, false);
  }
  const prList = p => Object.keys(p.proctor || {}).sort().reverse().map(id => Object.assign({ id }, p.proctor[id])).filter(x => Array.isArray(x.e));
  const prText = x => x.e.map(e => `${fmtDate(e[0])} – ${PR_KIND[e[1]] || ''}${e[2] ? ` (${e[2]} сек)` : ''}`).concat(x.c ? [`көшіруге әрекет: ${x.c}`] : []).map(esc).join('<br>');

  function runTest(sec, si, pool, N, min) {
    if (PR) return;
    const qs = shuffle(pool).slice(0, N).map(q => { const ix = shuffle([0, 1, 2, 3]); return { q: q.q, o: ix.map(i => q.o[i]), a: ix.indexOf(q.a) }; });
    const ans = new Array(qs.length).fill(-1), host = $('#testHost'), t0 = Date.now(); let over = false;
    host.innerHTML = `<div class="test-bar"><span class="clock" id="clk" role="timer"></span><div class="progress"><i id="tbar" style="width:0"></i></div><span id="cnt">0 / ${qs.length}</span>${PR_ON ? `<span class="pr-cnt" id="prCnt">🛡 Шығу: 0 / ${PR_MAX}</span>` : ''}</div>
      ${qs.map((q, i) => `<div class="q-card" data-i="${i}"><div class="qt">${i + 1}. ${esc(q.q)}</div>${q.o.map((o, j) => `<button class="opt" data-j="${j}" aria-pressed="false"><span class="l">${'ABCD'[j]}</span><span>${esc(o)}</span></button>`).join('')}</div>`).join('')}
      <div class="row-btn" id="fin"><button class="btn primary" id="finish" disabled>Тестті аяқтау</button><span class="muted" id="left">Барлық сұраққа жауап беріңіз</span></div>`;
    const again = root => { $('#again', root).onclick = () => runTest(sec, si, pool, N, min); };
    const back = sec === FINAL ? '#/course' : '#/section/' + sec.id;
    if (PR_ON) proctorStart(sec, qs.length, (x, kind) => {
      over = true; clearInterval(clock);
      if (kind === 'nav') { toast('Тест тоқтатылды: тест бетінен кеттіңіз. Нәтиже 0%', 6000); return; }
      host.innerHTML = `<div class="card result fail"><div class="score">0%</div><h2>Тест тоқтатылды</h2><p>Тест кезінде беттен <b>${x.e.length} рет</b> шықтыңыз. Бұл әрекет 0% болып жазылды және оқытушыға көрінеді.</p>
        <p class="muted">Бұрынғы үздік нәтижеңіз сақталады. Басқа терезелерді жауып, қайта тапсырыңыз.</p><div class="row-btn" style="justify-content:center"><button class="btn primary" id="again">Қайта тапсыру</button><a class="btn" href="${back}">Оралу</a></div></div>`;
      again(host); window.scrollTo(0, 0);
    });
    const tick = () => { if (!document.body.contains(host)) return clearInterval(clock); const l = Math.max(0, min * 60 - Math.floor((Date.now() - t0) / 1000)), c = $('#clk'); if (c) { c.textContent = '⏱ ' + Math.floor(l / 60) + ':' + p2(l % 60); c.classList.toggle('low', l < 120); } if (!l) submit(true); };
    const clock = setInterval(tick, 500); tick();
    $$('.q-card', host).forEach(card => { const i = +card.dataset.i; $$('.opt', card).forEach(o => o.onclick = () => {
      ans[i] = +o.dataset.j; $$('.opt', card).forEach(x => { x.classList.toggle('sel', x === o); x.setAttribute('aria-pressed', x === o); });
      const done = ans.filter(a => a >= 0).length; $('#cnt').textContent = done + ' / ' + qs.length; $('#tbar').style.width = done / qs.length * 100 + '%'; $('#finish').disabled = done < qs.length; $('#left').textContent = done < qs.length ? 'Қалды: ' + (qs.length - done) : 'Барлығына жауап бердіңіз'; }); });
    $('#finish').onclick = () => submit(false);
    function submit(timeout) {
      if (over) return; over = true; clearInterval(clock);
      const correct = qs.reduce((n, q, i) => n + (ans[i] === q.a ? 1 : 0), 0), pct = Math.round(correct / qs.length * 100), passed = pct >= C.PASS_PERCENT;
      const nx = ALL[si + 1], was = nx && sectionUnlocked(si + 1);
      if (PR) PR.finish();
      recordAttempt(sec.id, correct, qs.length, pct, passed);
      $$('.q-card', host).forEach((card, i) => $$('.opt', card).forEach(o => { const j = +o.dataset.j; o.disabled = true; if (j === qs[i].a && (passed || ans[i] === j)) o.classList.add('right'); if (ans[i] === j && j !== qs[i].a) o.classList.add('wrong'); }));
      $('#fin').remove(); $('.test-bar', host).remove();
      const open = nx && sectionUnlocked(si + 1), href = nx === FINAL ? '#/test/final' : nx ? '#/section/' + nx.id : '', res = document.createElement('div');
      res.className = 'card result ' + (passed ? 'pass' : 'fail');
      res.innerHTML = `<div class="score">${pct}%</div><h2>${timeout ? 'Уақыт бітті. ' : ''}${passed ? 'Тест тапсырылды' : 'Әзірге жеткіліксіз'}</h2><p>Дұрыс жауап: <b>${correct}</b> / ${qs.length}</p>
        <p class="muted">${passed ? (nx ? (open ? (was ? `«${esc(nx.title)}» ашық.` : `«${esc(nx.title)}» ашылды!`) : 'Қорытынды тест үшін қалған бөлім тесттерін де тапсырыңыз.') : passedCount() === SECTIONS.length ? 'Сіз курсты толық аяқтадыңыз!' : 'Курсты толық аяқтау үшін қалған бөлім тесттерін де тапсырыңыз.') : `Өту үшін ${C.PASS_PERCENT}% керек. Қате жауаптар қызылмен белгіленді: теорияны қайталап, қайта тапсырыңыз.`}</p>
        <div class="row-btn" style="justify-content:center">${passed && open ? `<a class="btn primary" href="${href}">Жалғастыру →</a>` : ''}<button class="btn ${passed ? '' : 'primary'}" id="again">Қайта тапсыру</button><a class="btn" href="${back}">Оралу</a></div>`;
      host.prepend(res); again(res); window.scrollTo(0, 0); if (sec !== FINAL) redrawSide(sec, 'test');
    }
  }

  /* ---------- Глоссарий ---------- */
  routes.glossary = () => {
    app.innerHTML = `<div class="wrap"><h1>Глоссарий</h1><input class="inp" id="gq" aria-label="Терминді іздеу" placeholder="Терминді іздеу" style="max-width:420px;margin-bottom:16px"><div class="tbl-wrap"><table class="data"><thead><tr><th>Термин</th><th>Ағылшынша</th><th>Түсіндірмесі</th></tr></thead><tbody id="gb"></tbody></table></div></div>`;
    const draw = q => { q = q.toLowerCase(); $('#gb').innerHTML = COURSE.glossary.filter(g => !q || (g.term + ' ' + g.en + ' ' + g.def).toLowerCase().includes(q)).map(g => `<tr><td><b>${esc(g.term)}</b></td><td>${esc(g.en)}</td><td>${esc(g.def)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Мұндай термин табылмады</td></tr>'; };
    $('#gq').oninput = e => draw(e.target.value); draw('');
  };

  /* ---------- Студент профилі ---------- */
  routes.profile = () => {
    if (!S.user && isTeacher()) { location.hash = '#/teacher'; return; }
    if (needLogin()) return;
    const p = P(), cnt = k => Object.keys(TOPICS).filter(id => p[k][id]).length, kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
    app.innerHTML = `<div class="wrap"><h1>${esc(S.user.surname)} ${esc(S.user.name)}</h1><p class="muted">Тобы: <b>${esc(S.user.group)}</b> · Логин: ${esc(S.user.login)}</p>
      <div class="card hello"><div><div class="muted sm">Деңгейіңіз</div><div class="lv">${levelOf(p)}</div></div><div class="progress"><i style="width:${coursePercent(p)}%"></i></div><b>${coursePercent(p)}%</b></div>
      <div class="kpis">${kpi(passedCount() + ' / 3', 'Өткен бөлім')}${kpi(Object.values(TOPICS).filter(x => vidOk(x.t, p)).length + ' / ' + TOTAL, 'Көрілген бейне')}${kpi(cnt('viewed') + ' / ' + TOTAL, 'Оқылған теория')}${kpi(cnt('slides') + ' / ' + TOTAL, 'Қаралған презентация')}${kpi(cnt('trainers') + ' / ' + TOTAL, 'Орындалған тренажер')}</div>
      <h2>Тесттер</h2><div class="tbl-wrap"><table class="stat"><thead><tr><th class="l">Бөлім</th><th>Үздік нәтиже</th><th>Әрекет</th><th>Күйі</th></tr></thead><tbody>${ALL.map((s, i) => { const t = p.tests[s.id]; return `<tr><td class="l">${esc(s.title)}</td><td>${t ? `<span class="cell g${grade(t.best)}">${t.best}%</span>` : '—'}</td><td>${t ? t.attempts : 0}</td><td>${sectionPassed(s) ? '<span class="badge ok">Өтті</span>' : sectionUnlocked(i) ? '<span class="badge go">Ашық</span>' : '<span class="badge lock">🔒 Жабық</span>'}</td></tr>`; }).join('')}</tbody></table></div>
      <h2>Тақырыптар</h2><div class="tbl-wrap"><table class="stat"><thead><tr><th class="l">Тақырып</th><th>Бейне</th><th>Теория</th><th>Презентация</th><th>Тренажер</th><th>Мини-тест</th></tr></thead><tbody>${Object.values(TOPICS).map(({ t }) => { const d = doneSteps(t); return `<tr><td class="l wrapc"><a href="#/topic/${t.id}">${t.id} ${esc(t.title)}</a></td><td>${p.video[t.id] || 0}%${d[0] ? ' ✅' : ''}</td><td>${d[1] ? '✅' : '—'}</td><td>${d[2] ? '✅' : '—'}</td><td>${d[3] ? '✅' : '—'}</td><td>${t.id in p.mini ? p.mini[t.id] + '%' : '—'}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  };

  /* ---------- Оқытушы ---------- */
  routes.teacher = () => {
    if (!S.teacher) {
      app.innerHTML = `<div class="wrap"><div class="card auth-box"><h2 style="margin-top:0">👩‍🏫 Оқытушының кіруі</h2>
        <p class="muted" style="margin-top:-6px">Студенттердің статистикасын көру үшін оқытушы логині мен құпиясөзін енгізіңіз.${API.remote ? '' : ` Демо режим: логин <b>${C.DEMO_TEACHER_LOGIN}</b>, құпиясөз <b>${C.DEMO_TEACHER_PASS}</b>.`}</p>
        <form id="tf"><div class="field"><label>Логин</label><input name="l" required autocomplete="username"></div>
        <div class="field"><label>Құпиясөз</label><input name="p" type="password" required autocomplete="current-password"></div>
        <div class="err" id="terr" role="alert"></div><button class="btn primary" style="width:100%">Кіру</button></form></div></div>`;
      $('#tf').onsubmit = async e => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target).entries());
        const btn = $('button', e.target); btn.disabled = true; btn.textContent = 'Тексерілуде…';
        try {
          const r = await API.teacher(f.l.trim(), f.p);
          if (!r.ok) { $('#terr').textContent = r.error; btn.disabled = false; btn.textContent = 'Кіру'; return; }
          S.teacher = { login: f.l.trim(), pass: f.p }; if (!S.progress) S.progress = emptyProgress(); sessionStorage.setItem('zhi_teacher', JSON.stringify(S.teacher));
          renderTeacher(r);
        } catch (ex) { $('#terr').textContent = 'Байланыс қатесі: ' + ex.message; btn.disabled = false; btn.textContent = 'Кіру'; }
      };
      return;
    }
    app.innerHTML = '<div class="wrap"><p class="muted">Деректер жүктелуде…</p></div>';
    API.teacher(S.teacher.login, S.teacher.pass).then(r => {
      if (!r.ok) { S.teacher = null; sessionStorage.removeItem('zhi_teacher'); return routes.teacher(); }
      renderTeacher(r);
    }).catch(ex => { app.innerHTML = '<div class="wrap"><p class="err">Байланыс қатесі: ' + esc(ex.message) + '</p></div>'; });
  };

  function studentStats(st) {
    const p = normProgress(st.progress), row = { st, p, passed: 0, avg: 0, viewed: 0, slides: 0, videos: 0, trainers: 0, sec: {}, req: {} };
    let sum = 0, n = 0;
    ALL.forEach(s => {
      const t = p.tests[s.id], q = reqStatus(s, p);
      row.req[s.id] = q; row.viewed += q.theory; row.slides += q.slides; row.videos += q.videos; row.trainers += q.trainers;
      row.sec[s.id] = t || null;
      if (t && t.passed && s !== FINAL) row.passed++;
      if (t) { sum += t.best || 0; n++; }
    });
    row.avg = n ? Math.round(sum / n) : 0;
    row.pr = prList(p); row.prExits = row.pr.reduce((a, x) => a + x.e.length, 0); row.prEnds = row.pr.filter(x => x.end).length;
    row.overall = coursePercent(p); row.level = levelOf(p);
    return row;
  }

  // Кестеде «1.2» санға не күнге айналып кетсе де, бөлім нөмірін қалпына келтіру
  function secId(v) {
    const t = String(v == null ? '' : v).replace(',', '.');
    if (t === 'final') return t;
    if (/^\d+\.\d+$/.test(t)) return t;
    const d = new Date(new Date(t).getTime() + 432e5);
    return isNaN(d) ? t : d.getDate() + '.' + (d.getMonth() + 1);
  }
  const TF = { group: '', sec: '', q: '', view: 'test' }; // оқытушы сүзгілері (бет жаңарғанда сақталады)

  function renderTeacher(data) {
    const rows = (data.students || []).map(studentStats);
    const attempts = (data.attempts || []).map(a => Object.assign({}, a, { section: secId(a.section) }));
    rows.forEach(r => { r.st.group = groupKey(r.st.group); }); attempts.forEach(a => { a.group = groupKey(a.group); });
    const groups = Array.from(new Set(rows.map(r => r.st.group))).sort();
    if (!groups.includes(TF.group)) TF.group = '';
    let sortKey = 'name', sortDir = 1, gFilter = TF.group, sFilter = TF.sec, q = TF.q.toLowerCase(), view = TF.view;
    const curSec = () => ALL.find(s => s.id === sFilter) || null;
    const secOpen = (r, s) => naturalUnlocked(ALL.indexOf(s), r.p) || !!r.p.unlocked[s.id];
    const secPr = (r, s) => r.pr.filter(x => !s || x.s === s.id);
    const exits = l => l.reduce((a, x) => a + x.e.length, 0);
    const VIEWS = [['test', '📝 Тест'], ['theory', '📖 Теория'], ['slides', '🖥 Презентация'], ['video', '🎬 Бейне'], ['trainer', '🎮 Тренажер'], ['all', 'Барлығы']];
    const TOT = TOTAL;
    const frac = (a, b) => !b ? '—' : `<span class="cell ${a >= b ? 'g5' : a === 0 ? 'g2' : 'g3'}">${a}/${b}</span>`;
    function secCell(r, s) {
      const t = r.sec[s.id], q = r.req[s.id];
      const testC = t ? `<span class="cell g${grade(t.best)}" title="${t.attempts} әрекет">${t.passed ? '✓ ' : ''}${t.best}%</span>` : '<span class="cell na">—</span>';
      if (s === FINAL) return testC;
      const vidC = frac(q.videos, q.total), trC = frac(q.trainers, q.total);
      if (view === 'theory') return frac(q.theory, q.total);
      if (view === 'slides') return frac(q.slides, q.total);
      if (view === 'video') return vidC;
      if (view === 'trainer') return trC;
      if (view === 'all') return `<div style="display:grid;gap:2px;font-size:11px" title="Теория · Бейне · Тренажер · Тест">📖${frac(q.theory, q.total)} 🎬${vidC} 🎮${trC} 📝${testC}</div>`;
      return testC;
    }
    app.innerHTML = `<div class="wrap">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div><div class="crumbs">Оқытушы панелі</div><h1 style="margin:0">📊 Студенттер статистикасы</h1></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="tRef">↻ Жаңарту</button><button class="btn" id="tCsv">⬇ Excel (CSV)</button>
        <a class="btn" href="#/course">Курсты қарау</a><button class="btn danger" id="tOut">Шығу</button></div></div>
      ${!API.remote ? '<div class="box warn" style="margin-top:16px"><div class="t">Демо режим</div><div>Сервер (API_URL) қосылмаған: мұнда тек осы браузерде тіркелген студенттер көрінеді. Барлық студенттің деректерін бір жерде жинау үшін НҰСҚАУЛЫҚ.md бойынша Google Sheets серверін қосыңыз.</div></div>' : ''}
      <div class="card tfilter"><div class="filters">
        <label>Топ<select class="inp" id="fg"><option value="">Барлық топтар</option>${groups.map(g => `<option ${g === gFilter ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
        <label>Бөлім<select class="inp" id="fs"><option value="">Барлық бөлімдер</option>${ALL.map(s => `<option value="${s.id}" ${s.id === sFilter ? 'selected' : ''}>${s === FINAL ? '' : L(s) + ' – '}${esc(s.title)}</option>`).join('')}</select></label>
        <label>Студент<input class="inp" id="fq" value="${esc(TF.q)}" placeholder="Аты-жөні бойынша іздеу…"></label>
        <button class="btn small" id="fClr">✕ Сүзгіні тазалау</button><span class="muted" id="fcount"></span></div>
        <div id="gOpen"></div></div>
      <div class="kpis" id="kpis"></div>
      <div class="two-col" style="margin-bottom:10px">
        <div class="card"><h3 style="margin-top:0" id="chSecT">Бөлімдер бойынша тест тапсырғандар</h3><div id="chSec"></div></div>
        <div class="card"><h3 style="margin-top:0" id="chGrpT">Топтар бойынша орташа үлгерім</h3><div id="chGrp"></div></div></div>
      <h2>Студенттер тізімі</h2>
      <div class="filters"><button class="btn small" id="gRen">✏️ Топ атауын өзгерту</button><button class="btn small" id="gUnl">🔓 Бөлім ашу / жабу</button></div>
      <div class="filters" id="vwrap"><span class="muted">Бөлім бағандарында көрсету:</span><div class="view-sel" id="vsel">
        ${VIEWS.map(([k, n]) => `<button data-v="${k}" class="${k === view ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div class="tbl-wrap"><table class="stat"><thead id="th"></thead><tbody id="tb"></tbody></table></div>
      <h2>Соңғы тест әрекеттері</h2>
      <div class="tbl-wrap" style="max-height:420px;overflow:auto"><table class="stat"><thead><tr><th class="l">Уақыты</th><th class="l">Студент</th><th>Тобы</th><th>Бөлім</th><th>Нәтиже</th><th>Өтті</th></tr></thead>
        <tbody id="ab"></tbody></table></div>
      <h2>🛡 Прокторинг: беттен шығулар</h2>
      <p class="muted">Тест кезінде студент басқа қойындыға не терезеге өтсе, осында жазылады. ⛔ – тест тоқтатылған (${PR_MAX} рет шыққан немесе бетті жапқан).</p>
      <div class="tbl-wrap" style="max-height:420px;overflow:auto"><table class="stat"><thead><tr><th class="l">Уақыты</th><th class="l">Студент</th><th>Тобы</th><th>Бөлім</th><th>Шығу</th><th>Нәтижесі</th><th class="l">Толығырақ</th></tr></thead>
        <tbody id="pb"></tbody></table></div></div>`;

    const filtered = () => rows.filter(r => (!gFilter || r.st.group === gFilter) &&
      (!q || (r.st.surname + ' ' + r.st.name + ' ' + r.st.login).toLowerCase().includes(q)));
    function draw() {
      const list = filtered();
      const cs = curSec();
      const n = list.length || 1;
      const active7 = list.filter(r => r.st.lastActive && (Date.now() - new Date(r.st.lastActive)) < 7 * 864e5).length;
      const share = f => Math.round(list.filter(f).length / n * 100) + '%';
      const mean = f => Math.round(list.reduce((a, r) => a + f(r), 0) / n * 100) + '%';
      const kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
      const stud = kpi(list.length, 'Студенттер' + (gFilter ? ' (' + esc(gFilter) + ')' : ''));
      if (cs) {
        const taken = list.filter(r => r.sec[cs.id]);
        $('#kpis').innerHTML = [stud,
          kpi(list.filter(r => secOpen(r, cs)).length, '🔓 Бөлім ашық студенттер'),
          kpi(list.filter(r => r.sec[cs.id] && r.sec[cs.id].passed).length, '✓ Тесттен өткендер'),
          kpi(taken.length ? Math.round(taken.reduce((a, r) => a + (r.sec[cs.id].best || 0), 0) / taken.length) + '%' : '—', '📝 Тесттің орташа нәтижесі'),
          ...(cs === FINAL ? [] : [kpi(mean(r => r.req[cs.id].videos / cs.topics.length), '🎬 Бейненің көрілуі'),
          kpi(mean(r => r.req[cs.id].theory / cs.topics.length), '📖 Теорияның оқылуы'),
          kpi(mean(r => r.req[cs.id].slides / cs.topics.length), '🖥 Презентацияның қаралуы'),
          kpi(mean(r => r.req[cs.id].trainers / cs.topics.length), '🎮 Тренажердің орындалуы')]),
          kpi(list.reduce((a, r) => a + exits(secPr(r, cs)), 0), '🛡 Тесттен шығу саны')].join('');
      } else {
        $('#kpis').innerHTML = [stud,
          kpi((list.reduce((a, r) => a + r.passed, 0) / n).toFixed(1), `Орташа өткен бөлім (${SECTIONS.length}-ден)`),
          kpi(Math.round(list.reduce((a, r) => a + r.avg, 0) / n) + '%', 'Тесттің орташа нәтижесі'),
          kpi(list.filter(r => r.level === 'Курсты толық меңгерді').length, 'Курсты толық меңгергендер'),
          kpi(active7, 'Соңғы 7 күнде белсенді'),
          kpi(mean(r => r.viewed / TOT), '📖 Теорияның орташа оқылуы'),
          kpi(mean(r => r.slides / TOT), '🖥 Презентациялардың қаралуы'),
          kpi(mean(r => r.videos / TOT), '🎬 Бейнелердің толық көрілуі'),
          kpi(mean(r => r.trainers / TOT), '🎮 Тренажерлардың орындалуы')].join('');
      }
      const bar = (label, c, of, txt, title) => { const pct = of ? Math.round(c / of * 100) : 0;
        return `<div class="chart-row"><span title="${esc(title || label)}">${esc(label)}</span><div class="bar"><i style="width:${pct}%"></i></div><b>${txt == null ? pct + '%' : txt}</b></div>`; };
      const done = (r, s, v) => { const x = r.req[s.id];
        return v === 'theory' ? x.theoryOk : v === 'slides' ? x.slides === x.total : v === 'video' ? x.videoOk : v === 'trainer' ? x.trainerOk
          : v === 'all' ? x.ok : !!(r.sec[s.id] && r.sec[s.id].passed); };
      if (cs) {
        $('#chSecT').textContent = `${L(cs)}: толық орындағандар`;
        $('#chSec').innerHTML = (cs === FINAL ? [['test', '📝 Тест']] : [['video', '🎬 Бейне'], ['theory', '📖 Теория'], ['slides', '🖥 Презент.'], ['trainer', '🎮 Тренажер'], ['test', '📝 Тест']])
          .map(([v, l]) => { const c = list.filter(r => done(r, cs, v)).length; return bar(l, c, list.length, c); }).join('');
      } else {
        $('#chSecT').textContent = { test: 'Бөлімдер бойынша тест тапсырғандар', theory: 'Бөлімнің теориясын толық оқығандар', slides: 'Бөлімнің презентацияларын толық қарағандар',
          video: 'Бөлімнің барлық бейнесін көргендер', trainer: 'Бөлімнің барлық тренажерін орындағандар', all: 'Тестке рұқсат шарттарын орындағандар' }[view];
        $('#chSec').innerHTML = (view === 'test' ? ALL : SECTIONS).map(s => { const c = list.filter(r => done(r, s, view)).length; return bar(s === FINAL ? 'Қорытынды 🏁' : `${L(s)} ${META[s.id].icon}`, c, list.length, c, s.title); }).join('');
      }
      $('#chGrpT').textContent = cs ? `${L(cs)} тестінен өткендер, топ бойынша` : 'Топтар бойынша орташа үлгерім';
      $('#chGrp').innerHTML = groups.filter(g => !gFilter || g === gFilter).map(g => {
        const gr = rows.filter(r => r.st.group === g);
        return cs ? bar(g, gr.filter(r => done(r, cs, 'test')).length, gr.length) : bar(g, gr.reduce((a, r) => a + r.overall, 0), gr.length * 100);
      }).join('') || '<p class="muted">Әзірге деректер жоқ</p>';
      drawOpen();
      $('#vwrap').style.display = cs ? 'none' : '';
      $('#th').innerHTML = cs ? `<tr><th class="l" data-k="name">Аты-жөні ⇅</th><th data-k="group">Тобы ⇅</th><th data-k="c_open">${L(cs)} ⇅</th>
        <th data-k="c_theory">📖 Теория ⇅</th><th data-k="c_slides">🖥 Презент. ⇅</th><th data-k="c_video">🎬 Бейне ⇅</th><th data-k="c_trainer">🎮 Тренажер ⇅</th>
        <th data-k="c_test">📝 Тест ⇅</th><th data-k="c_att">Әрекет ⇅</th><th data-k="c_exits" title="Тест кезінде беттен шығу саны">🛡 Шығу ⇅</th><th data-k="last">Соңғы кіру ⇅</th></tr>` : `<tr>
        <th class="l" data-k="name">Аты-жөні ⇅</th><th data-k="group">Тобы ⇅</th><th data-k="passed">Деңгей ⇅</th>
        ${ALL.map(s => `<th data-k="s${s.id}" title="${esc(s.title)}">${s === FINAL ? 'Қорытынды' : L(s)}</th>`).join('')}<th data-k="overall" title="Бейне, теория, презентация, тренажер және тест бойынша">Орындалуы ⇅</th>
        <th data-k="avg">Тест орт. ⇅</th><th data-k="viewed" title="Оқылған теория">📖 Теория ⇅</th><th data-k="slides" title="Қаралған презентациялар">🖥 Презент. ⇅</th>
        <th data-k="videos" title="Толық көрілген бейнелер">🎬 Бейне ⇅</th><th data-k="trainers" title="Орындалған тренажерлар">🎮 Тренажер ⇅</th><th data-k="prExits" title="Тест кезінде беттен шығу саны">🛡 Шығу ⇅</th><th data-k="last">Соңғы кіру ⇅</th></tr>`;
      $$('#th th').forEach(th => th.onclick = () => { const k = th.dataset.k; if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = k === 'name' || k === 'group' ? 1 : -1; } draw(); });
      // кесте
      const key = r => {
        if (sortKey === 'name') return (r.st.surname + ' ' + r.st.name).toLowerCase();
        if (sortKey === 'group') return r.st.group;
        if (sortKey === 'last') return r.st.lastActive ? new Date(r.st.lastActive).getTime() : 0;
        if (sortKey.startsWith('c_') && cs) {
          const x = r.req[cs.id], t = r.sec[cs.id];
          return { c_open: secOpen(r, cs) ? 1 : 0, c_theory: x.theory, c_slides: x.slides, c_video: x.videos, c_trainer: x.trainers,
            c_test: t ? t.best : -1, c_att: t ? t.attempts : 0, c_exits: exits(secPr(r, cs)) }[sortKey];
        }
        if (sortKey[0] === 's' && sortKey !== 'slides') {
          const id = sortKey.slice(1), t = r.sec[id], q = r.req[id];
          if (view === 'theory') return q.theory; if (view === 'slides') return q.slides;
          if (view === 'video') return q.videos; if (view === 'trainer') return q.trainers;
          return t ? t.best : -1;
        }
        return r[sortKey];
      };
      list.sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
      $('#fcount').textContent = list.length + ' студент';
      const exC = l => { const e = exits(l), k = l.filter(x => x.end).length;
        return e ? `<span class="cell ${k ? 'g2' : 'g3'}" title="Тоқтатылған тест: ${k}">${e}${k ? ' · ⛔' + k : ''}</span>` : '<span class="cell na">0</span>'; };
      if (cs) $('#tb').innerHTML = list.map(r => { const x = r.req[cs.id], t = r.sec[cs.id]; return `<tr data-login="${esc(r.st.login)}" style="cursor:pointer">
        <td class="l"><b>${esc(r.st.surname)} ${esc(r.st.name)}</b></td><td>${esc(r.st.group)}</td><td>${secOpen(r, cs) ? '<span class="badge ok">Ашық</span>' : '<span class="badge lock">🔒 Жабық</span>'}</td>
        <td>${frac(x.theory, x.total)}</td><td>${frac(x.slides, x.total)}</td><td>${frac(x.videos, x.total)}</td><td>${frac(x.trainers, x.total)}</td>
        <td>${t ? `<span class="cell g${grade(t.best)}">${t.passed ? '✓ ' : ''}${t.best}%</span>` : '<span class="cell na">—</span>'}</td><td>${t ? t.attempts : 0}</td><td>${exC(secPr(r, cs))}</td><td class="muted">${fmtDate(r.st.lastActive)}</td></tr>`; }).join('')
        || '<tr><td colspan="11" class="muted" style="padding:24px">Бұл сүзгі бойынша студент табылмады</td></tr>';
      else $('#tb').innerHTML = list.map((r, i) => `<tr data-login="${esc(r.st.login)}" style="cursor:pointer">
        <td class="l"><b>${esc(r.st.surname)} ${esc(r.st.name)}</b></td><td>${esc(r.st.group)}</td>
        <td><span class="lvl">${r.passed}/${SECTIONS.length}</span><div class="muted" style="font-size:11px">${r.level}</div></td>
        ${ALL.map(s => `<td>${secCell(r, s)}</td>`).join('')}<td><b>${r.overall}%</b></td>
        <td><b>${r.avg ? r.avg + '%' : '—'}</b></td><td>${frac(r.viewed, TOT)}</td><td>${frac(r.slides, TOT)}</td>
        <td>${frac(r.videos, TOT)}</td><td>${frac(r.trainers, TOT)}</td>
        <td>${exC(r.pr)}</td><td class="muted">${fmtDate(r.st.lastActive)}</td></tr>`).join('')
        || `<tr><td colspan="${ALL.length + 11}" class="muted" style="padding:24px">Әзірге тіркелген студенттер жоқ</td></tr>`;
      $$('#tb tr[data-login]').forEach(tr => tr.onclick = () => details(rows.find(r => r.st.login === tr.dataset.login)));
      const al = attempts.filter(a => (!gFilter || a.group === gFilter) && (!q || String(a.fio).toLowerCase().includes(q)) && (!cs || a.section === cs.id));
      $('#ab').innerHTML = al.slice().reverse().slice(0, 300).map(a => `<tr><td class="l muted">${fmtDate(a.time)}</td><td class="l">${esc(a.fio)}</td><td>${esc(a.group)}</td>
        <td>${esc(L(a.section))}</td><td><span class="cell g${grade(a.percent)}">${a.correct}/${a.total} · ${a.percent}%</span></td><td>${a.passed ? '✅' : '❌'}</td></tr>`).join('')
        || '<tr><td colspan="6" class="muted">Әрекеттер жоқ</td></tr>';
      $('#pb').innerHTML = [].concat(...list.map(r => secPr(r, cs).map(x => ({ r, x })))).sort((a, b) => a.x.id < b.x.id ? 1 : -1).slice(0, 300)
        .map(({ r, x }) => `<tr><td class="l muted">${fmtDate(x.id)}</td><td class="l">${esc(r.st.surname)} ${esc(r.st.name)}</td><td>${esc(r.st.group)}</td><td>${esc(L(x.s))}</td>
        <td><span class="cell ${x.end ? 'g2' : 'g3'}">${x.e.length}</span></td><td>${x.end ? '⛔ тоқтатылды' : 'аяқтады'}</td><td class="l muted" style="font-size:13px">${prText(x)}</td></tr>`).join('')
        || '<tr><td colspan="7" class="muted">Беттен шығу тіркелмеген</td></tr>';
    }
    function details(r) {
      const st = r.st, p = r.p;
      const myAtt = attempts.filter(a => a.login === st.login).slice().reverse();
      const m = modal(`<h2 style="margin-top:0">${esc(st.surname)} ${esc(st.name)}</h2>
        <p class="muted">Тобы: <b>${esc(st.group)}</b> · Логин: <b>${esc(st.login)}</b> · Тіркелген: ${fmtDate(st.registered)} · Соңғы кіру: ${fmtDate(st.lastActive)}</p>
        <p>Деңгей: <b>${r.level}, ${r.passed}/${SECTIONS.length} бөлім</b> · Тесттің орташа нәтижесі: <b>${r.avg}%</b></p>
        <div class="tbl-wrap"><table class="stat"><thead><tr><th class="l">Бөлім</th><th>📖 Теория</th><th>🖥 Презент.</th><th>🎬 Бейне</th><th>🎮 Тренажер</th><th>Тестке рұқсат</th><th>📝 Тест</th><th>Әрекет</th><th>Бөлімге қолжетімділік</th></tr></thead><tbody>
        ${ALL.map((s, si) => { const t = p.tests[s.id], q = r.req[s.id]; return `<tr><td class="l">${L(s)}</td><td>${frac(q.theory, q.total)}</td><td>${frac(q.slides, q.total)}</td>
          <td>${frac(q.videos, q.total)}</td><td>${frac(q.trainers, q.total)}</td><td>${s === FINAL ? '—' : q.ok ? '✅' : '🔒'}</td>
          <td>${t ? `<span class="cell g${grade(t.best)}">${t.passed ? '✓ ' : ''}${t.best}%</span>` : '—'}</td><td>${t ? t.attempts : 0}</td>
          <td>${naturalUnlocked(si, p) ? '<span class="badge ok">Ашық</span>'
            : p.unlocked[s.id] ? `<span class="badge go">🔓 Оқытушы ашқан</span> <button class="btn small" data-lock="${s.id}">Жабу</button>`
            : `<span class="badge lock">🔒</span> <button class="btn small primary" data-unlock="${s.id}">Ашу</button>`}</td></tr>`; }).join('')}
        </tbody></table></div>
        <p class="muted" style="font-size:13px">«Ашу» – алдыңғы бөлімдердің тестін тапсырмаса да, студентке осы бөлімді ашады. Студент бетті жаңартқанда (немесе қайта кіргенде) бөлім ашылады.</p>
        <h3>Тақырыптар бойынша</h3>
        <div class="tbl-wrap"><table class="stat"><thead><tr><th class="l">Тақырып</th><th>🎬 Бейне</th><th>📖 Теория</th><th>🖥 Презент.</th><th>🎮 Тренажер</th><th>✅ Мини-тест</th></tr></thead><tbody>
        ${Object.values(TOPICS).map(({ t }) => `<tr><td class="l" title="${esc(t.title)}">${t.id}</td><td><span class="cell ${vidOk(t, p) ? 'g5' : p.video[t.id] ? 'g3' : 'g2'}">${p.video[t.id] || 0}%</span></td>${['viewed', 'slides', 'trainers'].map(k => `<td>${p[k][t.id] ? '✅' : '—'}</td>`).join('')}<td>${t.id in p.mini ? p.mini[t.id] + '%' : '—'}</td></tr>`).join('')}</tbody></table></div>
        <h3>Тест әрекеттері</h3>
        <div style="max-height:200px;overflow:auto">${myAtt.map(a => `<div class="muted" style="font-size:14px">${fmtDate(a.time)} — ${esc(L(a.section))}: <b style="color:var(--text)">${a.percent}%</b> ${a.passed ? '✅' : '❌'}</div>`).join('') || '<span class="muted">Жоқ</span>'}</div>
        <h3>🛡 Прокторинг</h3>
        <div style="max-height:200px;overflow:auto">${r.pr.map(x => `<div class="muted" style="font-size:14px;margin-bottom:8px"><b style="color:var(--text)">${esc(L(x.s))} – ${x.end ? '⛔ тест тоқтатылды' : 'тест аяқталды'}, шығу: ${x.e.length}</b><br>${prText(x)}</div>`).join('') || '<span class="muted">Беттен шығу тіркелмеген</span>'}</div>
        <h3>Деректерін өзгерту</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input class="inp" id="eS" value="${esc(st.surname)}" placeholder="Тегі" style="max-width:170px">
          <input class="inp" id="eN" value="${esc(st.name)}" placeholder="Аты" style="max-width:170px">
          <input class="inp" id="eG" value="${esc(st.group)}" placeholder="Тобы" list="grpList" style="max-width:170px">
          <datalist id="grpList">${groups.map(g => `<option value="${esc(g)}">`).join('')}</datalist>
          <button class="btn primary" id="eSave">Сақтау</button></div>
        <h3>Басқару</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="inp" id="np" placeholder="Жаңа құпиясөз" style="max-width:220px">
          <button class="btn" id="rp">Құпиясөзді өзгерту</button><button class="btn danger" id="del">Студентті өшіру</button></div><div class="err" id="merr"></div>`);
      $$('[data-unlock],[data-lock]', m.el).forEach(b => b.onclick = async () => {
        const sid = b.dataset.unlock || b.dataset.lock, open = !!b.dataset.unlock;
        b.disabled = true; b.textContent = '…';
        try {
          const res = await API.setUnlock(S.teacher.login, S.teacher.pass, [st.login], [sid], open);
          if (res.ok) { m.close(); toast(open ? `${L(sid)} ${st.name} үшін ашылды` : `${L(sid)} қайта жабылды`); routes.teacher(); }
          else { $('#merr', m.el).textContent = res.error; b.disabled = false; }
        } catch (ex) { $('#merr', m.el).textContent = 'Байланыс қатесі: ' + ex.message; b.disabled = false; }
      });
      $('#eSave', m.el).onclick = async () => {
        const d = { surname: $('#eS', m.el).value.trim(), name: $('#eN', m.el).value.trim(), group: groupKey($('#eG', m.el).value) };
        if (!d.surname || !d.name || !d.group) { $('#merr', m.el).textContent = 'Барлық өрісті толтырыңыз'; return; }
        const b = $('#eSave', m.el); b.disabled = true; b.textContent = 'Сақталуда…';
        try {
          const res = await API.updateStudent(S.teacher.login, S.teacher.pass, st.login, d);
          if (res.ok) { m.close(); toast('Студенттің деректері өзгертілді'); routes.teacher(); }
          else { $('#merr', m.el).textContent = res.error; b.disabled = false; b.textContent = 'Сақтау'; }
        } catch (ex) { $('#merr', m.el).textContent = 'Байланыс қатесі: ' + ex.message; b.disabled = false; b.textContent = 'Сақтау'; }
      };
      $('#rp', m.el).onclick = async () => {
        const np = $('#np', m.el).value.trim(); if (np.length < 4) { $('#merr', m.el).textContent = 'Кемінде 4 таңба'; return; }
        const res = await API.resetPass(S.teacher.login, S.teacher.pass, st.login, np);
        $('#merr', m.el).textContent = res.ok ? '' : res.error; if (res.ok) toast('Құпиясөз өзгертілді: студентке жаңа құпиясөзді айтыңыз');
      };
      $('#del', m.el).onclick = async () => {
        if (!confirm(st.surname + ' ' + st.name + ' – студентті және оның барлық прогресін өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.')) return;
        const res = await API.deleteStudent(S.teacher.login, S.teacher.pass, st.login);
        if (res.ok) { m.close(); toast('Өшірілді'); routes.teacher(); } else $('#merr', m.el).textContent = res.error;
      };
    }
    // Таңдалған топқа бөлімді бір басумен ашу
    function drawOpen() {
      const el = $('#gOpen'), gr = rows.filter(r => r.st.group === gFilter);
      $('#gUnl').style.display = gFilter ? 'none' : '';
      if (!gFilter) { el.innerHTML = '<p class="muted" style="margin:0;font-size:14px">🔓 Топқа бөлім ашу үшін жоғарыдан топты таңдаңыз.</p>'; return; }
      el.innerHTML = `<div class="go-t"><b>🔓 «${esc(gFilter)}» тобына бөлім ашу</b> <span class="muted">Топтағы ${gr.length} студентке бірден ашылады, топқа кейін тіркелгендерге де ашық болады</span> <button class="btn small primary" data-go="*">Барлығын ашу</button></div>
        <div class="go-list">${ALL.map((s, i) => {
          const c = gr.filter(r => secOpen(r, s)).length, mine = gr.some(r => !naturalUnlocked(i, r.p) && r.p.unlocked[s.id]), all = c === gr.length;
          return `<div class="go-item ${all ? 'ok' : ''}" title="${esc(s.title)}"><div><b>${L(s)}</b><div class="muted">${c}/${gr.length} ашық</div></div>
            ${all ? '' : `<button class="btn small primary" data-go="${s.id}">Ашу</button>`}${mine ? `<button class="btn small" data-gc="${s.id}">Жабу</button>` : ''}${all && !mine ? '<span class="badge ok">✓</span>' : ''}</div>`; }).join('')}</div>
        <div class="err" id="goErr"></div>`;
      $$('[data-go],[data-gc]', el).forEach(b => b.onclick = async () => {
        const open = !!b.dataset.go, sid = b.dataset.go || b.dataset.gc, g = gFilter, ids = sid === '*' ? ALL.slice(1).map(s => s.id) : [sid], nm = sid === '*' ? 'барлық бөлім' : L(sid);
        if (!open && !confirm(`«${g}» тобына сіз ашқан «${nm}» қайта жабылады. Тест арқылы ашқан студенттерде ашық қалады. Жалғастырасыз ба?`)) return;
        $$('button', el).forEach(x => x.disabled = true); b.textContent = '…';
        const fail = t => { drawOpen(); const e = $('#goErr'); if (e) e.textContent = t; };
        try {
          const res = await API.setUnlock(S.teacher.login, S.teacher.pass, gr.map(r => r.st.login), ids, open, g);
          if (!res.ok) return fail(res.error);
          gr.forEach(r => ids.forEach(x => { if (open) r.p.unlocked[x] = new Date().toISOString(); else delete r.p.unlocked[x]; }));
          toast(`«${g}»: ${nm} ${res.count} студентке ${open ? 'ашылды' : 'жабылды'}`, 4000);
          if ($('#gOpen') === el) draw();
        } catch (ex) { fail('Байланыс қатесі: ' + ex.message); }
      });
    }
    $('#gUnl').onclick = () => {
      if (!rows.length) { toast('Әзірге студенттер жоқ'); return; }
      const m = modal(`<h2 style="margin-top:0">🔓 Бөлімді ашу / жабу</h2>
        <p class="muted">Таңдалған топтың (немесе барлық студенттің) алдыңғы бөлімдердің тестін тапсырмаса да, қажетті бөлімді ашып береді. Тест арқылы ашылған бөлімдерге әсер етпейді.</p>
        <div class="field"><label>Топ</label><select class="inp" id="uG"><option value="">Барлық студенттер</option>${groups.map(g => `<option ${g === gFilter ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
        <div class="field"><label>Бөлім</label><select class="inp" id="uS"><option value="*">Барлық бөлім</option>${ALL.slice(1).map(s => `<option value="${s.id}">${s === FINAL ? '' : L(s) + ' – '}${esc(s.title)}</option>`).join('')}</select></div>
        <div class="err" id="uErr"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="uOpen">🔓 Ашу</button><button class="btn" id="uClose">🔒 Оқытушы ашқанын жабу</button></div>`);
      const go = async open => {
        const g = $('#uG', m.el).value, sid = $('#uS', m.el).value;
        const logins = rows.filter(r => !g || r.st.group === g).map(r => r.st.login), ids = sid === '*' ? ALL.slice(1).map(s => s.id) : [sid], nm = sid === '*' ? 'барлық бөлім' : L(sid);
        if (!confirm(`${g || 'Барлық студент'} (${logins.length} студент): ${nm} ${open ? 'ашылады' : 'жабылады'}. Жалғастырасыз ба?`)) return;
        $$('button', m.el).forEach(b => b.disabled = true);
        try {
          const res = await API.setUnlock(S.teacher.login, S.teacher.pass, logins, ids, open, g);
          if (res.ok) { m.close(); toast(`${nm}: ${res.count} студент үшін ${open ? 'ашылды' : 'жабылды'}`); routes.teacher(); }
          else { $('#uErr', m.el).textContent = res.error; $$('button', m.el).forEach(b => b.disabled = false); }
        } catch (ex) { $('#uErr', m.el).textContent = 'Байланыс қатесі: ' + ex.message; $$('button', m.el).forEach(b => b.disabled = false); }
      };
      $('#uOpen', m.el).onclick = () => go(true);
      $('#uClose', m.el).onclick = () => go(false);
    };
    $('#gRen').onclick = () => {
      if (!groups.length) { toast('Әзірге топтар жоқ'); return; }
      const m = modal(`<h2 style="margin-top:0">✏️ Топ атауын өзгерту</h2>
        <p class="muted">Таңдалған топтағы барлық студенттің тобы және тест журналындағы жазбалар жаңа атауға ауыстырылады. Екі топты біріктіру үшін жаңа атау ретінде бар топтың атауын жазыңыз.</p>
        <div class="field"><label>Қазіргі топ</label><select class="inp" id="rgFrom">${groups.map(g => `<option ${g === gFilter ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
        <div class="field"><label>Жаңа атауы</label><input class="inp" id="rgTo" maxlength="30" placeholder="Мысалы: БҚ-9-24-2"></div>
        <div class="err" id="rgErr"></div><button class="btn primary" id="rgOk">Өзгерту</button>`);
      const cnt = () => rows.filter(r => r.st.group === $('#rgFrom', m.el).value).length;
      $('#rgTo', m.el).value = $('#rgFrom', m.el).value;
      $('#rgFrom', m.el).onchange = () => { $('#rgTo', m.el).value = $('#rgFrom', m.el).value; };
      $('#rgOk', m.el).onclick = async () => {
        const from = $('#rgFrom', m.el).value, to = groupKey($('#rgTo', m.el).value);
        if (!to) { $('#rgErr', m.el).textContent = 'Жаңа атауды жазыңыз'; return; }
        if (to === from) { $('#rgErr', m.el).textContent = 'Атау өзгермеді'; return; }
        if (!confirm(`«${from}» тобындағы ${cnt()} студенттің тобы «${to}» болып өзгертіледі. Жалғастырасыз ба?`)) return;
        const b = $('#rgOk', m.el); b.disabled = true; b.textContent = 'Өзгертілуде…';
        try {
          const res = await API.renameGroup(S.teacher.login, S.teacher.pass, from, to);
          if (res.ok) { m.close(); toast(`Топ атауы өзгертілді (${res.count} студент)`); routes.teacher(); }
          else { $('#rgErr', m.el).textContent = res.error; b.disabled = false; b.textContent = 'Өзгерту'; }
        } catch (ex) { $('#rgErr', m.el).textContent = 'Байланыс қатесі: ' + ex.message; b.disabled = false; b.textContent = 'Өзгерту'; }
      };
    };
    $$('#vsel button').forEach(b => b.onclick = () => { view = TF.view = b.dataset.v; $$('#vsel button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    $('#fg').onchange = e => { gFilter = TF.group = e.target.value; draw(); };
    $('#fs').onchange = e => { sFilter = TF.sec = e.target.value; sortKey = 'name'; sortDir = 1; draw(); };
    $('#fq').oninput = e => { TF.q = e.target.value.trim(); q = TF.q.toLowerCase(); draw(); };
    $('#fClr').onclick = () => { gFilter = sFilter = q = TF.group = TF.sec = TF.q = ''; $('#fg').value = $('#fs').value = $('#fq').value = ''; sortKey = 'name'; sortDir = 1; draw(); };
    $('#tRef').onclick = () => routes.teacher();
    $('#tOut').onclick = () => { S.teacher = null; sessionStorage.removeItem('zhi_teacher'); location.hash = '#/'; renderTop(); };
    $('#tCsv').onclick = () => {
      const cs = curSec(), secs = cs ? [cs] : ALL; // Excel де сүзгіге бағынады
      const head = ['Тегі', 'Аты', 'Тобы', 'Логин', 'Өткен бөлімдер', 'Деңгей']
        .concat(...secs.map(s => s === FINAL ? ['Қорытынды тест %'] : [L(s) + ' тест %', L(s) + ' теория', L(s) + ' презентация', L(s) + ' бейне', L(s) + ' тренажер']),
          ['Тест орташа %', 'Орындалуы %', 'Оқылған теория', 'Қаралған презентация', 'Көрілген бейне', 'Тренажерлар', 'Беттен шығу', 'Тоқтатылған тест', 'Соңғы кіру']);
      const lines = [head].concat(filtered().map(r => [r.st.surname, r.st.name, r.st.group, r.st.login, r.passed, r.level]
        .concat(...secs.map(s => { const q = r.req[s.id]; const b = r.sec[s.id] ? r.sec[s.id].best : ''; return s === FINAL ? [b] : [b].concat(['theory', 'slides', 'videos', 'trainers'].map(k => q[k] + ' / ' + q.total)); }),
          [r.avg, r.overall, r.viewed + ' / ' + TOT, r.slides + ' / ' + TOT, r.videos + ' / ' + TOT, r.trainers + ' / ' + TOT, r.prExits, r.prEnds, fmtDate(r.st.lastActive)])));
      const csv = '\ufeff' + lines.map(l => l.map(v => '"' + String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"').join(';')).join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'ZHI_statistika_' + (gFilter ? gFilter.replace(/[^\wА-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІіЁё-]+/g, '_') + '_' : '') + (cs ? cs.id + '_' : '') + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    };
    draw();
  }

  /* ================= Маршрутизатор ================= */
  function router() {
    if (PR) PR.end('nav'); // тест кезінде басқа бетке өту
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    const [r, id] = path.split('/');
    $('#nav').classList.remove('open');
    $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.r === (r || 'home')));
    (routes[r] || routes.home)(id ? decodeURIComponent(id) : undefined, q);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', router);
  window.addEventListener('beforeunload', () => storeLocal());
  loadSession();
  proctorDetect();
  renderTop();
  router();
  // сервердегі прогресті жаңарту (басқа құрылғыда оқыған болса)
  if (S.user) {
    API.loginHash(S.user.login, S.user.passHash).then(r => {
      if (!r.ok) { if (/құпиясөз/i.test(r.error || '')) { toast('Сессия ескірді, қайта кіріңіз'); logout(); } return; }
      // оқытушы аты-жөнін не тобын өзгертсе, жаңа мәндерді алу
      ['surname', 'name', 'group'].forEach(k => { if (r.profile[k]) S.user[k] = r.profile[k]; });
      renderTop();
      const before = JSON.stringify(S.progress);
      S.progress = mergeProgress(S.progress, r.profile.progress || {});
      S.progress.unlocked = (r.profile.progress || {}).unlocked || {}; // оқытушы ашқан бөлімдер – серверден
      proctorRecover();
      if (JSON.stringify(S.progress) !== before) { storeLocal(); const v = $('#vid'); if (!PR && !(v && !v.paused)) router(); }
      saveProgress();
    }).catch(() => proctorRecover());
  }
})();
