(() => {
  'use strict';
  const q = (sel, base = document) => base.querySelector(sel);
  const qa = (sel, base = document) => Array.from(base.querySelectorAll(sel));
  const pages = qa('.page[data-index]');
  const nav = qa('nav .jump');
  const format = (n) => String(n).padStart(2, '0');
  const toggle = q('#toggle');
  const detailsList = qa('.page details');
  const openMenu = (v) => {
    document.body.classList.toggle('showmenu', v);
    q('#menu').setAttribute('aria-expanded', String(v));
  };
  q('#menu').onclick = () => openMenu(!document.body.classList.contains('showmenu'));
  q('#shade').onclick = () => openMenu(false);
  q('#print').onclick = () => {
    openMenu(false);
    window.print();
  };
  qa('#side a, .mobile a').forEach((a) => a.addEventListener('click', () => openMenu(false)));
  const upd = () => {
    const all = detailsList.every((d) => d.open);
    toggle.textContent = all ? '收起所有细节' : '展开所有细节';
    toggle.setAttribute('aria-expanded', String(all));
  };
  toggle.onclick = () => {
    const on = !detailsList.every((d) => d.open);
    const current = pages.filter((p) => p.getBoundingClientRect().top < window.innerHeight * 0.34).pop();
    if (current) {
      const delta = current.getBoundingClientRect().top;
      detailsList.forEach((d) => (d.open = on));
      window.scrollBy(0, current.getBoundingClientRect().top - delta);
    } else {
      detailsList.forEach((d) => (d.open = on));
    }
    upd();
    openMenu(false);
  };
  detailsList.forEach((d) => d.addEventListener('toggle', upd));
  const shortcuts = Object.fromEntries(detailsList.map((d) => [d.id, d]));
  if (!detailsList.length) toggle.hidden = true;
  qa('[data-open]').forEach((link) => {
    link.href = '#' + link.dataset.open;
    link.addEventListener('click', (e) => {
      const id = link.dataset.open;
      shortcuts[id].open = true;
      if (location.hash === '#' + id) {
        e.preventDefault();
        shortcuts[id].scrollIntoView({ block: 'start' });
      }
    });
  });
  function openHash() {
    const target = shortcuts[location.hash.slice(1)];
    if (target instanceof HTMLDetailsElement) {
      target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
    }
  }
  window.addEventListener('hashchange', openHash);
  openHash();
  let scheduled = false;
  function syncNav() {
    scheduled = false;
    let current = 0;
    const mark = window.innerHeight * 0.3;
    for (let i = 0; i < pages.length; i++) {
      if (pages[i].getBoundingClientRect().top < mark) current = i;
    }
    if (
      window.scrollY > 0 &&
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 5
    )
      current = pages.length - 1;
    const changed = !nav[current].hasAttribute('aria-current');
    nav.forEach((a, i) => {
      if (i === current) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    if (changed && window.innerWidth > 960) {
      const side = q('#side'),
        box = nav[current].getBoundingClientRect();
      if (current === 0) side.scrollTop = 0;
      else if (box.top < 12) side.scrollTop += box.top - 12;
      else if (box.bottom > side.clientHeight - 16) side.scrollTop += box.bottom - side.clientHeight + 16;
    }
  }
  function schedule() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(syncNav);
    }
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  syncNav();
  qa('.copy').forEach(
    (btn) =>
      (btn.onclick = async () => {
        const pre = q('code', btn.parentNode);
        let done = false;
        try {
          await navigator.clipboard.writeText(pre.textContent);
          done = true;
        } catch {}
        if (!done) {
          const sel = window.getSelection();
          const r = document.createRange();
          r.selectNodeContents(pre);
          sel.removeAllRanges();
          sel.addRange(r);
          try {
            done = document.execCommand('copy');
          } catch {}
          if (done) sel.removeAllRanges();
        }
        btn.textContent = done ? '已复制' : '已选中';
        clearTimeout(btn.reset);
        btn.reset = setTimeout(() => (btn.textContent = '复制'), 1500);
      })
  );
  for (const b of qa('[data-sample]')) {
    b.addEventListener('click', () => {
      const host = b.closest('.variants');
      qa('[data-sample]', host).forEach((t) => t.setAttribute('aria-pressed', String(t === b)));
      qa('.sample', host).forEach((block, i) => (block.hidden = i !== Number(b.dataset.sample)));
    });
  }
  const viewer = q('#viewer'),
    scroller = q('#scroller'),
    canvas = q('#canvas');
  let index = 0,
    scale = 1;
  function renderSize(keep = false) {
    const w = scroller.clientWidth,
      h = scroller.clientHeight;
    const fractionX = (scroller.scrollLeft + w / 2) / Math.max(scroller.scrollWidth, 1);
    const fractionY = (scroller.scrollTop + h / 2) / Math.max(scroller.scrollHeight, 1);
    const width = Math.max(1, Math.floor(Math.min(w, h * 2) * scale));
    canvas.style.width = width + 'px';
    scroller.scrollLeft = keep ? fractionX * scroller.scrollWidth - w / 2 : 0;
    scroller.scrollTop = keep ? fractionY * scroller.scrollHeight - h / 2 : 0;
    q('#larger').disabled = scale >= 5;
    q('#smaller').disabled = scale <= 1;
    q('#fit').textContent = scale === 1 ? '适应' : Math.round(scale * 100) + '%';
  }
  function show(i) {
    index = Math.max(0, Math.min(pages.length - 1, i));
    const page = pages[index],
      svg = q('figure svg', page).cloneNode(true);
    for (const n of qa('[id]', svg)) n.id = 'view-' + n.id;
    svg.setAttribute(
      'aria-labelledby',
      'view-title-' + page.dataset.index + ' view-desc-' + page.dataset.index
    );
    canvas.replaceChildren(svg);
    q('#view-name').textContent = format(index + 1) + '　' + q('h2', page).textContent;
    q('#counter').textContent = format(index + 1) + '  /  ' + pages.length;
    q('#prev').disabled = index === 0;
    q('#next').disabled = index === pages.length - 1;
    if (!viewer.open) viewer.showModal();
    scale = 1;
    renderSize();
  }
  function zoom(n) {
    scale = Math.min(5, Math.max(1, n));
    renderSize(true);
  }
  qa('[data-zoom]').forEach((b) => (b.onclick = () => show(Number(b.dataset.zoom) - 1)));
  q('#prev').onclick = () => show(index - 1);
  q('#next').onclick = () => show(index + 1);
  q('#close').onclick = () => viewer.close();
  q('#fit').onclick = () => zoom(1);
  q('#larger').onclick = () => zoom(scale * 1.5);
  q('#smaller').onclick = () => zoom(scale / 1.5);
  canvas.ondblclick = () => zoom(scale > 1 ? 1 : 2);
  viewer.addEventListener('click', (e) => {
    if (e.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', () => canvas.replaceChildren());
  window.addEventListener('resize', () => {
    if (viewer.open) renderSize(true);
  });
  window.reviewAudit = () => {
    const errors = [];
    for (const page of pages) {
      const svg = q('figure svg', page),
        idx = page.dataset.index;
      const texts = qa('text', svg).map((el) => ({ el, b: el.getBBox() }));
      for (const [i, { el, b }] of texts.entries()) {
        const start = Number(el.dataset.left),
          end = start + Number(el.dataset.width);
        if (
          b.x < Math.max(0, start - 3) ||
          b.x + b.width > Math.min(1200, end + 3) ||
          b.y < 0 ||
          b.y + b.height > 600
        )
          errors.push('图 ' + idx + ' 文字越界 · 文本项 ' + (i + 1));
        for (let k = 0; k < i; k++) {
          const c = texts[k].b;
          const dx = Math.min(b.x + b.width, c.x + c.width) - Math.max(b.x, c.x);
          const dy = Math.min(b.y + b.height, c.y + c.height) - Math.max(b.y, c.y);
          if (dx > 1 && dy > 2) errors.push('图 ' + idx + ' 文字重叠 · 文本项 ' + (i + 1) + ' / ' + (k + 1));
        }
      }
    }
    if (document.documentElement.scrollWidth > innerWidth + 2) errors.push('正文超出屏幕宽度');
    return errors;
  };
  function audit() {
    const warnings = window.reviewAudit();
    const out = q('#check-display');
    out.hidden = !warnings.length;
    out.textContent = warnings.length ? '当前字体排版需要调整。' + warnings.join('。') : '';
  }
  document.fonts.ready.then(audit);
  window.addEventListener('resize', () => {
    if (!viewer.open) requestAnimationFrame(audit);
  });
  document.addEventListener('keydown', (e) => {
    if (!viewer.open) {
      if (e.key === 'Escape') openMenu(false);
      return;
    }
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      show(index + 1);
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      show(index - 1);
    }
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoom(scale * 1.5);
    }
    if (e.key === '-') {
      e.preventDefault();
      zoom(scale / 1.5);
    }
    if (e.key === '0') {
      e.preventDefault();
      zoom(1);
    }
  });
})();
