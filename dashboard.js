// Presentation only. Use the existing engine's formatted values and record order.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const pages = [...document.querySelectorAll('.page')];
  const links = document.querySelectorAll('nav a');
  const filters = document.querySelectorAll('.tab');

  function showPage(moveFocus) {
    const hash = location.hash.slice(1);
    const adding = hash === 'yeni-kayit';
    const page = pages.find(p => p.id === (adding ? 'odemeler' : hash)) || pages[0];
    for (const panel of pages) panel.hidden = panel !== page;
    for (const link of links) {
      if (link.hash === '#' + page.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const destination = adding ? byId(hash) : page.querySelector('h1');
    if (moveFocus) destination.focus({preventScroll: true});
    if (adding) destination.scrollIntoView({block:'start'});
    else if (moveFocus) window.scrollTo(0, 0);
    // Re-measure canvases now that the panel has a layout.
    if (page.id === 'analiz') window.dispatchEvent(new Event('resize'));
  }

  function showRecords() {
    for (const button of filters) {
      button.setAttribute('aria-pressed', String(button.classList.contains('active')));
    }
    const preview = byId('upcoming');
    const next = preview.cloneNode(false);
    const records = [...db.records].sort((a, b) => recordTime(a) - recordTime(b)).slice(0, 3);
    for (const record of records) {
      const row = document.createElement('a');
      row.href = '#odemeler';
      row.className = 'summary-row';
      const name = document.createElement('strong');
      const date = document.createElement('small');
      const value = document.createElement('b');
      name.textContent = record.name;
      const late = recordTime(record) < Date.now();
      date.classList.toggle('late', late);
      date.textContent = (late ? 'Gecikti · ' : '') + formatDateTime(record.due);
      value.textContent = record.type === 'reminder' ? 'Hatırlatma' : money(record.amount, record.currency);
      row.append(name, date, value);
      next.append(row);
    }
    if (!records.length) {
      const start = document.createElement('a');
      start.className = 'new-record';
      start.href = '#yeni-kayit';
      start.textContent = '+ Ödeme veya hatırlatma ekle';
      next.append(start);
    }
    // The engine refreshes the list periodically. Keep focused links intact.
    if (!preview.isEqualNode(next)) preview.replaceChildren(...next.childNodes);
  }

  function watch(id, update) {
    update();
    new MutationObserver(update).observe(byId(id), {childList: true});
  }
  function mirror(source, destination) {
    const output = byId(destination);
    watch(source, () => {
      const text = byId(source).textContent;
      if (output.textContent !== text) output.textContent = text;
    });
  }
  mirror('available', 'transferAmount');
  mirror('vaultTotal', 'startBalance');
  watch('recordList', showRecords);
  watch('vaultList', () => {
    byId('noVaultChart').hidden = db.vault.some(v => v.currency === db.finance.currency);
  });
  // renderAll refreshes speedHistory after saving, resetting or restoring a plan.
  watch('speedHistory', () => byId('ozet').classList.toggle('unplanned', !db.finance.initial));
  addEventListener('hashchange', () => showPage(true));
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.closest('.upcoming') && link.hash === '#odemeler' && !filters[0].classList.contains('active')) {
      filters[0].click();
    }
    if (link.hash === location.hash) {
      event.preventDefault();
      showPage(true);
    }
  });
  showPage(false);
})();
