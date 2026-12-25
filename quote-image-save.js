/* 2026-12-12 소장님 요청: 문자·카톡으로 보낼 수 있게 견적서를 페이지별 이미지(PNG)로 저장.
 * 화면의 A4 미리보기(견적서 1쪽, 평면도 2쪽)를 그대로 A4 크기로 찍습니다. 견적서 내용·디자인·인쇄 설정은 건드리지 않습니다. */
(function () {
  'use strict';
  var LIB = './vendor/html-to-image.min.js?v=1.11.11';
  var A4W = Math.round(210 * 96 / 25.4), A4H = Math.round(296.5 * 96 / 25.4);
  var libLoading = null, ready = null, readyLabel = '', baseLabel = '이미지로 저장 (문자·카톡용)';
  function loadLib() {
    if (window.htmlToImage) return Promise.resolve(window.htmlToImage);
    if (libLoading) return libLoading;
    libLoading = new Promise(function (ok, fail) {
      var s = document.createElement('script'); s.src = LIB;
      s.onload = function () { window.htmlToImage ? ok(window.htmlToImage) : fail(new Error('이미지 도구를 불러오지 못했습니다.')); };
      s.onerror = function () { libLoading = null; fail(new Error('이미지 도구를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.')); };
      document.head.appendChild(s);
    });
    return libLoading;
  }
  function clean(s) { return String(s || '').replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function baseName(doc) {
    var loc = clean(doc.querySelector('.qf-location-line') && doc.querySelector('.qf-location-line').textContent).replace(/ · /g, '_');
    var title = clean(doc.querySelector('.brief-title') && (doc.querySelector('.brief-title').textContent));
    var room = (title.match(/^([^\s]+호)/) || [])[1] || '';
    var parts = [loc.split('_')[0], room, '견적서'].filter(Boolean);
    return parts.join('_').replace(/\s+/g, '') || '견적서';
  }
  function pages() {
    var list = [];
    var doc = document.querySelector('.est-doc');
    if (doc) list.push({ node: doc, label: '1쪽' });
    var plan = document.getElementById('qf-print-page');
    if (plan && !plan.hidden && getComputedStyle(plan).display !== 'none') list.push({ node: plan, label: '2쪽_평면도' });
    return list;
  }
  function blobOf(canvas) { return new Promise(function (ok, fail) { canvas.toBlob(function (b) { b ? ok(b) : fail(new Error('이미지 만들기 실패')); }, 'image/png'); }); }
  async function capture(lib, node, fontCSS) {
    var opts = {
      width: A4W, height: A4H, pixelRatio: 2, cacheBust: false, fontEmbedCSS: fontCSS,
      style: { zoom: '1', margin: '0', transform: 'none', boxShadow: 'none', outline: 'none', border: '0', width: A4W + 'px', height: A4H + 'px' },
      filter: function (n) { return !(n.classList && (n.classList.contains('no-print') || n.id === 'qg-lock')); }
    };
    // 사파리(아이폰)는 첫 번째 그림에서 이미지가 빠지는 경우가 있어 한 번 더 그립니다.
    if (/iP(hone|ad|od)|Safari/.test(navigator.userAgent) && !/Chrome|CriOS|Android/.test(navigator.userAgent)) { try { await lib.toCanvas(node, opts); } catch (_) {} }
    return lib.toCanvas(node, opts);
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }
  async function saveImages(btn) {
    if (typeof window.QuoteFloorRefresh === 'function') { try { window.QuoteFloorRefresh(); } catch (_) {} }
    var list = pages();
    if (!list.length) { alert('저장할 견적서가 없습니다.'); return; }
    var label = baseLabel;
    btn.disabled = true; btn.lastChild.nodeValue = '이미지 만드는 중…';
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      // 평면도 업종 표시(박스/번호표)를 지금 화면 기준으로 다시 맞춘 뒤 찍습니다.
      if (typeof window.QuoteFloorRefresh === 'function') { try { window.QuoteFloorRefresh(); } catch (_) {} }
      var lib = await loadLib();
      var fontCSS = '';
      try { fontCSS = await lib.getFontEmbedCSS(list[0].node); } catch (_) { fontCSS = ''; }
      var name = baseName(list[0].node), files = [];
      for (var i = 0; i < list.length; i++) {
        var node = list[i].node, prevZoom = node.style.getPropertyValue('zoom'), prevPri = node.style.getPropertyPriority('zoom');
        // 화면 미리보기 축소(zoom)를 잠깐 풀어 실제 A4 크기로 찍고 바로 되돌립니다.
        node.style.setProperty('zoom', '1', 'important');
        await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });
        var canvas;
        try { canvas = await capture(lib, node, fontCSS); }
        finally { if (prevZoom) node.style.setProperty('zoom', prevZoom, prevPri); else node.style.removeProperty('zoom'); }
        var blob = await blobOf(canvas);
        files.push(new File([blob], name + '_' + list[i].label + '.png', { type: 'image/png' }));
      }
      var mobile = window.matchMedia && matchMedia('(pointer:coarse)').matches;
      if (mobile && navigator.canShare && navigator.canShare({ files: files })) {
        try { await navigator.share({ files: files, title: name }); return; }
        catch (e) {
          if (e && e.name === 'AbortError') return;
          // 만드는 데 시간이 걸려 휴대폰이 공유창을 막은 경우: 한 번 더 누르면 바로 공유창이 열리게 준비해 둡니다.
          if (e && e.name === 'NotAllowedError') { ready = { files: files, title: name }; readyLabel = '이미지 준비 완료 · 눌러서 보내기/저장'; return; }
        }
      }
      for (var j = 0; j < files.length; j++) { download(files[j], files[j].name); if (j < files.length - 1) await new Promise(function (r) { setTimeout(r, 600); }); }
    } catch (e) {
      alert('이미지 저장에 실패했습니다. ' + (e && e.message ? e.message : '') + '\n인쇄하기에서 PDF로 저장해 주세요.');
    } finally {
      btn.disabled = false; btn.lastChild.nodeValue = readyLabel || label; readyLabel = '';
    }
  }
  function mount() {
    var print = document.querySelector('.print-button');
    if (!print || document.querySelector('.image-save-button')) return !!print;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'image-save-button no-print';
    btn.setAttribute('aria-label', '견적서를 페이지별 이미지로 저장');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>';
    btn.appendChild(document.createTextNode(baseLabel));
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      if (window.QuotePrintGuide && window.QuotePrintGuide()) return;
      if (ready) {
        var r = ready; ready = null; btn.lastChild.nodeValue = baseLabel;
        navigator.share(r).catch(function (e) { if (!e || e.name !== 'AbortError') r.files.forEach(function (f) { download(f, f.name); }); });
        return;
      }
      saveImages(btn);
    });
    // 견적 내용이 바뀌면 준비해 둔 이미지는 버립니다.
    document.addEventListener('input', function () { if (ready) { ready = null; btn.lastChild.nodeValue = baseLabel; } }, true);
    var sync = function () { btn.setAttribute('aria-disabled', print.getAttribute('aria-disabled') || 'false'); };
    new MutationObserver(sync).observe(print, { attributes: true, attributeFilter: ['aria-disabled'] }); sync();
    print.insertAdjacentElement('afterend', btn);
    var st = document.createElement('style');
    st.textContent = '.image-save-button{display:flex;justify-content:center;align-items:center;gap:8px;width:100%;height:44px;margin-top:8px;color:#17302B;background:#fff;border:1.5px solid #17302B;border-radius:9px;font:inherit;font-size:14px;font-weight:750;cursor:pointer;transition:background .15s}'
      + '.image-save-button svg{width:18px;height:18px;flex:none}'
      + '.image-save-button:not(:disabled):not([aria-disabled="true"]):hover{background:#EEF2EF}'
      + '.image-save-button:disabled,.image-save-button[aria-disabled="true"]{opacity:.45;cursor:not-allowed}'
      + '@media print{.image-save-button{display:none!important}}';
    document.head.appendChild(st);
    return true;
  }
  function start() { if (mount()) return; var tries = 0, t = setInterval(function () { if (mount() || ++tries > 40) clearInterval(t); }, 250); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
