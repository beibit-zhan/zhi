/* Тақырып мазмұнынан интерактивті презентация құру. Мәтін қысқартылмайды: сыймаса, қаріп өзі кішірейеді. */
window.Slides = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function build(topic, si) {
    const out = [], add = (kick, title, body, cls) => out.push(`<div class="slide ${cls || ''}"><div class="kicker">${esc(kick)}</div><h2>${esc(title)}</h2><div class="body">${body}</div></div>`);
    add(`Бөлім ${si + 1} · Тақырып ${topic.id}`, topic.title, `<p>${esc(topic.type)}</p>`, 'cover');
    add('Сабақ жоспары', 'Бүгін не үйренеміз?', '<ol>' + topic.plan.map(p => '<li>' + esc(p) + '</li>').join('') + '</ol>');
    let head = 'Кіріспе', items = [], len = 0;
    const flush = () => { if (items.length) { let h = '', ul = false; items.forEach(b => { const li = b.t === 'li'; if (li !== ul) { h += li ? '<ul>' : '</ul>'; ul = li; } h += li ? `<li>${esc(b.x)}</li>` : `<p>${esc(b.x)}</p>`; }); add(topic.id, head, h + (ul ? '</ul>' : '')); } items = []; len = 0; };
    topic.blocks.forEach(b => {
      if (b.t === 'h') { flush(); head = b.x; }
      else if (b.t === 'p' || b.t === 'li') { if (len && len + b.x.length > 640) flush(); items.push(b); len += b.x.length; }
      else {
        flush();
        if (b.t === 'img') add(head, b.cap, `<img src="${esc(b.src)}" alt="${esc(b.cap)}">`, 'pic');
        else if (b.t === 'code') add(head, 'Код мысалы', `<pre>${esc(b.x)}</pre>`);
        else if (b.t === 'table') for (let i = 1; i < b.rows.length; i += 5)
          add(head, b.rows[0].join(' · '), `<table><tr>${b.rows[0].map(c => '<th>' + esc(c) + '</th>').join('')}</tr>${b.rows.slice(i, i + 5).map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('')}</table>`);
        else add(head, b.title, `<div class="exbox ${b.t}">${b.lines.map(x => '<p>' + esc(x) + '</p>').join('')}</div>`);
      }
    });
    flush();
    add('Өзін-өзі тексеру', 'Сұрақтар', '<ol>' + topic.self.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>');
    add('Рефлексия «3-2-1»', 'Сабақты қорытындылайық', '<ul><li><b>3</b> – жаңа білген нәрсе</li><li><b>2</b> – қызықты болған факт</li><li><b>1</b> – әлі түсініксіз сұрақ</li></ul>', 'cover');
    return out;
  }
  function mount(host, topic, si, onDone) {
    const slides = build(topic, si);
    host.innerHTML = `<div class="slides"><div class="slide-stage" tabindex="0" aria-label="Презентация. Сол және оң жақ пернелермен ауыстырыңыз">${slides.join('')}<div class="num"></div></div>
      <div class="slide-bar"><i></i></div><div class="slide-ctrl"><button class="btn" data-a="prev">← Артқа</button><button class="btn" data-a="fs">⛶ Толық экран</button><button class="btn primary" data-a="next">Алға →</button></div></div>`;
    const stage = host.querySelector('.slide-stage'), els = [...host.querySelectorAll('.slide')];
    let i = 0;
    const fit = () => { const b = els[i].querySelector('.body'); let k = 1; b.style.setProperty('--k', 1); while (k > .42 && (b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1)) { k -= .05; b.style.setProperty('--k', k); } };
    const go = n => { i = Math.max(0, Math.min(els.length - 1, n)); els.forEach((e, k) => e.classList.toggle('on', k === i)); host.querySelector('.num').textContent = (i + 1) + ' / ' + els.length;
      host.querySelector('.slide-bar i').style.width = (i + 1) / els.length * 100 + '%'; host.querySelector('[data-a=prev]').disabled = !i; host.querySelector('[data-a=next]').disabled = i === els.length - 1; fit(); if (i === els.length - 1) onDone(); };
    const fs = () => document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen && stage.requestFullscreen();
    host.querySelector('[data-a=prev]').onclick = () => go(i - 1); host.querySelector('[data-a=next]').onclick = () => go(i + 1); host.querySelector('[data-a=fs]').onclick = fs;
    let sx = 0; stage.addEventListener('pointerdown', e => { sx = e.clientX; });
    stage.addEventListener('pointerup', e => { const d = e.clientX - sx; if (Math.abs(d) > 40) return go(i + (d < 0 ? 1 : -1)); const r = stage.getBoundingClientRect(); go(e.clientX - r.left > r.width / 3 ? i + 1 : i - 1); });
    const key = e => {
      if (!document.body.contains(stage)) return document.removeEventListener('keydown', key);
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(i + 1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(i - 1); else if (e.code === 'KeyF') fs();
    };
    document.addEventListener('keydown', key);
    new ResizeObserver(fit).observe(stage); stage.querySelectorAll('img').forEach(im => { im.onload = fit; });
    go(0);
  }
  return { mount, build };
})();
