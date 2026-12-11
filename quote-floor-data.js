/* QuoteFloorData: 견적서 <-> 하이탑/케이탑 상가자료 연결. 새 테이블 없음, 기존 숫자 데이터는 읽기만 합니다.
 * 읽기: 사무소 Supabase (로그인 사용자 권한). 쓰기: 확인 후 통로를 통한 도면 편집 및 새 호실 추가, 층별 호실 강조 설정(highlight_style) 한 칸만. */
(function () {
'use strict';
if (window.QuoteFloorData) return;
const GATEWAY = 'https://script.google.com/macros/s/AKfycbyxbxcP8jKPwqep6nr3HQ8cM4SJ0PrwarerE3tKSvo6fg9OptBwVBh0lradOPwpRQ5lGA/exec';
const OFFICES = {
  hitop: { label: '하이탑부동산', url: 'https://xaxbkdnrzsghsabkdvzj.supabase.co', key: 'sb_publishable_gqNFRMHb6yYKvqFnQurPKQ_7gGhURVd', storage: 'sb-xaxbkdnrzsghsabkdvzj-auth-token' },
  ktop: { label: '케이탑부동산', url: 'https://enefadyhmhfphtochlku.supabase.co', key: 'sb_publishable__8Ru0l0wfQo8e5Ljq1ZQ7Q_LYtCAP-p', storage: 'sb-enefadyhmhfphtochlku-auth-token' }
};
const cache = { quoteSessionId: crypto.randomUUID(), office: '', bindings: {}, resources: [], floors: [], records: new Map() };
const num = v => { if (v === null || v === undefined || String(v).trim() === '') return null; const s = String(v).replace(/,/g, '').trim(); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
const positive = (...vs) => vs.map(num).find(v => v !== null && v > 0) ?? null;
const first = (...vs) => vs.map(num).find(v => v !== null) ?? null;
// 상가자료 unit-guide-print.js의 won()과 같은 규칙: 100만 이상이면 원 단위 값으로 보고, 아니면 만원 단위 값으로 보고 원으로 바꿉니다.
function won(val) { const n0 = num(val); if (n0 === null) return null; let n = n0; if (n >= 1000000) n = n / 10000; return Math.round(n * 10000); }

function readSession(office) {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(OFFICES[office].storage) || 'null'); } catch (_) {}
  const token = s && (s.access_token || (s.currentSession && s.currentSession.access_token));
  const exp = s && (s.expires_at || (s.currentSession && s.currentSession.expires_at));
  if (!token) return null;
  if (exp && exp - Math.floor(Date.now() / 1000) < 30) return { expired: true };
  return { token };
}
function pickOffice() {
  const asked = new URLSearchParams(location.search).get('office');
  let saved = ''; try { saved = sessionStorage.getItem('realty_selected_office') || ''; } catch (_) {}
  if (asked && !OFFICES[asked]) throw new Error('등록할 사무소를 확인할 수 없습니다.');
  const selected = asked || (OFFICES[saved] ? saved : '');
  const active = ['hitop','ktop'].filter(o => readSession(o)?.token);
  if (!selected && active.length > 1) throw new Error('두 사무소에 로그인되어 있습니다. ?office=hitop 또는 ?office=ktop 화면에서 사무소를 선택해 주세요.');
  const order = selected ? [selected] : active.length ? active : ['hitop','ktop'];
  let expired = false;
  for (const o of order) { const s = readSession(o); if (s && s.token) return { office: o, token: s.token }; if (s && s.expired) expired = true; }
  throw new Error(expired ? '로그인 시간이 지났습니다. 상가자료(매물관리) 화면을 한 번 열어 새로고침한 뒤 다시 눌러 주세요.' : '상가자료 로그인이 필요합니다. 매물관리에 로그인한 뒤 다시 눌러 주세요.');
}
function token() { const s = readSession(cache.office); if (!s || !s.token) throw new Error('로그인 시간이 지났습니다. 상가자료(매물관리)를 한 번 열어 새로고침한 뒤 다시 시도해 주세요.'); return s.token; }
async function rest(path) {
  const o = OFFICES[cache.office];
  const r = await fetch(o.url + '/rest/v1/' + path, { headers: { apikey: o.key, Authorization: 'Bearer ' + token() } });
  if (!r.ok) throw new Error('자료를 불러오지 못했습니다 (' + r.status + ')');
  return r.json();
}
async function gateway(action, payload) {
  const r = await fetch(GATEWAY, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, office: cache.office, accessToken: token() }, payload || {})) });
  const j = await r.json().catch(() => null);
  if (!j || !j.ok) {
    const code = j && j.code;
    const msg = { CONFLICT: '다른 곳에서 먼저 바뀐 값이 있습니다. 화면을 새로고침해 다시 시도해 주세요.', UNAUTHENTICATED: '로그인 시간이 지났습니다. 상가자료를 한 번 열어 새로고침한 뒤 다시 시도해 주세요.', FORBIDDEN: '이 사무소 직원 확인에 실패했습니다.', TOO_LARGE: '이미지가 너무 큽니다.', THUMBNAIL_NOT_READY: '도면 준비 중입니다. 잠시 후 다시 눌러 주세요.' }[code];
    const error = new Error(msg || (j && j.error) || '도면 통로 오류');
    error.code = code; ['resourceId','recordId','room','floor'].forEach(k => { if (j && j[k]) error[k] = j[k]; });
    throw error;
  }
  return j;
}
const isDrive = url => /^https:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?)/i.test(String(url || ''));
// 구분은 자료실 분류(자료 ID에 붙은 분류)로 정합니다. 이름만 보고 정하지 않습니다.
function kindOf(category, room) {
  if (room === 'commercial' || /상가/.test(String(category || ''))) return '상가';
  if (/오피스텔/.test(String(category || ''))) return '오피스텔';
  return '기타';
}
function floorKeys(label) {
  const s = String(label || '').trim();
  const b = s.match(/(?:지하|[Bb])\s*(\d+)/); if (b) return ['B' + b[1]];
  const r = s.match(/(\d+)\s*[~～\-]\s*(\d+)/);
  if (r) { const a = Number(r[1]), z = Number(r[2]); if (z >= a && z - a <= 30) return Array.from({ length: z - a + 1 }, (_, i) => String(a + i)); }
  const one = s.match(/(\d+)/); return one ? [one[1]] : [];
}
function roomFloor(unit) {
  const s = String(unit && unit['호수'] || '').trim();
  const b = s.match(/^[Bb](\d+)/); if (b) return 'B' + Math.floor(Number(b[1]) / 100 || Number(b[1]));
  const n = s.match(/^(\d+)/); const v = n ? Number(n[1]) : 0;
  if (v >= 100) return String(Math.floor(v / 100));
  const f = unit && unit['층'] != null ? floorKeys(String(unit['층'])) : []; if (f.length) return f[0];
  return n ? String(v) : '';
}
function values(unit, mode) {
  const u = unit || {}, src = [];
  const used = (name, val) => { if (val !== null && val !== undefined && val !== '') src.push(name); };
  const stateText = ['분양중', '분양완료'].includes(u['분양상태']) ? u['분양상태'] : (positive(u['현_매매가격'], u['매매가격']) !== null ? '분양완료' : positive(u['분양금액']) !== null ? '분양중' : '분양완료');
  let price = null, deposit = null, rent = null;
  if (mode === 'presale') {
    price = positive(u['분양금액']); used('분양금액', price);
    deposit = num(u['보증금']); used('보증금', deposit);
    rent = num(u['월차임']); used('월차임', rent);
  } else {
    const p = positive(u['현_매매가격']) !== null ? ['현_매매가격', positive(u['현_매매가격'])] : positive(u['매매가격']) !== null ? ['매매가격', positive(u['매매가격'])] : stateText === '분양중' && positive(u['분양금액']) !== null ? ['분양금액', positive(u['분양금액'])] : [null, null];
    price = p[1]; if (p[0]) src.push(p[0]);
    const d = first(u['현_보증금']) !== null ? ['현_보증금', first(u['현_보증금'])] : first(u['보증금']) !== null ? ['보증금', first(u['보증금'])] : [null, null];
    const m = first(u['현_월세']) !== null ? ['현_월세', first(u['현_월세'])] : first(u['월차임']) !== null ? ['월차임', first(u['월차임'])] : [null, null];
    deposit = d[1]; if (d[0]) src.push(d[0]); rent = m[1]; if (m[0]) src.push(m[0]);
  }
  return {
    room: String(u['호수'] || '').trim(), biz: String(u['현업종'] || '').trim(),
    price: won(price), deposit: won(deposit), rent: won(rent),
    supplyM2: num(u['분양_m2']), supplyPy: num(u['분양_평']), exclusiveM2: num(u['전용_m2']), exclusivePy: num(u['전용_평']),
    sources: src
  };
}
function normalizeFloor(f) {
  const out = Object.assign({}, f);
  out.floor_label = f.floor_number; out.name = f.file_name; out.masks = f.print_masks == null ? [] : f.print_masks;
  return out;
}
async function connect() {
  const pick = pickOffice();
  cache.office = pick.office;
  const [b, floors, resources, categories] = await Promise.all([
    gateway('bindings'),
    rest('building_floors?select=*&limit=2000'),
    rest('drive_resources?select=id,name,category&limit=3000'),
    rest('drive_resource_categories?select=name,room&limit=1000')
  ]);
  cache.bindings = b.bindings || {};
  cache.floors = floors.map(normalizeFloor);
  const withFloors = new Set(floors.map(f => f.building_id));
  const recordIds = [...new Set(Object.values(cache.bindings))];
  cache.records = new Map();
  if (recordIds.length) {
    const rows = await rest('buildings?select=id,name,units&id=in.(' + recordIds.join(',') + ')');
    rows.forEach(r => cache.records.set(r.id, r));
  }
  const roomOf = {}; categories.forEach(c => { roomOf[c.name] = c.room; });
  cache.resources = resources.filter(r => withFloors.has(r.id) || !!cache.bindings[r.id]).map(r => {
    const rid = cache.bindings[r.id];
    const rec = rid ? cache.records.get(rid) : null, us = rec && Array.isArray(rec.units) ? rec.units : [];
    const mixed = us.some(u => u['구분'] === '상가') && us.some(u => u['구분'] !== '상가');
    return { id: r.id, name: r.name || '', category: r.category || '', kind: kindOf(r.category, roomOf[r.category]), office: OFFICES[cache.office].label, recordId: rid || null, mixed };
  }).sort((a, c) => a.name.localeCompare(c.name, 'ko'));
  return { office: cache.office, label: OFFICES[cache.office].label, resources: cache.resources };
}
async function select(resourceId, opts) {
  const resource = cache.resources.find(r => r.id === resourceId);
  if (!resource) throw new Error('이 사무소에서 볼 수 없는 건물입니다.');
  const record = resource.recordId ? cache.records.get(resource.recordId) : null;
  // 호실 숫자는 읽기 전용 복사본입니다. 견적서가 숫자를 수정/저장하지 않습니다.
  // 같은 건물 자료에 상가/오피스텔 호실이 함께 있으면 자료 구분에 맞는 호실만 보여 줍니다. 호실 번호(_index)는 원본 위치 그대로 유지합니다.
  const all = (record && Array.isArray(record.units) ? record.units : []).map((u, i) => Object.assign({}, u, { _index: i }));
  const mixed = all.some(u => u['구분'] === '상가');
  const units = (!mixed || (opts && opts.all)) ? all : all.filter(u => resource.kind === '상가' ? u['구분'] === '상가' : u['구분'] !== '상가');
  const floors = cache.floors.filter(f => f.building_id === resourceId);
  return { resource, record: record ? { id: record.id } : null, units, floors };
}
async function loadFloor(floor) {
  if (!floor) throw new Error('도면 정보가 없습니다.');
  if (/\.pdf(?:\?|$)/i.test(floor.cloudinary_url || floor.file_name || '')) throw new Error('PDF 도면은 견적서에서 바로 열 수 없습니다. 이미지 도면을 새로 올려 주세요.');
  const o = OFFICES[cache.office];
  if (String(floor.cloudinary_url || '').startsWith(o.url + '/storage/v1/object/authenticated/')) {
    // 비공개 저장소 도면: 로그인 권한으로 읽어 화면 안에서만 사용합니다(파일은 건드리지 않음).
    const res = await fetch(floor.cloudinary_url, { headers: { apikey: o.key, Authorization: 'Bearer ' + token() } });
    if (!res.ok) throw new Error('도면 이미지를 불러오지 못했습니다 (' + res.status + ')');
    const blob = await res.blob();
    const url = await new Promise((ok, fail) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => fail(new Error('도면 읽기 실패')); fr.readAsDataURL(blob); });
    return { url, clean: false, customerOf: (String(floor.file_name || '').match(/\[고객용:([^\]]+)\]/) || [])[1] || '' };
  }
  if (!isDrive(floor.cloudinary_url)) return { url: floor.cloudinary_url, clean: false, customerOf: (String(floor.file_name || '').match(/\[고객용:([^\]]+)\]/) || [])[1] || '' };
  const [img, meta] = await Promise.all([gateway('read', { floorId: floor.id }), gateway('meta', { floorIds: [floor.id] })]);
  const m = meta.floors && meta.floors[floor.id] || {};
  return { url: img.dataUrl, clean: !!m.clean, customerOf: m.customerOf || '' };
}
async function saveMasks(floor, masks) {
  if (!('print_masks' in floor)) throw new Error('이 사무소 DB에는 도면 가리기 저장 칸(print_masks)이 아직 없어 가리기를 저장할 수 없습니다. 호실 표시는 저장할 수 있습니다.');
  const expected = floor.print_masks === undefined ? null : floor.print_masks;
  const r = await gateway('saveMasks', { floorId: floor.id, expectedMasks: expected, masks });
  const next = Object.assign({}, floor, { print_masks: masks, masks });
  const cached = cache.floors.find(f => f.id === floor.id); if (cached) { cached.print_masks = masks; cached.masks = masks; }
  return { floor: next, backupId: r.backupId };
}
async function savePosition(p) {
  if (!p.record || !p.record.id) throw new Error('이 건물은 호실 자료와 연결되어 있지 않아 위치를 저장할 수 없습니다.');
  const r = await gateway('savePosition', { floorId: p.floor.id, recordId: p.record.id, unitIndex: p.unitIndex, floorKey: p.floorKey, expectedPosition: p.expectedPosition == null ? null : p.expectedPosition, position: p.position == null ? null : p.position });
  return { position: r.position, backupId: r.backupId };
}
async function setClean(floorId, clean) {
  const f = cache.floors.find(x => x.id === floorId);
  if (f && !isDrive(f.cloudinary_url)) return { clean: !!clean }; // 기존 도면은 이 화면에서만 표시합니다(기존 이미지는 건드리지 않음).
  const r = await gateway('setClean', { floorId, clean });
  return { clean: r.clean };
}
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2500 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.9));
  const buf = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return { data: btoa(bin), mimeType: 'image/jpeg' };
}
async function upload(p) {
  const img = await shrink(p.file);
  const r = await gateway('upload', { resourceId: p.resourceId || null, buildingName: p.buildingName, floorKey: p.floorKey, originalFloorId: p.customer ? p.originalFloorId : undefined, customer: !!p.customer, fileName: p.file.name, data: img.data, mimeType: img.mimeType, quoteSessionId: cache.quoteSessionId });
  const floor = normalizeFloor(r.floor); cache.floors.push(floor);
  if (r.resource) cache.resources.push({ id: r.resource.id, name: r.resource.name, kind: '기타', office: OFFICES[cache.office].label, recordId: null });
  return { floor, resource: r.resource ? { id: r.resource.id, name: r.resource.name } : undefined };
}

// Read-only preview. No table changes occur until registerUnit receives explicit approval.
async function registrationPreview(p) {
  if (!cache.office) await connect();
  return gateway('registrationPreview', { name: String(p.name || '').trim(), sourceFloorIds: p.sourceFloorIds || [], quoteSessionId: cache.quoteSessionId });
}
async function registerUnit(p) {
  if (p.approved !== true) throw new Error('확인창 승인이 필요합니다.');
  const ctx = window.QuoteFloorUI?.registrationContext?.() || {};
  const fields = Object.assign({}, p.fields, { mode: p.fields?.priceField === '분양금액' ? 'presale' : 'sale' });
  const payload = Object.assign({}, p, { fields, quoteSessionId: cache.quoteSessionId, floorId: ctx.floorId || null });
  if (!payload.sourceFloorIds?.length || !payload.floorId) { delete payload.masks; delete payload.position; payload.floorId = null; }
  return gateway('registerUnit', payload);
}
// 호실 강조 설정(층별). 이 한 칸(highlight_style)만 로그인 사용자 권한으로 직접 저장하며, 이미지·좌표·호실 숫자는 건드리지 않는다.
async function saveHighlightStyle(floor, style) {
  if (!floor || !floor.id) throw new Error('저장할 도면이 선택되어 있지 않습니다.');
  if (!('highlight_style' in floor)) throw new Error('이 사무소 DB에는 호실 강조 설정 칸이 아직 없어 저장할 수 없습니다.');
  const clean = { label: style && style.label === true, strength: ['border', 'light', 'medium'].includes(style && style.strength) ? style.strength : 'light' };
  const o = OFFICES[cache.office];
  const r = await fetch(o.url + '/rest/v1/building_floors?id=eq.' + encodeURIComponent(floor.id), { method: 'PATCH', headers: { apikey: o.key, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ highlight_style: clean }) });
  if (!r.ok) throw new Error('강조 설정을 저장하지 못했습니다 (' + r.status + ')');
  const rows = await r.json();
  if (!Array.isArray(rows) || rows.length !== 1 || JSON.stringify(rows[0].highlight_style) !== JSON.stringify(clean)) throw new Error('강조 설정 저장 결과를 확인하지 못했습니다.');
  const cached = cache.floors.find(f => f.id === floor.id); if (cached) cached.highlight_style = clean;
  return { highlight_style: clean };
}
window.QuoteFloorData = { saveHighlightStyle, registrationPreview, registerUnit, connect, select, loadFloor, saveMasks, savePosition, setClean, upload, floorKeys, roomFloor, values, _won: won };
})();
