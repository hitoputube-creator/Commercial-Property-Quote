/* 2026-12-12 소장님 요청: 견적서 사이트는 하이탑·케이탑 매물관리에 로그인한 사람만 사용.
 * 매물관리(haitop-realty-system)와 같은 주소(hitoputube-creator.github.io)라서 그 로그인 정보를 그대로 확인합니다.
 * 새 계정·로그인 방식 없음. 로그인 정보를 읽기만 하고 바꾸지 않습니다. */
(function () {
  'use strict';
  var OFFICES = {
    hitop: { url: 'https://xaxbkdnrzsghsabkdvzj.supabase.co', key: 'sb_publishable_gqNFRMHb6yYKvqFnQurPKQ_7gGhURVd', storage: 'sb-xaxbkdnrzsghsabkdvzj-auth-token' },
    ktop: { url: 'https://enefadyhmhfphtochlku.supabase.co', key: 'sb_publishable__8Ru0l0wfQo8e5Ljq1ZQ7Q_LYtCAP-p', storage: 'sb-enefadyhmhfphtochlku-auth-token' }
  };
  var LOGIN_URL = 'https://hitoputube-creator.github.io/haitop-realty-system/login.html';
  var root = document.documentElement;
  root.classList.add('qg-checking');
  var css = document.createElement('style');
  css.textContent = 'html.qg-checking body{visibility:hidden!important}html.qg-locked body>*:not(#qg-lock){display:none!important}'
    + 'html.qg-locked body{visibility:visible!important;overflow:hidden!important}'
    + '#qg-lock{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:#F6F7F3;font-family:Pretendard,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#17302B}'
    + '#qg-lock .qg-card{width:min(420px,100%);background:#fff;border:1px solid #E2E5DF;border-radius:16px;box-shadow:0 10px 30px rgba(23,48,43,.12);overflow:hidden;text-align:center}'
    + '#qg-lock .qg-head{background:#17302B;color:#fff;padding:22px 20px}'
    + '#qg-lock .qg-head small{display:block;font-size:12px;opacity:.8;margin-bottom:4px}'
    + '#qg-lock .qg-head strong{font-size:20px;font-weight:800}'
    + '#qg-lock .qg-body{padding:22px 22px 24px;font-size:15px;line-height:1.6}'
    + '#qg-lock .qg-body p{margin:0 0 16px}'
    + '#qg-lock .qg-btns{display:flex;flex-direction:column;gap:8px}'
    + '#qg-lock a,#qg-lock button{display:block;padding:12px;border-radius:10px;font:inherit;font-weight:700;text-decoration:none;cursor:pointer;border:0}'
    + '#qg-lock a{background:#0F7B5C;color:#fff}'
    + '#qg-lock button{background:#EEF2EF;color:#17302B}'
    + '#qg-lock .qg-foot{margin-top:16px;font-size:12px;color:#6B7280}';
  (document.head || root).appendChild(css);

  function read(office) {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(OFFICES[office].storage) || 'null'); } catch (_) { s = null; }
    if (s && s.currentSession) s = s.currentSession;
    if (!s || !s.access_token) return null;
    return { office: office, token: s.access_token, refresh: !!s.refresh_token, live: !s.expires_at || s.expires_at - Math.floor(Date.now() / 1000) > 30 };
  }
  function unlock() { root.classList.remove('qg-checking', 'qg-locked'); var n = document.getElementById('qg-lock'); if (n) n.remove(); }
  function lock() {
    var show = function () {
      if (document.getElementById('qg-lock')) return;
      var kt = new URLSearchParams(location.search).get('office') === 'ktop';
      var box = document.createElement('div');
      box.id = 'qg-lock';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.innerHTML = '<div class="qg-card"><div class="qg-head"><small>' + (kt ? '케이탑부동산' : '하이탑부동산') + '</small><strong>상가 수익률 견적서</strong></div>'
        + '<div class="qg-body"><p>' + (kt ? '케이탑' : '하이탑·케이탑') + ' 전용 화면입니다.<br>매물관리에 로그인한 뒤 이 화면을 새로고침해 주세요.</p>'
        + '<div class="qg-btns"><a href="' + LOGIN_URL + (kt ? '?office=ktop' : '') + '">매물관리 로그인</a><button type="button">새로고침</button></div>'
        + '<div class="qg-foot">문의 ' + (kt ? '케이탑부동산 031-943-8000' : '하이탑부동산 031-949-8969') + '</div></div></div>';
      box.querySelector('button').addEventListener('click', function () { location.reload(); });
      document.body.appendChild(box);
      root.classList.remove('qg-checking');
      root.classList.add('qg-locked');
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show, { once: true });
  }
  function check(s) {
    var o = OFFICES[s.office];
    return fetch(o.url + '/auth/v1/user', { headers: { apikey: o.key, Authorization: 'Bearer ' + s.token } })
      .then(function (r) { return r.ok ? true : (r.status === 401 || r.status === 403 ? false : null); })
      .catch(function () { return null; });
  }

  var sessions = ['hitop', 'ktop'].map(read).filter(Boolean);
  if (!sessions.length) { lock(); return; }
  var live = sessions.filter(function (s) { return s.live; });
  // 로그인 시간이 지난 세션도 다시 열 수 있는 로그인이면 통과(매물관리를 열면 자동으로 이어짐).
  if (!live.length) { if (sessions.some(function (s) { return s.refresh; })) unlock(); else lock(); return; }
  // 살아 있는 로그인은 서버에서 한 번 확인. 인터넷 문제로 확인을 못 하면 소장님 사용이 끊기지 않게 통과.
  Promise.all(live.map(check)).then(function (res) {
    if (res.some(function (v) { return v === true || v === null; })) unlock();
    else if (sessions.some(function (s) { return !s.live && s.refresh; })) unlock();
    else lock();
  });
})();
