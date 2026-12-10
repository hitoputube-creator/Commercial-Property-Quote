/* Presentation adapter only. The original calculation/conversion/payment scripts remain unchanged. */
(function () {
  'use strict';
  const presale = !!document.getElementById('mode-presale');
  const mode = presale ? 'presale' : 'sale';
  const prefix = presale ? 'p-' : 'i-';
  const byId = id => document.getElementById(id);
  const money = n => Math.round(n).toLocaleString('ko-KR') + ' 원';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const originalInputs = Array.from(document.querySelectorAll('input'));
  const defaults = originalInputs.map(n => ({ n, value: n.value, checked: n.checked }));
  const header = document.querySelector('.site-header');
  header.replaceChildren();
  const brand = el('div', 'brand');
  brand.append(el('span', 'brand-name', '하이탑부동산'), el('h1', '', '상가 수익률 견적서'));
  const nav = el('nav', 'segment-tabs'); nav.setAttribute('aria-label', '견적서 종류');
  [['매매', './index.html', !presale], ['분양', './presale-estimate.html', presale]].forEach(([text, href, active]) => { const a = el('a', active ? 'active' : '', text); a.href = href; if (active) a.setAttribute('aria-current', 'page'); nav.append(a); });
  header.append(brand, nav, el('span', 'header-tel', 'T.031-949-8969'));
  document.querySelector('.page-nav').remove();
  const layout = byId('mode-' + mode); layout.className = 'quote-layout';
  const oldInput = document.querySelector('.input-card');
  const output = oldInput.nextElementSibling; output.className = 'result-column';
  const stack = el('div', 'inputs-stack no-print');
  layout.prepend(stack);
  const intro = el('div', 'input-intro'); intro.append(el('span', 'eyebrow', presale ? 'PRESALE ESTIMATE' : 'SALE ESTIMATE'), el('h2', '', presale ? '분양 조건을 입력해 주세요' : '매물 조건을 입력해 주세요'), el('p', '', '입력한 내용이 견적서에 바로 반영됩니다.')); stack.append(intro);
  function card(number, title, ids) {
    const section = el('section', 'input-section card'); const heading = el('h3'); heading.append(el('span', 'section-number', number), document.createTextNode(title));
    const grid = el('div', 'field-grid'); section.append(heading, grid); stack.append(section);
    ids.forEach(id => { const input = byId(id); if (!input) return; const group = input.closest('.ig'); group.removeAttribute('style'); grid.append(group); });
    return { section, grid };
  }
  card('01', '매물 정보', presale ? ['p-loc', 'p-room', 'p-biz', 'p-floor'] : ['i-biz', 'i-floor']);
  const area = card('02', '면적', [prefix + 'supply-m2', prefix + 'priv-m2']); area.grid.classList.add('area-grid');
  const finance = card('03', presale ? '분양 · 대출' : '매매 · 대출', presale ? ['p-oprice', 'p-lratio', 'p-rate', 'p-loan-disp'] : ['i-price', 'i-lratio', 'i-rate']);
  finance.grid.firstElementChild.classList.add('full-field');
  if (presale) {
    const toggle = byId('adv-toggle-btn'); toggle.setAttribute('aria-expanded', 'false'); toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', byId('p-advanced').classList.contains('open')));
    finance.grid.append(toggle, byId('p-advanced'), document.querySelector('.calc-summary'));
    toggle.classList.add('full-field');
  }
  card('04', '임대 조건', [prefix + 'deposit', prefix + 'rent']);
  if (presale) {
    const pay = card('05', '납부 일정', []);
    const payToggle = byId('chk-pay').closest('label'); payToggle.textContent = ''; payToggle.append(byId('chk-pay') || originalInputs.find(n => n.id === 'chk-pay'), document.createTextNode(' 견적서에 납부 일정 표시'));
    pay.grid.append(payToggle, byId('pay-inputs-wrap')); payToggle.className = 'pay-toggle full-field';
    const plan = card('06', '평면도', []); const tabs = document.querySelector('.fptab-bar');
    tabs.querySelectorAll('button').forEach((b, i) => b.textContent = i === 0 ? '평면도 없음' : '평면도 있음');
    plan.grid.append(tabs); tabs.classList.add('full-field');
    plan.grid.append(el('p', 'field-help full-field', '평면도 있음을 선택하면 미리보기에서 이미지를 첨부할 수 있습니다.'));
  }
  const reset = el('button', 'reset-button', '초기화'); reset.type = 'button'; stack.append(reset);
  oldInput.remove();
  originalInputs.forEach(input => {
    if (!['checkbox', 'radio', 'file'].includes(input.type)) {
      const label = input.closest('.ig')?.querySelector('label');
      const text = (label?.textContent || input.id).replace(/\s+/g, ' ').trim();
      input.setAttribute('aria-label', text + (input.id.endsWith('-py') ? ' 평' : input.id.endsWith('-m2') ? ' 제곱미터' : ''));
      if (label && !label.querySelector('input')) label.htmlFor = input.id;
      if (input.type === 'number' || /price|deposit|rent|vat-amt/.test(input.id)) input.inputMode = 'decimal';
    }
  });
  document.querySelectorAll('.unit').forEach(n => { if (n.textContent === 'm²') n.textContent = '㎡'; });
  const summary = el('div', 'yield-summary no-print'); summary.setAttribute('aria-label', '수익률 요약');
  ['O', 'X'].forEach((type, i) => { const box = el('section', 'yield-card card'); box.innerHTML = '<h2>대출 ' + type + ' 수익률</h2><div class="yield-value" id="summary-y' + i + '">—</div><dl><div><dt>실투자금</dt><dd id="summary-inv' + i + '">—</dd></div><div><dt>월수익</dt><dd id="summary-pm' + i + '">—</dd></div></dl>'; summary.append(box); });
  output.prepend(summary);
  const bar = output.querySelector('.out-bar'); bar.className = 'preview-heading no-print'; bar.replaceChildren(el('h2', '', 'A4 견적서 미리보기'), el('span', '', '인쇄와 같은 모양'));
  const pane = output.querySelector('.est-pane'); const ph = byId('ph-' + mode); ph.replaceChildren(el('span', 'empty-mark', '견적서 미리보기'), el('p', '', (presale ? '원분양가를' : '매매가격을') + ' 입력하면 견적서가 표시됩니다.'));
  const print = el('button', 'print-button no-print', '인쇄하기'); print.type = 'button'; print.disabled = true; print.addEventListener('click', () => window.print()); output.append(print, el('p', 'print-help no-print', 'A4 · 여백 15mm · 브라우저 머리글/바닥글 해제 권장'));
  let floorPlan = presale ? byId('fp-area') : null;
  function syncPreviewScale() { const doc = pane.querySelector('.est-doc'); if (!doc) return; const natural = 210 * 96 / 25.4; const scale = Math.min(1, Math.max(.2, (pane.clientWidth - 2) / natural)); doc.style.setProperty('--preview-scale', scale); }
  new ResizeObserver(syncPreviewScale).observe(pane);
  function setSummary(d) {
    [0, 1].forEach(i => { const suffix = i ? 'N' : 'L'; const value = byId('summary-y' + i); value.textContent = d ? d['y' + suffix].toFixed(2) + '%' : '—'; value.classList.toggle('negative', !!d && d['y' + suffix] < 0); byId('summary-inv' + i).textContent = d ? money(d['inv' + suffix]) : '—'; byId('summary-pm' + i).textContent = d ? money(d['pm' + suffix]) : '—'; byId('summary-pm' + i).classList.toggle('negative', !!d && d['pm' + suffix] < 0); });
  }
  const renderName = presale ? 'renderPresale' : 'renderSale'; const originalRender = window[renderName];
  window[renderName] = function (d) {
    if (!((presale ? d.oprice : d.price) > 0)) { byId('res-' + mode).style.display = 'none'; ph.style.display = ''; setSummary(null); print.disabled = true; delete window.quoteUiLastData; return; }
    if (floorPlan) floorPlan.remove();
    originalRender(d);
    window.quoteUiLastData = JSON.parse(JSON.stringify(d));
    const doc = pane.querySelector('.est-doc'); doc.classList.toggle('presale-document', presale);
    doc.setAttribute('aria-label', presale ? '수익률 상가 분양 견적서' : '수익률 상가 매매 견적서');
    const banner = doc.querySelector('.est-banner'); const date = banner.querySelector('.est-date');
    banner.replaceChildren(el('div', 'document-kicker', '하이탑부동산 · COMMERCIAL PROPERTY'), el('h2', '', presale ? '수익률 상가 분양 견적서' : '수익률 상가 매매 견적서'), date);
    const table = doc.querySelector('.est-tbl');
    table.querySelectorAll('.dash').forEach(n => n.textContent = '해당없음');
    table.querySelectorAll('.sec td').forEach(n => n.textContent = n.textContent.replace(/[▪\s\u00a0]/g, ''));
    const yieldRow = table.querySelector('.yld'); yieldRow.remove();
    const rows = Array.from(table.tBodies[0].rows); const analysis = rows.find(row => row.classList.contains('sec') && row.textContent.includes('수익'));
    const section = el('tr', 'sec'); const cell = el('td', '', '필요자금'); cell.colSpan = 3; section.append(cell);
    const tax = el('tr'); tax.innerHTML = '<td class="lbl">취등록세 (4.6%)</td><td class="c-loan">' + money(d.acqtax) + '</td><td class="c-no">' + money(d.acqtax) + '</td>';
    const funds = el('tr', 'funds-row'); funds.innerHTML = '<td class="lbl">필요자금 합계</td><td class="c-loan">' + money(d.invL + d.acqtax) + '</td><td class="c-no">' + money(d.invN + d.acqtax) + '</td>';
    table.tBodies[0].insertBefore(section, analysis); table.tBodies[0].insertBefore(tax, analysis); table.tBodies[0].insertBefore(funds, analysis);
    const slot = el('div', 'table-slot'); table.before(slot); slot.append(table);
    const yields = el('div', 'document-yields');
    ['L', 'N'].forEach((suffix, i) => { const box = el('div', 'document-yield'); box.append(el('span', '', '대출 ' + (i ? 'X' : 'O') + ' 수익률'), el('strong', d['y' + suffix] < 0 ? 'negative' : '', d['y' + suffix].toFixed(2) + '%')); yields.append(box); });
    const note = doc.querySelector('.ref-note'); note.textContent = '※ 필요자금은 취등록세 포함, 수익률의 실투자금은 취등록세 제외 기준입니다. 세금은 실제 조건에 따라 달라질 수 있습니다.';
    note.before(yields);
    if (floorPlan) { yields.before(floorPlan); doc.classList.toggle('with-floorplan', floorPlan.style.display !== 'none'); }
    const payHead = doc.querySelector('.pay-sec-head td'); if (payHead) { payHead.textContent = '납부 일정표 · ' + (d.basis === 'ori' ? '원분양가 기준' : '할인가 기준'); }
    doc.querySelector('.est-foot').replaceChildren(document.createTextNode('하이탑부동산  T.031-949-8969'));
    doc.querySelector('.est-base').remove();
    setSummary(d); print.disabled = false; syncPreviewScale();
  };
  const calculate = presale ? window.calculatePresale : window.calculateSale;
  function refresh() {
    const price = byId(presale ? 'p-oprice' : 'i-price').value.replace(/,/g, '');
    if (!(Number(price) > 0)) { byId('res-' + mode).style.display = 'none'; ph.style.display = ''; setSummary(null); print.disabled = true; delete window.quoteUiLastData; return; }
    calculate();
  }
  // Bubbling runs after the original currency formatting, area conversion and discount/VAT handlers.
  stack.addEventListener('input', refresh); stack.addEventListener('change', refresh);
  if (presale) document.querySelectorAll('.fptab-btn').forEach(b => b.addEventListener('click', refresh));
  reset.addEventListener('click', function () {
    defaults.forEach(({ n, value, checked }) => { if (n.type === 'file') n.value = ''; else { n.value = value; n.checked = checked; } });
    if (presale) { window.toggleDisc(byId('chk-disc')); window.switchVatMode('pct'); window.togglePay(byId('chk-pay')); byId('mid2-wrap').style.display = 'none'; window.resetFloorPlan(); window.switchFpTab('none', document.querySelector('.fptab-btn')); byId('p-advanced').classList.remove('open'); byId('adv-toggle-btn').classList.remove('open'); byId('adv-toggle-btn').setAttribute('aria-expanded', 'false'); }
    document.querySelectorAll('.amt-hint').forEach(n => n.textContent = ''); refresh();
  });
  refresh();
  document.documentElement.dataset.quoteUi = '20261210';
})();
