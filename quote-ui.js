/* Presentation only: original calculation, tax, conversion and payment scripts are retained verbatim. */
(function () {
  'use strict';
  const presale = !!document.getElementById('mode-presale');
  const mode = presale ? 'presale' : 'sale', prefix = presale ? 'p-' : 'i-';
  const byId = id => document.getElementById(id);
  const money = n => Math.round(n).toLocaleString('ko-KR') + ' 원';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const icon = name => { const i = el('i', 'section-icon'); i.setAttribute('data-lucide', name); i.setAttribute('aria-hidden', 'true'); return i; };
  const originalInputs = Array.from(document.querySelectorAll('input'));
  function blankZeros() { originalInputs.forEach(n => { if (n.value === '0' && !['checkbox','radio','file'].includes(n.type)) { n.value = ''; n.placeholder = '0'; } }); }
  blankZeros();
  const defaults = originalInputs.map(n => ({ n, value: n.value, checked: n.checked }));
  const header = document.querySelector('.site-header'); header.replaceChildren();
  const brand = el('div', 'brand'), logo = el('img', 'brand-logo'); logo.src = './hitop-logo.png'; logo.alt = '하이탑부동산 로고'; logo.width = 42; logo.height = 42;
  const brandCopy = el('div', 'brand-copy'); brandCopy.append(el('span', 'brand-name', '하이탑부동산'), el('h1', '', '상가 수익률 견적서')); brand.append(logo, brandCopy);
  const nav = el('nav', 'segment-tabs'); nav.setAttribute('aria-label', '견적서 종류');
  [['매매','./index.html',!presale],['분양','./presale-estimate.html',presale]].forEach(([text,href,active]) => { const a = el('a', active ? 'active' : '', text); a.href = href; if(active) a.setAttribute('aria-current','page'); nav.append(a); });
  header.append(brand, nav, el('span', 'header-tel', 'T.031-949-8969')); document.querySelector('.page-nav').remove();
  const layout = byId('mode-' + mode); layout.className = 'quote-layout';
  const oldInput = document.querySelector('.input-card'), output = oldInput.nextElementSibling; output.className = 'result-column';
  const stack = el('div','inputs-stack no-print'); layout.prepend(stack);
  const intro = el('div','input-intro'); intro.append(el('h2','',presale ? '분양 조건을 입력해 주세요' : '매물 조건을 입력해 주세요'),el('p','','견적서에 바로 반영됩니다.')); stack.append(intro);
  function card(number,title,ids,iconName,gridClass) {
    const section = el('section','input-section card'), heading = el('h3'); heading.append(el('span','section-number',number),icon(iconName),document.createTextNode(title));
    const grid = el('div','field-grid ' + (gridClass || '')); section.append(heading,grid); stack.append(section);
    ids.forEach(id => { const input=byId(id); if(!input)return; const group=input.closest('.ig'); group.removeAttribute('style'); grid.append(group); });
    return {section,grid};
  }
  function option(number,title,iconName) {
    const section=el('details','input-section option-card card'), summary=el('summary'); summary.append(el('span','section-number',number),icon(iconName),document.createTextNode(title),el('span','option-chevron','⌄'));
    const body=el('div','option-body'); section.append(summary,body); stack.append(section); return {section,body};
  }
  card('01','매물 정보',presale?['p-loc','p-floor','p-room','p-biz']:['i-biz','i-floor'],'building-2','property-grid');
  const area=card('02','면적',[prefix+'supply-m2',prefix+'priv-m2'],'ruler','area-grid');
  const areaFields=[];
  [['supply-m2','공급(㎡)'],['supply-py','공급(평)'],['priv-m2','전용(㎡)'],['priv-py','전용(평)']].forEach(([suffix,labelText]) => {
    const input=byId(prefix+suffix), wrapper=input.closest('.iw'), group=el('div','ig'), label=el('label','',labelText); label.htmlFor=input.id; group.append(label,wrapper); areaFields.push(group);
  }); area.grid.replaceChildren(...areaFields);
  const finance=card('03',presale?'분양 · 대출':'매매 · 대출',presale?['p-oprice','p-lratio','p-rate']:['i-price','i-lratio','i-rate'],'banknote','finance-grid');
  const priceGroup=finance.grid.firstElementChild; priceGroup.classList.add('price-field');
  const priceBadge=el('span','discount-badge'); priceBadge.hidden=true; priceGroup.querySelector('label').append(priceBadge);
  if(presale) {
    const meta=el('div','finance-meta full-field');
    const existingSummary=document.querySelector('.calc-summary');
    Array.from(existingSummary.querySelectorAll('.cs-item')).forEach(n=>meta.append(n));
    const loanItem=el('div','cs-item'); loanItem.append(el('span','cs-lbl','대출금액'),byId('p-loan-disp')); meta.append(loanItem); finance.grid.append(meta);
    const toggle=byId('adv-toggle-btn'); toggle.setAttribute('aria-expanded','false'); toggle.addEventListener('click',()=>toggle.setAttribute('aria-expanded',byId('p-advanced').classList.contains('open')));
    toggle.classList.add('finance-title-toggle'); finance.section.querySelector('h3').append(toggle); finance.grid.append(byId('p-advanced'));
  }
  const lease=card('04','임대 조건',[prefix+'deposit',prefix+'rent'],'key-round','lease-grid');
  if(presale) {
    const pay=option('05','납부 일정','calendar-days');
    const check=byId('chk-pay'), payLabel=el('label','pay-toggle');payLabel.append(check,document.createTextNode(' 견적서에 납부 일정 표시'));
    pay.body.append(payLabel,byId('pay-inputs-wrap'));
    const plan=option('06','평면도','map');const tabs=document.querySelector('.fptab-bar');tabs.querySelectorAll('button').forEach((b,i)=>b.textContent=i===0?'평면도 없음':'평면도 있음');plan.body.append(tabs,el('p','field-help','평면도 있음을 선택하면 미리보기에서 이미지를 첨부할 수 있습니다.'));
  }
  const customize=option(presale?'07':'05','견적서 꾸미기','sliders-horizontal'),customGrid=el('div','customize-grid field-grid');customize.body.append(customGrid);
  function customField(id,labelText,placeholder,numeric) {
    const group=el('div','ig'),label=el('label','',labelText),wrap=el('div','iw'),input=el('input');input.id=id;input.type='text';input.placeholder=placeholder;label.htmlFor=id;
    if(numeric){input.inputMode='decimal';input.autocomplete='off';wrap.append(input,el('span','unit','원'));input.addEventListener('input',()=>{const digits=input.value.replace(/\D/g,'');input.value=digits?Number(digits).toLocaleString('ko-KR'):'';});}else{input.maxLength=id==='ui-badge'?24:id==='ui-title'?40:70;wrap.append(input);}
    group.append(label,wrap);customGrid.append(group);return input;
  }
  const referencePrice=customField('ui-original-price',presale?'할인 전 가격 (비우면 원분양가로 표시)':'할인 전 가격 (표시용 · 계산 미반영)','0',true);
  const badgeInput=customField('ui-badge','배지 문구','예: 추천 매물',false);
  const titleInput=customField('ui-title','견적서 제목',presale?'수익률 상가 분양 견적서':'수익률 상가 매매 견적서',false);
  const descriptionInput=customField('ui-description','한 줄 설명','예: 안정적인 임대수익을 비교해 보세요',false);
  customize.body.append(el('p','field-help','꾸미기 항목은 계산에 영향을 주지 않습니다.'));
  const reset=el('button','reset-button','초기화');reset.type='button';const optionCards=Array.from(stack.querySelectorAll('.option-card'));const optionsRow=el('div','options-row'+(optionCards.length===1?' single-option':''));optionCards[0].before(optionsRow);optionsRow.append(...optionCards,reset);oldInput.remove();
  document.querySelectorAll('.iw input').forEach(input=>{
    const label=input.closest('.ig')?.querySelector('label');const text=(label?.childNodes[0]?.textContent||input.id).replace(/\s+/g,' ').trim();input.setAttribute('aria-label',text);if(label&&!label.querySelector('input'))label.htmlFor=input.id;
    if(input.type==='number'||/price|deposit|rent|vat-amt/.test(input.id))input.inputMode='decimal';
  });
  document.querySelectorAll('.unit').forEach(n=>{if(n.textContent==='m²')n.textContent='㎡';});
  const summary=el('div','yield-summary no-print');summary.setAttribute('aria-label','수익률 요약');
  [1,0].forEach(i=>{
    const box=el('section','yield-card card '+(i?'cash-card':'loan-card')+' is-empty');
    const top=el('div','yield-card-top');top.append(el('h2','',i?'대출 X 수익률':'대출 O 수익률'),el('span','yield-type',i?'현금 매입':'대출 활용'));
    if(!i){const rec=el('span','recommended','추천');rec.hidden=true;top.append(rec);}
    box.append(top,el('div','yield-value', '—%'));box.querySelector('.yield-value').id='summary-y'+i;
    const dl=el('dl');[['실투자금','inv'],['연수익','pm']].forEach(([label,key])=>{const row=el('div');const dd=el('dd','','—');dd.id='summary-'+key+i;row.append(el('dt','',label),dd);dl.append(row);});box.append(dl);summary.append(box);
  });output.prepend(summary);
  const bar=output.querySelector('.out-bar');bar.className='preview-heading no-print';const smallPrint=el('button','preview-print');smallPrint.type='button';smallPrint.setAttribute('aria-label','견적서 인쇄');smallPrint.title='견적서 인쇄';smallPrint.append(icon('printer'));bar.replaceChildren(el('h2','','A4 견적서 미리보기'),smallPrint);
  const pane=output.querySelector('.est-pane'),ph=byId('ph-'+mode);ph.hidden=true;ph.style.display='none';
  const print=el('button','print-button no-print');print.type='button';print.append(icon('printer'),document.createTextNode('인쇄하기'));
  // 금액이 없으면 버튼을 끄지 않고, 이유를 보여준 뒤 입력칸으로 데려간다 (2026-12-25 소장님 요청)
  let printBlocked=true;const printHint=el('p','print-hint no-print',presale?'분양가를 입력하면 인쇄할 수 있어요 (할인 분양가만 넣어도 됩니다)':'매매가격을 입력하면 인쇄할 수 있어요');printHint.setAttribute('role','status');
  function setPrintBlocked(on){printBlocked=on;[print,smallPrint].forEach(b=>b.setAttribute('aria-disabled',String(on)));smallPrint.title=on?printHint.textContent:'견적서 인쇄';printHint.hidden=!on;}
  window.QuotePrintGuide=function(){if(!printBlocked)return false;const input=byId(presale?'p-oprice':'i-price');input.scrollIntoView({block:'center',behavior:'smooth'});input.focus({preventScroll:true});const wrap=input.closest('.iw')||input;wrap.classList.remove('needs-price');void wrap.offsetWidth;wrap.classList.add('needs-price');setTimeout(()=>wrap.classList.remove('needs-price'),2400);return true;};
  function doPrint(){if(window.QuotePrintGuide())return;fitCurrentDocument();window.print();}print.addEventListener('click',doPrint);smallPrint.addEventListener('click',doPrint);output.append(printHint,print,el('p','print-help no-print','A4 · 내부 여백 12mm · 배경 그래픽 켜기 · 머리글/바닥글 해제'));
  let floorPlan=presale?byId('fp-area'):null;
  function syncPreviewScale(){const doc=pane.querySelector('.est-doc');if(!doc)return;const natural=210*96/25.4;const maxHeight=Number.parseFloat(getComputedStyle(pane).maxHeight);const heightScale=Number.isFinite(maxHeight)?(maxHeight-2)/(296.5*96/25.4):1;doc.style.setProperty('--preview-scale',Math.min(1,heightScale,Math.max(.2,(pane.clientWidth-2)/natural)));}
  function fitCurrentDocument(){const doc=pane.querySelector('.est-doc');if(!doc)return;doc.classList.remove('document-tight','document-extra-tight');const slot=doc.querySelector('.table-slot'),row=doc.querySelector('.est-tbl tbody')?.lastElementChild;if(!slot||!row)return;for(const density of ['document-tight','document-extra-tight']){if(row.getBoundingClientRect().bottom<=slot.getBoundingClientRect().bottom+.5)break;doc.classList.add(density);}}
  new ResizeObserver(()=>{syncPreviewScale();fitCurrentDocument();}).observe(pane);window.addEventListener('beforeprint',fitCurrentDocument);window.addEventListener('afterprint',fitCurrentDocument);document.fonts.ready.then(fitCurrentDocument);
  const animationFrames=new WeakMap();
  function animateYield(node,target){
    if(animationFrames.has(node))cancelAnimationFrame(animationFrames.get(node));
    const from=Number.parseFloat(node.textContent)||0;node.dataset.target=String(target);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){node.textContent=target.toFixed(2)+'%';return;}
    const start=performance.now();function frame(now){const progress=Math.min(1,(now-start)/400);const eased=1-Math.pow(1-progress,3);node.textContent=(from+(target-from)*eased).toFixed(2)+'%';if(progress<1)animationFrames.set(node,requestAnimationFrame(frame));else node.textContent=target.toFixed(2)+'%';}animationFrames.set(node,requestAnimationFrame(frame));
  }
  function setSummary(d){
    [0,1].forEach(i=>{const suffix=i?'N':'L',value=byId('summary-y'+i),card=value.closest('.yield-card');card.classList.toggle('is-empty',!d);value.classList.toggle('negative',!!d&&d['y'+suffix]<0);
      if(d)animateYield(value,d['y'+suffix]);else{if(animationFrames.has(value))cancelAnimationFrame(animationFrames.get(value));value.textContent='—%';delete value.dataset.target;}
      byId('summary-inv'+i).textContent=d?money(d['inv'+suffix]):'—';byId('summary-pm'+i).textContent=d?money(d['pa'+suffix]):'—';byId('summary-pm'+i).classList.toggle('negative',!!d&&d['pa'+suffix]<0);
    });summary.querySelector('.recommended').hidden=!(d&&d.yL>d.yN);
  }
  function compactAmount(n){if(n>=100000000)return (n/100000000).toLocaleString('ko-KR',{maximumFractionDigits:2})+'억';if(n>=10000)return (n/10000).toLocaleString('ko-KR',{maximumFractionDigits:0})+'만원';return n.toLocaleString('ko-KR')+'원';}
  function updateHints(){document.querySelectorAll('.amt-hint').forEach(hint=>{const group=hint.closest('.ig'),input=group?.querySelector('.iw input');if(input)input.title=hint.textContent||'';hint.setAttribute('aria-hidden','true');});const ref=Number(referencePrice.value.replace(/,/g,''))||0;referencePrice.title=ref?window.toKorAmt(ref):'';}
  const safeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const renderName=presale?'renderPresale':'renderSale',originalRender=window[renderName];
  window[renderName]=function(d){
    const empty=!((presale?d.oprice:d.price)>0);if(floorPlan)floorPlan.remove();originalRender({...d,biz:safeText(d.biz),loc:safeText(d.loc),room:safeText(d.room)});
    if(empty)delete window.quoteUiLastData;else window.quoteUiLastData=JSON.parse(JSON.stringify(d));
    const doc=pane.querySelector('.est-doc');doc.classList.toggle('presale-document',presale);doc.classList.toggle('empty-document',empty);pane.classList.toggle('document-is-empty',empty);
    doc.setAttribute('aria-label',(presale?'수익률 상가 분양 견적서':'수익률 상가 매매 견적서')+(empty?' 빈 양식':''));
    const banner=doc.querySelector('.est-banner'),date=banner.querySelector('.est-date');
    banner.replaceChildren(el('div','document-kicker','하이탑부동산 · COMMERCIAL PROPERTY'),el('h2','document-title',titleInput.value.trim()||(presale?'수익률 상가 분양 견적서':'수익률 상가 매매 견적서')),date);
    if(badgeInput.value.trim())banner.prepend(el('span','document-badge',badgeInput.value.trim()));
    if(descriptionInput.value.trim())banner.append(el('p','document-description',descriptionInput.value.trim()));
    const current=presale?d.dprice:d.price,typedReference=Number(referencePrice.value.replace(/,/g,''))||0,reference=typedReference>0?typedReference:(presale&&d.showDisc&&d.oprice>current?d.oprice:0);const discount=reference-current;
    priceBadge.hidden=!(current>0&&discount>0);priceBadge.textContent=priceBadge.hidden?'':'−'+compactAmount(discount)+' 할인';
    if(current>0&&reference>current){const p=el('div','document-original-price');p.append(el('s','',money(reference)),el('span','discount-badge','−'+compactAmount(discount)+' 할인'));banner.append(p);}
    const table=doc.querySelector('.est-tbl');table.querySelectorAll('.dash').forEach(n=>n.textContent='해당없음');table.querySelectorAll('.sec td').forEach(n=>n.textContent=n.textContent.replace(/[▪\s\u00a0]/g,''));table.querySelector('.yld').remove();
    const analysis=Array.from(table.tBodies[0].rows).find(row=>row.classList.contains('sec')&&row.textContent.includes('수익'));
    const section=el('tr','sec'),sectionCell=el('td','','필요자금');sectionCell.colSpan=3;section.append(sectionCell);
    const tax=el('tr');tax.innerHTML='<td class="lbl">취등록세 (4.6%)</td><td class="c-loan">'+money(d.acqtax)+'</td><td class="c-no">'+money(d.acqtax)+'</td>';
    const funds=el('tr','funds-row');funds.innerHTML='<td class="lbl">필요자금 합계</td><td class="c-loan">'+money(d.invL+d.acqtax)+'</td><td class="c-no">'+money(d.invN+d.acqtax)+'</td>';
    [section,tax,funds].forEach(row=>table.tBodies[0].insertBefore(row,analysis));const slot=el('div','table-slot');table.before(slot);slot.append(table);
    const yields=el('div','document-yields');['L','N'].forEach((suffix,i)=>{const box=el('div','document-yield');box.append(el('span','','대출 '+(i?'X':'O')+' 수익률'),el('strong',d['y'+suffix]<0?'negative':'',empty?'—%':d['y'+suffix].toFixed(2)+'%'));yields.append(box);});
    const note=doc.querySelector('.ref-note');note.textContent='※ 필요자금은 취등록세 포함, 수익률의 실투자금은 취등록세 제외 기준입니다. 세금은 실제 조건에 따라 달라질 수 있습니다.';note.before(yields);
    if(floorPlan){yields.before(floorPlan);doc.classList.toggle('with-floorplan',floorPlan.style.display!=='none');}
    const payHead=doc.querySelector('.pay-sec-head td');if(payHead)payHead.textContent='납부 일정표 · '+(d.basis==='ori'?'원분양가 기준':'할인가 기준');
    doc.querySelector('.est-foot').replaceChildren(document.createTextNode('하이탑부동산  T.031-949-8969'));doc.querySelector('.est-base').remove();
    if(empty){table.querySelectorAll('tbody tr:not(.sec) td:not(.lbl):not(.dash)').forEach(n=>n.textContent='—');doc.querySelectorAll('.pay-tbl td:not(.p-lbl)').forEach(n=>{if(!n.closest('thead'))n.textContent='—';});doc.querySelectorAll('.i-value').forEach(n=>{if(n.textContent.trim()==='-')n.textContent='—';});}
    setSummary(empty?null:d);setPrintBlocked(empty);updateHints();syncPreviewScale();fitCurrentDocument();
  };
  const calculate=presale?window.calculatePresale:window.calculateSale;
  function refresh(){calculate();}
  if(presale){let pendingImage=null;const originalResetFloorPlan=window.resetFloorPlan;window.loadFloorPlan=function(input){if(pendingImage?.readyState===1)pendingImage.abort();const file=input.files[0];if(!file)return;const reader=new FileReader();pendingImage=reader;reader.onload=e=>{if(pendingImage!==reader)return;pendingImage=null;const img=byId('fp-img');img.onload=()=>{if(img.style.display!=='none'&&img.naturalWidth>0)fitCurrentDocument();};img.src=e.target.result;img.style.display='block';byId('fp-upload-label').style.display='none';byId('fp-reset-btn').style.display='inline-block';refresh();};reader.readAsDataURL(file);};window.resetFloorPlan=function(){if(pendingImage?.readyState===1)pendingImage.abort();pendingImage=null;originalResetFloorPlan();};}
  stack.addEventListener('input',refresh);stack.addEventListener('change',refresh);if(presale)document.querySelectorAll('.fptab-btn').forEach(b=>b.addEventListener('click',refresh));
  reset.addEventListener('click',()=>{
    defaults.forEach(({n,value,checked})=>{if(n.type==='file')n.value='';else{n.value=value;n.checked=checked;}});[referencePrice,badgeInput,titleInput,descriptionInput].forEach(n=>n.value='');
    if(presale){window.toggleDisc(byId('chk-disc'));window.switchVatMode('pct');window.togglePay(byId('chk-pay'));byId('mid2-wrap').style.display='none';window.resetFloorPlan();window.switchFpTab('none',document.querySelector('.fptab-btn'));byId('p-advanced').classList.remove('open');byId('adv-toggle-btn').classList.remove('open');byId('adv-toggle-btn').setAttribute('aria-expanded','false');}
    blankZeros();document.querySelectorAll('.amt-hint').forEach(n=>n.textContent='');stack.querySelectorAll('details').forEach(n=>n.open=false);refresh();
  });
  refresh();if(window.lucide)window.lucide.createIcons({attrs:{'stroke-width':1.7}});document.documentElement.dataset.quoteUi='20261210-green2';
})();
