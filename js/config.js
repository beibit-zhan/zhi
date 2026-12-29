/* ============================================================
   ПЛАТФОРМА БАПТАУЛАРЫ
   API_URL – Google Apps Script веб-қосымшасының сілтемесі (НҰСҚАУЛЫҚ.md).
   Бос қалса, платформа «демо режимде» жұмыс істейді: деректер тек
   осы браузерде сақталады, оқытушы басқа студенттерді көрмейді.
   ============================================================ */
window.CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbzIdisZeTFubOnkmPWLnP5DlJDEuu9YVtrnicuyPdU_bzhnoBqU3sel90O0llLZPwjznQ/exec",

  PASS_PERCENT: 73,        // бөлім тестінен өту шегі (УМК: 15 сұрақтың 11-і)
  TEST_QUESTIONS: 15,      // бөлім тестіндегі сұрақ саны
  TEST_MINUTES: 20,        // бөлім тестінің уақыты
  FINAL_QUESTIONS: 20,     // қорытынды тест
  FINAL_MINUTES: 30,
  VIDEO_PERCENT: 90,       // бейненің қанша пайызы көрілуі керек
  PROCTORING: true,        // тест кезіндегі камерасыз бақылау
  PROCTOR_MAX_EXITS: 2,    // беттен нешінші рет шыққанда тест тоқтатылады

  // Тек демо режимдегі кіру. Сервер қосылғанда логин мен құпиясөз Code.gs ішінде тексеріледі.
  DEMO_TEACHER_LOGIN: "teacher",
  DEMO_TEACHER_PASS: "demo",

  COURSE_TITLE: "Жасанды интеллект негіздері",
  COLLEGE: "Астана қ. Қазтұтынуодағының Жоғары колледжі",
  DEVELOPER: "Худабай Бейбітжан"
};

/* Топ атауын біркелкі жазу: «бқ 9-24-2», «БҚ–9–24–2» және латын әріпті нұсқалар бір топқа жиналады */
window.groupKey = function (s) {
  const map = { A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', I: 'І' };
  return String(s == null ? '' : s).replace(/[<>]/g, '').toUpperCase().replace(/[‐‑–—_]/g, '-').replace(/\s*-\s*/g, '-').trim().replace(/\s+/g, '-')
    .replace(/[ABCEHKMOPTXI]/g, c => map[c]).slice(0, 30);
};
