/* Explicit, opt-in registration UI. Load after quote-floor-ui.js and quote-register.css.
 * Only registerUnit() writes data, after form validation and native confirmation.
 * No storage clients, quote input mutation, polling, or automatic registration. */
(function () {
'use strict';
if (window.QuoteRegistrationUI) return;
const text = value => String(value ?? '');
const copy = value => value == null ? value : JSON.parse(JSON.stringify(value));
const node = (tag, cls, label) => { const n = document.createElement(tag); if (cls) n.className = cls; if (label !== undefined) n.textContent = label; return n; };
const button = (label, primary) => { const n = node('button', 'qf-button' + (primary ? ' qf-primary' : ''), label); n.type = 'button'; return n; };
const kinds = ['', '상가', '오피스텔', '기타'];
let mounted = false, busy = false, active = null, trigger, status, help, queued = false;
function context() { try { return window.QuoteFloorUI?.registrationContext?.() || null; } catch (_) { return null; } }
function ready(c) { return !!(c?.eligible && text(c.office).trim() && text(c.name).trim() && text(c.room).trim() && window.QuoteFloorData?.registrationPreview && window.QuoteFloorData?.registerUnit && window.QuoteFloorUI?.adoptRegistration); }
function say(message, error) { if (!status) return; status.replaceChildren(node('span', '', message)); status.classList.toggle('qreg-error', !!error); }
function safeLink(value) {
  try { const u = new URL(value, window.location.href); return value && u.protocol === 'https:' && u.origin === window.location.origin && !u.username && !u.password ? u.href : ''; } catch (_) { return ''; }
}
function addLink(host, value, label) { const href = safeLink(value); if (!href) return false; const a = node('a', 'qreg-link', label); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; host.append(a); return true; }
function sync() {
  if (!mounted) mount();
  if (!trigger) return;
  trigger.disabled = busy || !!active || !ready(context());
  help.textContent = busy ? '처리 중입니다. 잠시 기다려 주세요.' : active ? '등록 확인 창에서 내용을 확인해 주세요.' : ready(context()) ? '직접 입력한 건물과 호실을 확인한 뒤 등록합니다. 검색으로 불러온 호실은 등록할 수 없습니다.' : '자료실 연결 후 건물명과 호실을 직접 입력해 주세요. 검색으로 불러온 호실은 등록할 수 없습니다.';
}
function schedule() { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync(); }); }
function mount() {
  if (mounted) return;
  const grid = document.querySelector('.property-grid');
  const card = grid?.closest('.input-section');
  if (!card) return;
  mounted = true;
  const wrap = node('div', 'qreg-entry no-print'); wrap.id = 'quote-registration';
  trigger = button('상가자료에 등록', true); trigger.id = 'qreg-open'; trigger.disabled = true; trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-controls', 'qreg-dialog');
  help = node('p', 'qreg-help'); help.id = 'qreg-help'; trigger.setAttribute('aria-describedby', help.id);
  status = node('p', 'qreg-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  wrap.append(trigger, help, status); card.append(wrap); trigger.addEventListener('click', open);
}
function showError(dialogState, message) { dialogState.error.textContent = message; dialogState.error.hidden = false; dialogState.error.focus(); }
function lock(s, value) {
  s.locked = value; busy = value;
  s.box.disabled = value || !!s.saved;
  s.close.disabled = value; s.cancel.disabled = value;
  s.duplicateActions.querySelectorAll('button').forEach(control => { control.disabled = value; });
  s.save.disabled = value || s.stale || s.blocked;
  s.save.textContent = value ? '처리 중…' : s.saved ? '견적서에 다시 반영' : '확인 후 등록';
  s.dialog.setAttribute('aria-busy', String(value)); sync();
}
function dismiss(s) { if (s.locked) return; s.dialog.close(); }
function selectOptions(values) { const n = node('select'); values.forEach(v => n.append(new Option(v || '종류를 선택해 주세요', v))); return n; }
function labeled(s, key, label, control, wide) {
  const wrap = node('div', 'qreg-field' + (wide ? ' qreg-wide' : ''));
  const lab = node('label', '', label); control.id = 'qreg-' + key; lab.htmlFor = control.id;
  wrap.append(lab, control); s.grid.append(wrap); s.fields[key] = control; return control;
}
function input(s, key, label, value, required, numeric) {
  const control = node('input'); control.type = 'text'; control.value = text(value); control.required = !!required;
  control.autocomplete = 'off'; if (numeric) { control.inputMode = numeric === 'money' ? 'numeric' : 'decimal'; control.dataset.numeric = numeric; }
  return labeled(s, key, label, control);
}
function setCandidates(s, preview) {
  s.preview = preview; s.previewName = s.fields.name.value.trim(); s.stale = false;
  s.candidates = Array.isArray(preview.candidates) ? preview.candidates.filter(c => c && c.resourceId != null && text(c.name).trim()) : [];
  s.target.replaceChildren(new Option('유사 건물을 선택해 주세요', ''));
  s.candidates.forEach((c, i) => s.target.append(new Option(text(c.name) + ' · ' + text(c.kind || '종류 미지정'), String(i))));
  s.existing.disabled = !s.candidates.length;
  s.candidateHelp.textContent = s.candidates.length ? '유사 건물 ' + s.candidates.length + '개가 있습니다. 기존 건물에 새 호실만 추가하거나 새 건물로 등록할 수 있습니다.' : '유사 건물이 없습니다. 새 건물로 등록합니다.';
  s.fresh.checked = true; s.existing.checked = false; s.target.value = ''; s.fields.name.readOnly = false; s.fields.name.disabled = false;
  s.office.value = text(preview.label || preview.office || s.ctx.office);
  s.target.disabled = true; s.refresh.hidden = true; s.save.disabled = false;
}
function markStale(s) {
  s.stale = s.fresh.checked && s.fields.name.value.trim() !== s.previewName;
  s.refresh.hidden = !s.stale; s.save.disabled = s.stale || s.blocked;
  if (s.stale) s.candidateHelp.textContent = '건물명이 변경되었습니다. 유사 건물을 다시 확인한 뒤 등록해 주세요.';
}
function choose(s) {
  if (s.fresh.checked) {
    s.fields.name.disabled = false; s.fields.name.readOnly = false;
    s.fields.name.value = s.draftName; s.target.disabled = true;
    markStale(s);
  } else {
    s.draftName = s.fields.name.value; s.target.disabled = false; s.fields.name.disabled = true;
    s.stale = false; s.refresh.hidden = true; s.save.disabled = s.blocked;
    chooseTarget(s);
  }
}
function chooseTarget(s) {
  const c = s.candidates[Number(s.target.value)];
  if (s.target.value !== '' && c) { s.fields.name.value = text(c.name); if (kinds.includes(c.kind)) s.fields.kind.value = c.kind; }
}
async function refreshPreview(s) {
  if (s.locked || s.saved) return;
  const name = s.fields.name.value.trim();
  if (!name) { s.fields.name.reportValidity(); return; }
  lock(s, true); s.error.hidden = true;
  try {
    const preview = await window.QuoteFloorData.registrationPreview({ name, sourceFloorIds: copy(s.ctx.sourceFloorIds || []) });
    if (!preview?.previewId) throw new Error('등록 미리보기 확인값이 없습니다. 다시 확인해 주세요.');
    if (preview.office && s.ctx.office && preview.office !== s.ctx.office) throw new Error('사무실이 변경되었습니다. 창을 닫고 다시 시도해 주세요.');
    s.draftName = name; setCandidates(s, preview);
  } catch (e) { s.stale = true; showError(s, text(e?.message || '유사 건물 확인에 실패했습니다.')); }
  finally { lock(s, false); }
}
async function open() {
  if (busy || active) return;
  const c = context(); if (!ready(c)) { sync(); return; }
  busy = true; sync(); say('등록 전 미리보기를 확인하고 있습니다. 아직 저장하지 않습니다.');
  try {
    const ctx = copy(c);
    const preview = await window.QuoteFloorData.registrationPreview({ name: text(ctx.name).trim(), sourceFloorIds: copy(ctx.sourceFloorIds || []) });
    if (!preview?.previewId) throw new Error('등록 미리보기 확인값이 없습니다. 다시 시도해 주세요.');
    if (preview.office && ctx.office && preview.office !== ctx.office) throw new Error('사무실이 변경되었습니다. 다시 시도해 주세요.');
    buildDialog(ctx, preview); say('미리보기 확인 완료. 등록 확인 창에서 검토해 주세요.');
  } catch (e) { say(text(e?.message || '등록 미리보기를 불러오지 못했습니다.'), true); }
  finally { busy = false; sync(); }
}
function buildDialog(ctx, preview) {
  const s = { ctx, preview, fields: {}, candidates: [], locked: false, stale: false, blocked: false, saved: null, draftName: text(ctx.name), requestId: '', requestBody: '' };
  const d = s.dialog = node('dialog', 'qreg-dialog'); d.id = 'qreg-dialog'; d.lang = 'ko';
  d.setAttribute('aria-labelledby', 'qreg-title'); d.setAttribute('aria-describedby', 'qreg-description'); d.setAttribute('aria-modal', 'true');
  const form = s.form = node('form', 'qreg-form'); form.method = 'dialog'; form.noValidate = true;
  const head = node('div', 'qreg-header'); const title = node('h2', '', '상가자료 등록 확인'); title.id = 'qreg-title';
  s.close = button('닫기'); s.close.setAttribute('aria-label', '등록 확인 창 닫기'); head.append(title, s.close);
  const desc = node('p', 'qreg-notice', '등록 전에 백업을 만든 뒤 새 호실을 추가합니다. 기존 건물·호실·도면 자료는 덮어쓰거나 수정하지 않습니다.'); desc.id = 'qreg-description';
  s.box = node('fieldset', 'qreg-fields'); s.box.append(node('legend', 'qreg-sr-only', '등록 내용'));
  s.grid = node('div', 'qreg-grid'); s.box.append(s.grid);
  s.office = input(s, 'office', '등록 사무실 (읽기 전용)', preview.label || preview.office || ctx.office); s.office.readOnly = true;
  const choice = node('fieldset', 'qreg-choice qreg-wide'); choice.append(node('legend', '', '등록 대상'));
  s.fresh = node('input'); s.fresh.type = 'radio'; s.fresh.name = 'qreg-choice'; s.fresh.value = 'new'; s.fresh.checked = true;
  s.existing = node('input'); s.existing.type = 'radio'; s.existing.name = 'qreg-choice'; s.existing.value = 'existing';
  [[s.fresh, '새 건물로 등록'], [s.existing, '기존 건물에 새 호실 추가']].forEach(([r, label]) => { const l = node('label', 'qreg-radio'); l.append(r, document.createTextNode(label)); choice.append(l); });
  s.grid.append(choice);
  s.target = labeled(s, 'target', '유사 건물 선택', node('select'), true); s.target.required = false;
  s.candidateHelp = node('p', 'qreg-help qreg-wide'); s.grid.append(s.candidateHelp);
  const name = input(s, 'name', '건물명 (필수)', ctx.name, true); name.maxLength = 200;
  const kind = labeled(s, 'kind', '종류 (필수)', selectOptions(kinds)); kind.required = true;
  const nameHelp = node('p', 'qreg-help qreg-wide', '기존 건물명은 변경할 수 없습니다. 이름을 바꾸려면 “새 건물로 등록”을 선택하세요. 종류는 새로 추가할 호실에 적용됩니다.'); s.grid.append(nameHelp);
  s.refresh = button('유사 건물 다시 확인'); s.refresh.classList.add('qreg-wide'); s.refresh.hidden = true; s.grid.append(s.refresh);
  input(s, 'floor', '층', ctx.floor); input(s, 'room', '호실 (필수)', ctx.room, true);
  input(s, 'biz', '업종', ctx.biz);
  [['supplyM2', '공급면적 (㎡)'], ['supplyPy', '공급면적 (평)'], ['exclusiveM2', '전용면적 (㎡)'], ['exclusivePy', '전용면적 (평)']].forEach(([key, label]) => input(s, key, label, ctx[key], false, 'area'));
  input(s, 'deposit', '보증금 (원)', ctx.deposit, false, 'money'); input(s, 'rent', '월임대료 (원)', ctx.rent, false, 'money');
  s.priceSource = labeled(s, 'priceSource', '가격 입력 기준', selectOptions(['할인 전 가격', '직접 수정', '빈 값']));
  const price = input(s, 'price', '등록 가격 (원)', ctx.price, false, 'money'); price.readOnly = true;
  const priceField = labeled(s, 'priceField', '가격 저장 항목', selectOptions(['분양금액', '현_매매가격'])); priceField.value = ctx.mode === 'presale' ? '분양금액' : '현_매매가격';
  s.grid.append(node('p', 'qreg-help qreg-wide', '모든 금액은 원 단위입니다. 기본 가격은 할인 전 가격이며 할인가는 가져오지 않습니다. 선택하지 않은 항목과 비워 둔 값은 빈 값으로 저장합니다. 면적은 입력한 각 단위를 그대로 등록합니다.'));
  s.error = node('p', 'qreg-error qreg-message'); s.error.setAttribute('role', 'alert'); s.error.tabIndex = -1; s.error.hidden = true;
  s.duplicateActions = node('div', 'qreg-duplicate');
  const actions = node('div', 'qreg-actions'); s.cancel = button('취소'); s.save = button('확인 후 등록', true); s.save.type = 'submit'; actions.append(s.cancel, s.save);
  form.append(head, desc, s.box, s.error, s.duplicateActions, actions); d.append(form); document.body.append(d); active = s; setCandidates(s, preview);
  s.close.addEventListener('click', () => dismiss(s)); s.cancel.addEventListener('click', () => dismiss(s));
  d.addEventListener('cancel', e => { e.preventDefault(); dismiss(s); });
  d.addEventListener('keydown', e => { if (s.locked && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } });
  d.addEventListener('close', () => { if (s.locked) { d.showModal(); return; } d.remove(); if (active === s) active = null; sync(); if (!trigger.disabled) trigger.focus(); });
  s.fresh.addEventListener('change', () => choose(s)); s.existing.addEventListener('change', () => choose(s));
  s.target.addEventListener('change', () => { s.target.setCustomValidity(''); chooseTarget(s); });
  name.addEventListener('input', () => { s.draftName = name.value; markStale(s); });
  s.refresh.addEventListener('click', () => refreshPreview(s));
  let manualPrice = text(ctx.price);
  s.priceSource.addEventListener('change', () => { if (!price.readOnly) manualPrice = price.value; const source = s.priceSource.value; price.value = source === '빈 값' ? '' : source === '할인 전 가격' ? text(ctx.price) : manualPrice; price.readOnly = source !== '직접 수정'; });
  form.addEventListener('submit', e => { e.preventDefault(); save(s); });
  try { d.showModal(); s.fresh.focus(); } catch (e) { d.remove(); active = null; throw new Error('이 브라우저에서는 등록 확인 창을 열 수 없습니다. 최신 브라우저를 사용해 주세요.'); }
}
function numeric(control) {
  const value = control.value.trim(); if (!value) return '';
  const valid = /^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?$/.test(value);
  const number = Number(value.replace(/,/g, ''));
  if (!valid || !Number.isFinite(number) || number < 0 || number > Number.MAX_SAFE_INTEGER || (control.dataset.numeric === 'money' && !Number.isSafeInteger(number))) {
    control.setCustomValidity(control.dataset.numeric === 'money' ? '0 이상의 정수 금액을 원 단위로 입력해 주세요.' : '0 이상의 면적을 숫자로 입력해 주세요.');
    return null;
  }
  return number;
}
function duplicate(s, error) {
  showError(s, '이미 있는 호실입니다 · 검색으로 불러오기'); s.duplicateActions.replaceChildren();
  const resource = error?.result?.resource || error?.resource;
  const resourceId = error?.resourceId || error?.result?.resourceId || resource?.id || resource?.resourceId;
  if (resourceId) {
    let i = s.candidates.findIndex(c => text(c.resourceId) === text(resourceId));
    if (i < 0) { i = s.candidates.length; const candidate = { resourceId, name: resource?.name || s.fields.name.value, kind: resource?.kind || s.fields.kind.value }; s.candidates.push(candidate); s.target.append(new Option(text(candidate.name) + ' · 기존 건물', String(i))); }
    s.existing.disabled = false;
    const select = button('기존 건물 선택'); select.addEventListener('click', () => { if (s.locked) return; s.draftName = s.fresh.checked ? s.fields.name.value : s.draftName; s.existing.checked = true; s.fresh.checked = false; s.target.disabled = false; s.target.value = String(i); s.fields.name.disabled = true; s.stale = false; s.refresh.hidden = true; chooseTarget(s); s.target.focus(); s.save.disabled = s.blocked; }); s.duplicateActions.append(select);
    if (typeof window.QuoteFloorUI?.loadExistingRoom === 'function') {
      const load = button('검색으로 불러오기'); load.addEventListener('click', async () => {
        if (s.locked) return; lock(s, true);
        try { await window.QuoteFloorUI.loadExistingRoom(resourceId, s.fields.room.value.trim(), s.fields.floor.value.trim()); lock(s, false); dismiss(s); say('기존 호실을 검색으로 불러왔습니다. 새로 등록하지 않았습니다.'); }
        catch (e) { showError(s, text(e?.message || '기존 호실을 불러오지 못했습니다.')); }
        finally { lock(s, false); }
      }); s.duplicateActions.append(load);
    }
  }
  addLink(s.duplicateActions, error?.result?.link || error?.link, '기존 상가자료에서 보기');
}
async function adopt(s) {
  await window.QuoteFloorUI.adoptRegistration(s.saved);
  say('상가자료에 등록됨 · ');
  if (!addLink(status, s.saved.link, '상가자료에서 보기')) status.append(document.createTextNode('보기 링크를 확인할 수 없습니다. 상가자료에서 직접 확인해 주세요.'));
  lock(s, false); dismiss(s);
}
async function save(s) {
  if (s.locked || s.stale || s.blocked) return;
  if (s.saved) { lock(s, true); try { await adopt(s); } catch (e) { showError(s, '자료 등록과 백업은 완료되었지만 견적서 반영에 실패했습니다. “견적서에 다시 반영”을 눌러 주세요. ' + text(e?.message)); } finally { lock(s, false); } return; }
  s.error.hidden = true; s.duplicateActions.replaceChildren();
  const fields = {};
  Object.entries(s.fields).forEach(([key, control]) => { control.setCustomValidity(''); if (['office', 'target', 'priceSource'].includes(key)) return; fields[key] = control.dataset.numeric ? numeric(control) : control.value.trim(); });
  const candidate = s.existing.checked && s.target.value !== '' ? s.candidates[Number(s.target.value)] : null;
  s.target.setCustomValidity(s.existing.checked && !candidate ? '기존 건물을 선택해 주세요.' : '');
  if (candidate) fields.name = text(candidate.name);
  if (!s.form.reportValidity()) return;
  if (!fields.name || !fields.room || !kinds.slice(1).includes(fields.kind)) { showError(s, '건물명, 호실과 종류를 확인해 주세요.'); return; }
  const current = context();
  if (!ready(current) || (current.office && current.office !== s.ctx.office)) { showError(s, '견적서 또는 사무실 상태가 변경되었습니다. 창을 닫고 다시 확인해 주세요.'); return; }
  const payload = { previewId: s.preview.previewId, approved: true, choice: candidate ? 'existing' : 'new', fields, sourceFloorIds: copy(s.ctx.sourceFloorIds || []), masks: copy(s.ctx.masks ?? []), position: copy(s.ctx.position ?? null), floorKey: s.ctx.floorKey ?? '' };
  if (candidate) payload.targetResourceId = candidate.resourceId;
  const body = JSON.stringify(payload);
  if (s.requestBody !== body) { s.requestBody = body; s.requestId = window.crypto?.randomUUID ? window.crypto.randomUUID() : 'qreg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2); }
  payload.requestId = s.requestId;
  lock(s, true);
  try {
    if (!window.confirm('위 내용을 상가자료에 등록할까요? 기존 자료는 수정하지 않습니다.')) return;
    const result = await window.QuoteFloorData.registerUnit(payload);
    if (!result?.backupId) { s.blocked = true; throw new Error('백업 확인값이 없어 등록 완료로 처리하지 않았습니다. 중복 등록을 막기 위해 이 창에서 재시도할 수 없습니다. 상가자료에서 실제 등록 여부를 먼저 확인해 주세요.'); }
    s.saved = result;
    try { await adopt(s); }
    catch (e) { showError(s, '자료 등록과 백업은 완료되었지만 견적서 반영에 실패했습니다. “견적서에 다시 반영”을 눌러 주세요. ' + text(e?.message)); }
  } catch (e) { if (e?.code === 'DUPLICATE_UNIT') duplicate(s, e); else showError(s, text(e?.message || '등록에 실패했습니다. 내용을 확인한 뒤 다시 시도해 주세요.')); }
  finally { lock(s, false); }
}
window.QuoteRegistrationUI = Object.freeze({ refresh: schedule });
document.addEventListener('input', schedule); document.addEventListener('change', schedule);
document.addEventListener('quote-registration-contextchange', schedule); window.addEventListener('quote-registration-contextchange', schedule);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule, { once: true });
queueMicrotask(schedule);
})();
