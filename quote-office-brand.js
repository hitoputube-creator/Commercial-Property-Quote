/* 2026-12-12 소장님 요청: 케이탑 로그인으로 견적서를 쓰면 상호·전화번호를 케이탑으로.
 * 케이탑 상호·전화번호는 매물관리 인쇄물(unit-briefing-print.js 등)에 저장된 값과 같게 씁니다.
 * 하이탑 로그인(또는 두 사무소 모두 로그인)일 때는 아무것도 바꾸지 않습니다. */
(function () {
  'use strict';
  var KEYS = { hitop: 'sb-xaxbkdnrzsghsabkdvzj-auth-token', ktop: 'sb-enefadyhmhfphtochlku-auth-token' };
  var KTOP = { name: '케이탑부동산', phone: '031-943-8000', phoneDot: '031.943.8000' };
  function has(id) { try { return !!localStorage.getItem(KEYS[id]); } catch (_) { return false; } }
  var asked = ''; try { asked = new URLSearchParams(location.search).get('office') || sessionStorage.getItem('realty_selected_office') || ''; } catch (_) {}
  var office = asked === 'ktop' || asked === 'hitop' ? asked : (has('ktop') && !has('hitop') ? 'ktop' : 'hitop');
  window.QuoteOffice = office;
  if (office !== 'ktop') return;
  document.documentElement.dataset.quoteOffice = 'ktop';
  function swap(s) {
    return s.replace(/하이탑부동산(공인중개사사무소)?/g, KTOP.name).replace(/031-949-8969/g, KTOP.phone).replace(/031\.949\.8969/g, KTOP.phoneDot);
  }
  function fix(root) {
    if (!root) return;
    if (root.nodeType === 3) { var v = root.nodeValue, n = swap(v); if (n !== v) root.nodeValue = n; return; }
    if (root.nodeType !== 1 || root.id === 'qg-lock') return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), t;
    while ((t = w.nextNode())) { var a = t.nodeValue, b = swap(a); if (b !== a) t.nodeValue = b; }
    if (root.querySelectorAll) root.querySelectorAll('img.brand-logo,img[src*="hitop-logo"]').forEach(function (img) { img.hidden = true; img.style.display = 'none'; });
    if (root.querySelectorAll) root.querySelectorAll('[alt*="하이탑"],[aria-label*="하이탑"]').forEach(function (el) {
      ['alt', 'aria-label'].forEach(function (k) { var x = el.getAttribute(k); if (x) el.setAttribute(k, swap(x)); });
    });
  }
  function start() {
    document.title = swap(document.title);
    fix(document.body);
    new MutationObserver(function (recs) {
      recs.forEach(function (r) {
        if (r.type === 'characterData') fix(r.target);
        else r.addedNodes.forEach(fix);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
