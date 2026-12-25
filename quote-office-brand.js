/* 2026-12-12 소장님 요청: 케이탑 로그인으로 견적서를 쓰면 상호·전화번호를 케이탑으로.
 * 케이탑 상호·전화번호는 매물관리 인쇄물(unit-briefing-print.js 등)에 저장된 값과 같게 씁니다.
 * 주소에 ?office=ktop 이 있으면 두 사무소에 다 로그인돼 있어도 케이탑으로 나옵니다 (2026-12-24, 매물관리 '견적서' 메뉴가 붙여 줌).
 * 사무소 표시 없이 하이탑 로그인(또는 두 사무소 모두 로그인)일 때는 아무것도 바꾸지 않습니다. */
(function () {
  'use strict';
  var KEYS = { hitop: 'sb-xaxbkdnrzsghsabkdvzj-auth-token', ktop: 'sb-enefadyhmhfphtochlku-auth-token' };
  var KTOP = { name: '케이탑부동산', phone: '031-943-8000', phoneDot: '031.943.8000', rep: '주세진', addr: '경기 파주시 양지로 112, 초롱꽃마을 11단지 단지내상가 108호', reg: '41480-2024-00005' };
  function has(id) { try { return !!localStorage.getItem(KEYS[id]); } catch (_) { return false; } }
  var asked = ''; try { asked = new URLSearchParams(location.search).get('office') || sessionStorage.getItem('realty_selected_office') || ''; } catch (_) {}
  var office = asked === 'ktop' || asked === 'hitop' ? asked : (has('ktop') && !has('hitop') ? 'ktop' : 'hitop');
  window.QuoteOffice = office;
  if (office !== 'ktop') return;
  document.documentElement.dataset.quoteOffice = 'ktop';
  function swap(s) {
    return s.replace(/하이탑부동산공인중개사사무소/g, '케이탑부동산 공인중개사사무소').replace(/하이탑부동산/g, KTOP.name).replace(/031-949-8969/g, KTOP.phone).replace(/031\.949\.8969/g, KTOP.phoneDot)
      .replace(/주현희/g, KTOP.rep).replace(/경기도 파주시 책향기로 830, 1층/g, KTOP.addr).replace(/41480-2016-00026/g, KTOP.reg)
      .replace(/파주·운정 상가·공장·토지 전문/g, '파주·운정 부동산 중개')
      // 케이탑 값이 없는 항목은 하이탑 것이 찍히지 않게 지운다.
      .replace(/305-48-62183/g, '527-75-00406').replace(/newpajucity@naver\.com/g, 'k-top2@naver.com').replace(/FAX 031-944-1108/g, '')
      .replace(/하이탑빌딩/g, '케이탑빌딩');
  }
  function fix(root) {
    if (!root) return;
    if (root.nodeType === 3) { var v = root.nodeValue, n = swap(v); if (n !== v) root.nodeValue = n; return; }
    if (root.nodeType !== 1 || root.id === 'qg-lock') return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), t;
    while ((t = w.nextNode())) { var a = t.nodeValue, b = swap(a); if (b !== a) t.nodeValue = b; }
    if (root.querySelectorAll) root.querySelectorAll('img.brand-logo,img[src*="hitop-logo"]').forEach(function (img) { if (img.dataset.ktop) return; img.dataset.ktop = '1'; img.src = './ktop-logo.png';  });
    // 매매 ↔ 분양 탭을 오가도 케이탑으로 유지
    if (root.querySelectorAll) root.querySelectorAll('a[href="./index.html"],a[href="./presale-estimate.html"]').forEach(function (a) { a.setAttribute('href', a.getAttribute('href') + '?office=ktop'); });
    if (root.querySelectorAll) root.querySelectorAll('input[placeholder*="하이탑"]').forEach(function (i) { i.placeholder = swap(i.placeholder); });
    if (root.querySelectorAll) root.querySelectorAll('[alt*="하이탑"],[aria-label*="하이탑"]').forEach(function (el) {
      ['alt', 'aria-label'].forEach(function (k) { var x = el.getAttribute(k); if (x) el.setAttribute(k, swap(x)); });
    });
  }
  // 상단 전화번호 앞에 케이탑 업무센터로 돌아가는 버튼
  function addWorkLink() {
    var tel = document.querySelector('.site-header .header-tel');
    if (!tel || tel.querySelector('a')) return;
    var a = document.createElement('a');
    a.href = 'https://hitoputube-creator.github.io/hitop-ai-workcenter/ktop.html'; a.textContent = '업무센터';
    a.style.cssText = 'display:inline-block;margin-right:12px;padding:6px 11px;border:1px solid rgba(255,255,255,.4);border-radius:6px;color:#fff;font-size:12px;font-weight:600;line-height:1.2;letter-spacing:0;text-decoration:none;white-space:nowrap';
    tel.prepend(a);
  }
  // 케이탑 공통 아래 메뉴 줄 (매물관리·업무일지·업무센터와 같은 파일)
  function addBottomNav() {
    var s = document.createElement('script');
    s.src = 'https://hitoputube-creator.github.io/hitop-ai-workcenter/hitop-nav.js?v=20261225-ktop1'; s.defer = true;
    document.head.appendChild(s);
  }
  function start() {
    addBottomNav();
    document.title = swap(document.title);
    fix(document.body);
    addWorkLink();
    new MutationObserver(function (recs) {
      recs.forEach(function (r) {
        if (r.type === 'characterData') fix(r.target);
        else r.addedNodes.forEach(fix);
      });
      addWorkLink();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
