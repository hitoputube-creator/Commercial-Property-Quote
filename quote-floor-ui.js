/* Additive quote-floor UI. Load after quote-ui.js, quote-briefing.js and QuoteFloorData.
 * No financial formulas, storage clients or original scripts are changed. */
(function () {
'use strict';
if (window.QuoteFloorUI) return;
const pre=!!document.getElementById('mode-presale'), mode=pre?'presale':'sale', prefix=pre?'p-':'i-';
const $=id=>document.getElementById(id), api=()=>window.QuoteFloorData;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const state={mode,office:'',directInput:true,uploadedFloorIds:[],resources:[],resource:null,record:null,units:[],floors:[],unit:null,floor:null,floorKey:'',url:'',clean:false,masks:[],position:null,dirty:false,showAll:false,tool:'select',vertices:[],selected:-1,busy:false};
const hlApi=()=>{if(!window.FloorPlanHighlight)throw new Error('호실 강조 공통 모듈을 불러오지 못했습니다. 새로고침해 주세요.');return window.FloorPlanHighlight;};
let libPrice=null,autoOrig=false,origTouched=false,filling=0,hlReady=false,autoReady=false,hlSaving=false,hlLocal={label:false,strength:'light'};
let savingKind='',resourceToken=0,floorToken=0,imageToken=0,expectedPosition=null,drag=null,saving=false,connected=false,readyImage=false;
const json=v=>v==null?null:JSON.parse(JSON.stringify(v));
const parse=v=>{if(typeof v!=='string')return v;try{return JSON.parse(v);}catch{return null;}};
const clamp=n=>Math.max(0,Math.min(100,Number(n)||0));
const customerOf=f=>window.FloorPlanMasks.customerOf(f);
const floorName=f=>String(f?.floor_key??f?.floor_label??f?.floor??f?.label??f?.name??'');
function keys(label){try{return api()?.floorKeys(String(label))||[];}catch{return [];}}
function keyOf(unit){try{return String(api().roomFloor(unit)||'');}catch{return '';}}
function values(unit){try{return api().values(unit,mode)||{};}catch{return {};}}
function sameKey(a,b){return String(a).toUpperCase().replace(/층/g,'').trim()===String(b).toUpperCase().replace(/층/g,'').trim();}
function positionOf(unit,floor=state.floor){return json(parse(unit?.plan_positions)?.[floor?.id]?.[state.floorKey]??null);}
const root=el('div','qf-root');root.id='qf-tools';
const status=el('p','qf-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
function say(text,error=false){status.textContent=text||'';status.classList.toggle('qf-error',error);}
function button(text,fn,cls=''){const b=el('button','qf-button '+cls,text);b.type='button';b.setAttribute('aria-label',text);b.addEventListener('click',fn);return b;}
function field(label,node){const wrap=el('div','qf-field'),lab=el('label','',label);if(!node.id)node.id='qf-'+Math.random().toString(36).slice(2);lab.htmlFor=node.id;node.setAttribute('aria-label',label);wrap.append(lab,node);return wrap;}
function safeDirty(){return !saving&&(!state.dirty||window.confirm('저장하지 않은 도면 편집이 있습니다. 버리고 이동할까요?'));}
function resetPlan(){hlLocal={label:false,strength:'light'};renderHlControls();floorToken++;imageToken++;state.floor=null;state.url='';state.clean=false;state.masks=[];state.position=null;state.vertices=[];state.selected=-1;state.dirty=false;readyImage=false;expectedPosition=null;draw();renderDocument();}
function resetResource(){resetAutoPrice(true);resourceToken++;state.resource=null;state.record=null;state.unit=null;state.units=[];state.floors=[];roomSelect.replaceChildren(new Option('호실 선택',''));floorList.replaceChildren();renderChips();resetPlan();}
const property=document.querySelector('.property-grid');if(!property)return;
let building=$(pre?'p-loc':'ui-location');
if(!building){building=el('input');building.id='qf-building';building.type='text';building.placeholder='건물명 또는 소재지';const g=el('div','ig qf-building-field'),lab=el('label','','소재지 · 건물');lab.htmlFor=building.id;const iw=el('div','iw');iw.append(building);g.append(lab,iw);property.prepend(g);}
if(!pre){/* 2026-12-12: 매매 01 매물 정보를 분양과 같은 두 줄로 맞춤 — 1줄 소재지·건물 / 층수 / 호실 / 업종, 2줄 자료실 호실 */const bg=building.closest('.ig'),fl=$('i-floor')?.closest('.ig'),rm=$('ui-room')?.closest('.ig'),bz=$('i-biz')?.closest('.ig');if(bg&&fl&&bz){property.classList.add('qf-sale-row');property.prepend(bg);bg.after(fl);if(rm)fl.after(rm);(rm||fl).after(bz);}}
building.setAttribute('aria-label','소재지 · 건물 검색 또는 직접 입력');building.setAttribute('autocomplete','off');building.setAttribute('role','combobox');building.setAttribute('aria-autocomplete','list');building.setAttribute('aria-expanded','false');
const suggestions=el('div','qf-suggestions');suggestions.id='qf-building-options';suggestions.hidden=true;suggestions.setAttribute('role','listbox');suggestions.setAttribute('aria-label','내 사무실 건물 검색 결과');building.setAttribute('aria-controls',suggestions.id);building.parentElement.append(suggestions);
const searchStatus=el('p','qf-help');building.closest('.ig')?.append(searchStatus);
const floorInput=el('input');floorInput.id='qf-floor';floorInput.type='text';floorInput.placeholder='예: 1, B1';floorInput.setAttribute('list','qf-floor-options');
const floorList=el('datalist');floorList.id='qf-floor-options';
const roomSelect=el('select');roomSelect.id='qf-room';roomSelect.append(new Option('호실 선택',''));
const selectors=el('div','qf-selectors');const floorField=field('도면 층',floorInput);floorField.style.display='none';floorField.setAttribute('aria-hidden','true');selectors.append(floorField,floorList,field('자료실 호실',roomSelect));property.append(selectors);
const floorId=prefix+'floor',floorChips=el('div','qf-floor-chips');floorChips.setAttribute('role','group');floorChips.setAttribute('aria-label','자료실 층 선택');/* 층 선택 버튼은 호실 입력 시 층수 자동 입력으로 대체되어 화면에 붙이지 않습니다. */
const toKey=v=>{const s=String(v==null?'':v).trim(),n=Number(s);return s===''||!Number.isFinite(n)||n===0?'':n<0?'B'+(-n):String(n);};const toNum=k=>/^B/i.test(k)?-Number(String(k).replace(/^B/i,'')):k;let floorSync=0;
const sortKeys=a=>a.sort((x,y)=>{const f=k=>/^B/i.test(k)?-Number(k.slice(1)):Number(k);return f(x)-f(y);});
function renderChips(){floorChips.replaceChildren();Array.from(floorList.options).forEach(o=>{const k=o.value,b=button(/^B/i.test(k)?'지하'+k.slice(1)+'층':k+'층',()=>setFloor(k),'qf-chip');b.setAttribute('aria-pressed',String(sameKey(k,state.floorKey)));floorChips.append(b);});floorChips.hidden=!floorChips.children.length;}
let planSection=Array.from(document.querySelectorAll('.input-section')).find(n=>n.querySelector('.section-number')?.textContent.trim()==='06');
if(!planSection){planSection=el('details','input-section option-card card');const summary=el('summary');summary.append(el('span','section-number','06'),document.createTextNode('평면도'));planSection.append(summary);document.querySelector('.inputs-stack').append(planSection);}
// Hide only the legacy plan UI; leave every original handler/function in place.
planSection.querySelectorAll('.fptab-bar,.field-help').forEach(n=>{n.hidden=true;n.setAttribute('aria-hidden','true');n.querySelectorAll('button,input').forEach(x=>x.disabled=true);});
planSection.append(root);document.documentElement.classList.add('qf-enabled');
const connectBtn=button('자료실 연결',()=>connect());const toolbar=el('div','qf-toolbar');
for(const [tool,text] of [['select','선택'],['mask','흰색 가리기'],['rectangle','호실 사각형'],['polygon','호실 다각형']]){const b=button(text,()=>setTool(tool));b.dataset.tool=tool;toolbar.append(b);}
const finishBtn=button('다각형 완료',finishPolygon),undoBtn=button('되돌리기',undo),deleteBtn=button('선택 삭제',removeSelection);toolbar.append(finishBtn,undoBtn,deleteBtn);
const warning=el('p','qf-warning');warning.textContent='정리 전 도면 – 손님 전달 전 가리기 확인';warning.hidden=true;
const help=el('p','qf-help','가리기는 드래그, 호실은 클릭 또는 드래그하세요. 다각형은 꼭짓점을 찍고 완료하세요.');
const stageWrap=el('div','qf-stage-wrap'),stage=el('div','qf-stage');stage.tabIndex=0;stage.setAttribute('role','application');stage.setAttribute('aria-label','도면 편집. 가리기는 드래그, 호실 사각형은 클릭 또는 드래그, 다각형은 꼭짓점 선택 후 완료');
const image=el('img','qf-image');image.alt='선택한 층 평면도';image.draggable=false;
const svgNS='http://www.w3.org/2000/svg';function svgNode(tag,attrs={}){const n=document.createElementNS(svgNS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
const overlay=svgNode('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true'});overlay.classList.add('qf-overlay');stage.append(image,overlay);stageWrap.append(stage);
const empty=el('p','qf-empty','건물과 층을 선택하거나 새 도면을 올려 주세요.');
const actions=el('div','qf-actions');const saveMaskBtn=button('가리기 저장',saveMasks,'qf-primary'),savePositionBtn=button('호실 표시 저장',savePosition,'qf-primary'),cleanBtn=button('고객 전달용 정리 완료',markClean);actions.append(saveMaskBtn,savePositionBtn,cleanBtn);
const fileInput=el('input');fileInput.type='file';fileInput.accept='image/*';fileInput.id='qf-upload';
const customerInput=el('input');customerInput.type='checkbox';customerInput.id='qf-customer';customerInput.checked=true;
const customerLabel=el('label','qf-check');customerLabel.append(customerInput,document.createTextNode('고객용 별도 도면'));
const uploadBtn=button('새 도면 올리기',upload),uploadBox=el('div','qf-upload');uploadBox.append(field('이미지 파일',fileInput),customerLabel,uploadBtn);
// 새 도면 올리기: 상가자료 층현황 화면이 Drive 도면을 불러오도록 고친 뒤 공개합니다. 코드는 그대로 두고 화면에서만 숨깁니다.
const SHOW_UPLOAD=true;if(!SHOW_UPLOAD){uploadBox.hidden=true;uploadBox.setAttribute('aria-hidden','true');fileInput.disabled=true;customerInput.disabled=true;uploadBtn.disabled=true;}
const dirtyNote=el('p','qf-help');const toast=el('div','qf-toast');toast.setAttribute('role','alert');toast.hidden=true;document.body.append(toast);let toastTimer=0;function showToast(text,error=false){toast.textContent=text;toast.classList.toggle('qf-error',error);toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},5000);}
const hlBox=el('div','qf-highlight');hlBox.setAttribute('role','group');hlBox.setAttribute('aria-label','호실 강조 표시 설정');
const hlTitle=el('span','qf-hl-title','호실 강조');const hlLabelWrap=el('label','qf-check'),hlLabelInput=el('input');hlLabelInput.type='checkbox';hlLabelInput.id='qf-hl-label';hlLabelWrap.append(hlLabelInput,document.createTextNode('호실 번호 표시'));
hlBox.append(hlTitle,hlLabelWrap);const hlButtons={};for(const [key,text] of [['border','테두리만'],['light','옅게'],['medium','보통']]){const b=button(text,()=>changeHighlight({strength:key}));b.dataset.hl=key;hlButtons[key]=b;hlBox.append(b);}
const hlNote=el('small','qf-hl-note','층별로 저장되어 상가자료·손님용 안내서에도 같이 적용됩니다.');hlBox.append(hlNote);
hlLabelInput.addEventListener('change',()=>changeHighlight({label:hlLabelInput.checked}));
function renderHlControls(){if(!hlReady)return;const s=hlApi().normalizeStyle(hlLocal);hlLabelInput.checked=s.label;for(const [k,b] of Object.entries(hlButtons))b.setAttribute('aria-pressed',String(k===s.strength));const off=hlSaving;hlLabelInput.disabled=off;Object.values(hlButtons).forEach(b=>{b.disabled=off;});}
async function changeHighlight(part){if(hlSaving)return;const before=hlApi().normalizeStyle(hlLocal),next=Object.assign({},before,part);hlLocal=next;renderHlControls();draw();renderDocument();const floor=state.floor;if(!floor||!connected){return;}hlSaving=true;renderHlControls();try{const token=floorToken,result=await api().saveHighlightStyle(floor,next);floor.highlight_style=result.highlight_style;state.floors.forEach(f=>{if(f.id===floor.id)f.highlight_style=result.highlight_style;});if(token===floorToken)say('호실 강조 설정 저장됨 · 이 층의 안내서에도 적용됩니다');}catch(e){if(state.floor===floor){hlLocal=before;}say(errorText(e),true);showToast('강조 설정 저장 실패: '+(e?.message||String(e)),true);}finally{hlSaving=false;renderHlControls();draw();renderDocument();}}
root.append(connectBtn,status,warning,toolbar,help,hlBox,empty,stageWrap,dirtyNote,actions,uploadBox);hlReady=true;renderHlControls();
const page=el('section','qf-page');page.id='qf-print-page';page.setAttribute('aria-label','평면도 두 번째 페이지');page.hidden=true;
const pageHead=el('header','qf-page-header'),pageTitle=el('h2'),pageRoom=el('p');pageHead.append(pageTitle,pageRoom);
const pageBody=el('div','qf-page-body'),pageCanvas=el('div','qf-page-canvas'),pageImage=el('img');pageImage.alt='고객 전달용 평면도';const pageOverlay=svgNode('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true'});pageOverlay.classList.add('qf-overlay');pageCanvas.append(pageImage,pageOverlay);pageBody.append(pageCanvas);
const pageFoot=el('footer','qf-page-footer','하이탑부동산 / 031-949-8969');page.append(pageHead,pageBody,pageFoot);
const pane=document.querySelector('.est-pane');pane.after(page);
// 2026-12-12: 평면도 업종 표시를 소장님이 직접 고르는 전환 버튼(화면에만, 인쇄·이미지에는 안 찍힘). 처음엔 자동 판단.
const bizBar=el('div','qf-biz-switch no-print');bizBar.setAttribute('role','group');bizBar.setAttribute('aria-label','평면도 업종 표시 방식');bizBar.hidden=true;
const bizBarLabel=el('span','qf-biz-switch-label','평면도 업종 표시');const bizBoxBtn=el('button','','업종 박스'),bizNumBtn=el('button','','번호표');[bizBoxBtn,bizNumBtn].forEach(b=>{b.type='button';});
const bizBarNote=el('small','qf-biz-switch-note','');bizBar.append(bizBarLabel,bizBoxBtn,bizNumBtn,bizBarNote);page.before(bizBar);
let bizManual=null,bizManualKey='';const bizKey=()=>building.value.trim()+'|'+(state.floorKey||'');
bizBoxBtn.addEventListener('click',()=>{bizManual='box';bizManualKey=bizKey();renderDocument();});
bizNumBtn.addEventListener('click',()=>{bizManual='num';bizManualKey=bizKey();renderDocument();});
function setDirty(){state.dirty=true;draw();renderDocument();}

const round2=v=>Math.round(v*100)/100;
let sampleCanvas=null,sampleFor='';
function loadSample(){const src=state.url;if(!src)return;if(sampleFor===src)return;sampleFor=src;sampleCanvas=null;const im=new Image();if(!/^data:/.test(src))im.crossOrigin='anonymous';im.onload=()=>{try{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);c.getContext('2d').getImageData(0,0,1,1);if(sampleFor===src)sampleCanvas=c;}catch(_){sampleCanvas=null;}};im.onerror=()=>{sampleCanvas=null;};im.src=src;}
// 가리기 영역 바로 바깥 테두리에서 가장 많이 나온 색 = 도면 바탕색 (상가자료 가리기와 같은 방식). 읽을 수 없으면 흰색.
function sampleColor(rect){loadSample();const c=sampleCanvas;if(!c)return '#ffffff';try{const g=c.getContext('2d'),W=c.width,H=c.height;const x0=Math.max(0,Math.floor(rect.x/100*W)-3),y0=Math.max(0,Math.floor(rect.y/100*H)-3),x1=Math.min(W-1,Math.ceil((rect.x+rect.w)/100*W)+3),y1=Math.min(H-1,Math.ceil((rect.y+rect.h)/100*H)+3);const counts=new Map();const add=(x,y)=>{const d=g.getImageData(x,y,1,1).data;const k=[d[0],d[1],d[2]].map(v=>Math.round(v/6)*6).join(',');counts.set(k,(counts.get(k)||0)+1);};const sx=Math.max(1,Math.floor((x1-x0)/60)),sy=Math.max(1,Math.floor((y1-y0)/60));for(let x=x0;x<=x1;x+=sx){add(x,y0);add(x,y1);}for(let y=y0;y<=y1;y+=sy){add(x0,y);add(x1,y);}let best='255,255,255',max=0;counts.forEach((n,k)=>{if(n>max){max=n;best=k;}});return '#'+best.split(',').map(v=>Math.min(255,Number(v)).toString(16).padStart(2,'0')).join('');}catch(_){return '#ffffff';}}
let history=[];function remember(){history.push({masks:json(state.masks),position:json(state.position)});if(history.length>50)history.shift();}
function undo(){if(state.vertices.length){state.vertices.pop();draw();return;}const prev=history.pop();if(!prev)return;state.masks=prev.masks;state.position=prev.position;state.selected=-1;setDirty();}
function removeSelection(){if(state.selected===-2){remember();state.position=null;}else if(state.selected>=0&&state.masks[state.selected]){remember();state.masks.splice(state.selected,1);}else return;state.selected=-1;setDirty();}
function setTool(tool){if(!['select','mask','rectangle','polygon'].includes(tool))return;state.tool=tool;state.vertices=[];drag=null;draw();}
function finishPolygon(){if(state.vertices.length<3){say('꼭짓점을 3개 이상 선택해 주세요.',true);return;}remember();state.position=makePosition(state.vertices);state.vertices=[];state.selected=-2;setDirty();}
function makePosition(points){return {x:points.reduce((s,p)=>s+p.x,0)/points.length,y:points.reduce((s,p)=>s+p.y,0)/points.length,points:points.map(p=>({x:clamp(p.x),y:clamp(p.y)}))};}
function rectangle(a,b){return [{x:a.x,y:a.y},{x:b.x,y:a.y},{x:b.x,y:b.y},{x:a.x,y:b.y}];}
function point(event){const r=stage.getBoundingClientRect();return{x:clamp((event.clientX-r.left)/r.width*100),y:clamp((event.clientY-r.top)/r.height*100)};}
stage.addEventListener('pointerdown',e=>{if(!readyImage||saving||e.button!==0)return;const p=point(e);if(state.tool==='select'){const mask=e.target.closest?.('[data-mask]');state.selected=mask?Number(mask.dataset.mask):e.target.closest?.('[data-position]')?-2:-1;draw();return;}if(state.tool==='polygon'){state.vertices.push(p);draw();return;}drag=p;stage.setPointerCapture(e.pointerId);e.preventDefault();});
stage.addEventListener('pointerup',e=>{if(!drag)return;const start=drag,end=point(e);drag=null;const x=Math.min(start.x,end.x),y=Math.min(start.y,end.y),w=Math.abs(start.x-end.x),h=Math.abs(start.y-end.y);remember();if(state.tool==='mask'){if(w<.3||h<.3){history.pop();return;}state.masks.push({x:round2(x),y:round2(y),w:round2(w),h:round2(h),color:sampleColor({x,y,w,h})});state.selected=state.masks.length-1;}else {state.position=makePosition(w<1&&h<1?rectangle({x:clamp(start.x-4),y:clamp(start.y-3)},{x:clamp(start.x+4),y:clamp(start.y+3)}):rectangle({x,y},{x:x+w,y:y+h}));state.selected=-2;}setDirty();});
stage.addEventListener('pointercancel',()=>drag=null);stage.addEventListener('keydown',e=>{if(e.key==='Escape'){state.vertices=[];state.selected=-1;draw();}if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeSelection();}if(e.key==='Enter'&&state.tool==='polygon')finishPolygon();});
function currentHighlight(){return hlApi().normalizeStyle(state.floor?hlLocal:hlLocal);}
// 호실 숫자 뒤에 '호'를 붙여 표시 (입력값은 그대로)
function roomLabel(){const v=$(pre?'p-room':'ui-room')?.value||'';return typeof window.formatRoomLabel==='function'?window.formatRoomLabel(v):v;}
function addPosition(target,pos,label,selected=false){const api=hlApi(),host=target.parentElement;host?.querySelectorAll(':scope > [data-fph-badge]').forEach(n=>n.remove());if(!pos)return;const style=currentHighlight(),attrs=api.polygonAttrs(pos,style);if(!attrs)return;const shape=svgNode('polygon',attrs);if(selected)shape.classList.add('qf-selected');target.append(shape);if(style.label&&label&&host)host.insertAdjacentHTML('beforeend',api.badgeHtml(pos,label,{fontSize:target===overlay?'9.5px':'2.9mm'}));}
function bizCenter(pos){if(isFinite(Number(pos?.x))&&isFinite(Number(pos?.y)))return {x:clamp(pos.x),y:clamp(pos.y)};let pts=null;try{pts=hlApi().points(pos);}catch{}if(!pts||!pts.length)return null;const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);return {x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2};}
function bizBox(host,pos,text){const c=bizCenter(pos);if(!c)return;const t=el('span','qf-industry-box',text);t.setAttribute('aria-hidden','true');t.style.left=c.x+'%';t.style.top=c.y+'%';host.append(t);return t;}
// 2026-12-12 소장님 요청: 월드스퀘어처럼 가로폭이 좁아 업종 박스가 서로 겹치면, 인쇄용 평면도는
// 칸 안에 작은 번호만 찍고 평면도 아래에 '번호 · 호수 · 업종' 표를 붙임. 안 겹치는 건물은 지금처럼 박스 그대로.
function bizLegendReset(){pageBody.classList.remove('qf-legend-mode');pageBody.style.removeProperty('--qf-plan-h');pageBody.querySelectorAll(':scope > .qf-biz-legend').forEach(n=>n.remove());pageCanvas.querySelectorAll(':scope > .qf-biz-num').forEach(n=>n.remove());}
function bizCrowded(host,list){const hr=host.getBoundingClientRect();if(!hr.width||!hr.height)return false;const live=list.filter(e=>e.el),rs=live.map(e=>e.el.getBoundingClientRect());if(rs.some(r=>!r.width))return false;for(let i=0;i<rs.length;i++){const r=rs[i];if(r.left<hr.left-1||r.right>hr.right+1)return true;
  // 칸보다 박스가 훨씬 넓으면(30% 넘게) 칸을 넘은 것으로 봄
  if(Array.isArray(live[i].pos?.points)){let pts=null;try{pts=hlApi().points(live[i].pos);}catch{}if(pts&&pts.length){const xs=pts.map(p=>p.x),w=(Math.max(...xs)-Math.min(...xs))/100*hr.width;if(w>0&&r.width>w*1.3)return true;}}for(let j=0;j<i;j++){const o=rs[j];if(r.left<o.right-1&&o.left<r.right-1&&r.top<o.bottom-1&&o.top<r.bottom-1)return true;}}return false;}
function bizNumbers(host,list){host.querySelectorAll(':scope > .qf-industry-box').forEach(n=>n.remove());const fmt=v=>{const t=String(v||'').trim();return t&&typeof window.formatRoomLabel==='function'?window.formatRoomLabel(t):t;};
 const rows=list.filter(e=>bizCenter(e.pos)).sort((a,b)=>String(a.room).localeCompare(String(b.room),'ko',{numeric:true}));if(!rows.length)return;
 const legend=el('ol','qf-biz-legend');legend.setAttribute('aria-label','호실별 업종');
 rows.forEach((e,i)=>{const c=bizCenter(e.pos),no=String(i+1);const dot=el('span','qf-biz-num'+(e.own?' own':''),no);dot.setAttribute('aria-hidden','true');dot.style.left=c.x+'%';dot.style.top=c.y+'%';host.append(dot);
  const li=el('li',e.own?'own':'');li.append(el('span','qf-biz-num'+(e.own?' own':''),no),el('span','qf-biz-text',[fmt(e.room),e.biz].filter(Boolean).join(' · ')));if(e.own)li.append(el('small','qf-biz-tag','견적 호실'));legend.append(li);});
 const cols=rows.length>6?3:2,lines=Math.ceil(rows.length/cols);legend.style.setProperty('--qf-legend-cols',cols);
 pageBody.classList.add('qf-legend-mode');pageBody.style.setProperty('--qf-plan-h',Math.max(90,205-(lines*8.5+10))+'mm');pageBody.append(legend);}
function paint(target,editing){target.replaceChildren();if(!window.FloorPlanMasks)throw new Error('도면 가리기 공통 모듈을 불러오지 못했습니다. 새로고침해 주세요.');window.FloorPlanMasks.appendTo(target,state.masks,{selectedIndex:editing?state.selected:-1,selectedClass:'qf-selected'});
 // Only industry text is projected from other rooms. No raw room data enters the SVG.
 // 2026-12-12: 업종은 늘어나지 않게 SVG 대신 도면 위 HTML 색깔 박스로 표시
 const bizHost=target.parentElement;bizHost?.querySelectorAll(':scope > .qf-industry-box').forEach(n=>n.remove());
 const bizList=[];state.units.filter(u=>u!==state.unit&&sameKey(keyOf(u),state.floorKey)).forEach(u=>{const pos=positionOf(u),v=values(u),biz=String(v.biz||'');if(!pos||!biz||!bizHost)return;bizList.push({pos,biz,room:v.room||'',own:false,el:bizBox(bizHost,pos,biz)});});
 // 2026-12-12: 견적 호실(예: 404호)도 입력한 업종을 같은 초록 박스로 표시
 {const own=($(prefix+'biz')?.value||'').trim()||String(state.unit?values(state.unit).biz||'':'').trim();if(state.position&&own&&bizHost)bizList.push({pos:state.position,biz:own,room:roomLabel(),own:true,el:bizBox(bizHost,state.position,own)});}
 if(target===pageOverlay){bizLegendReset();if(bizManual&&bizManualKey!==bizKey())bizManual=null;const auto=!!bizHost&&bizCrowded(bizHost,bizList),useNum=bizManual?bizManual==='num':auto;if(useNum&&bizHost)bizNumbers(bizHost,bizList);
  bizBar.hidden=!bizList.length;bizBoxBtn.setAttribute('aria-pressed',String(!useNum));bizNumBtn.setAttribute('aria-pressed',String(useNum));bizBarNote.textContent=bizManual?'직접 선택함':'자동 선택'+(auto?' (박스가 겹쳐 번호표)':'');}
 addPosition(target,state.position,roomLabel(),editing&&state.selected===-2);
 if(editing&&state.vertices.length){target.append(svgNode('polyline',{points:state.vertices.map(p=>p.x+','+p.y).join(' '),class:'qf-draft'}));state.vertices.forEach(p=>target.append(svgNode('circle',{cx:p.x,cy:p.y,r:.65,class:'qf-vertex'})));}}
function draw(){saveMaskBtn.textContent=saving&&savingKind==='masks'?'저장 중…':'가리기 저장';savePositionBtn.textContent=saving&&savingKind==='position'?'저장 중…':'호실 표시 저장';root.classList.toggle('qf-busy',saving);root.setAttribute('aria-busy',String(saving));[building,floorInput,roomSelect,connectBtn].forEach(n=>{n.disabled=saving;});customerInput.disabled=!state.floor||saving;const has=!!state.url;stageWrap.hidden=!has;empty.hidden=has;warning.hidden=!has||state.clean;toolbar.querySelectorAll('[data-tool]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.tool===state.tool));b.disabled=!readyImage||saving;});finishBtn.disabled=state.vertices.length<3||saving;undoBtn.disabled=(!history.length&&!state.vertices.length)||saving;deleteBtn.disabled=state.selected===-1||saving;saveMaskBtn.disabled=!state.floor||!state.dirty||saving;savePositionBtn.disabled=!state.floor||!state.unit||!state.dirty||saving;cleanBtn.disabled=!state.floor||state.clean||state.dirty||saving;dirtyNote.textContent=state.dirty?'저장하지 않은 편집 내용이 있습니다.':'도면 편집은 저장 버튼을 눌러야 자료실에 반영됩니다.';paint(overlay,true);}
function renderDocument(){const doc=pane.querySelector('.briefing-doc');if(doc){let line=doc.querySelector('.qf-location-line');const text=[building.value.trim(),state.floorKey?state.floorKey+'층':''].filter(Boolean).join(' · ');if(text){if(!line){line=el('p','qf-location-line');const head=doc.querySelector('.brief-header');head?.insertBefore(line,head.querySelector('.brief-subtitle'));}line.textContent=text;}else line?.remove();doc.querySelectorAll('#fp-area').forEach(n=>{n.hidden=true;n.style.display='none';});}
 const has=!!state.url&&readyImage;page.hidden=!has;if(!has)bizBar.hidden=true;document.documentElement.classList.toggle('qf-has-plan',has);if(!has)return;pageTitle.textContent=(building.value.trim()||'건물')+' '+(state.floorKey||'')+'층 평면도';pageRoom.textContent=roomLabel();if(pageImage.getAttribute('src')!==state.url)pageImage.src=state.url;pageCanvas.style.aspectRatio=image.naturalWidth+' / '+image.naturalHeight;pageCanvas.style.setProperty('--qf-ratio',String(image.naturalWidth/image.naturalHeight));paint(pageOverlay,false);scalePage();}
function scalePage(){if(page.hidden)return;const width=pane.clientWidth||page.parentElement.clientWidth;const scale=Math.min(1,Math.max(.1,width/(210*96/25.4)));page.style.setProperty('--qf-page-scale',scale);}
window.addEventListener('resize',scalePage);window.addEventListener('beforeprint',renderDocument);window.QuoteFloorRefresh=renderDocument;
const renderName=pre?'renderPresale':'renderSale',originalRender=window[renderName];if(typeof originalRender==='function'){window[renderName]=function(){const result=originalRender.apply(this,arguments);renderDocument();return result;};}
// ---- 할인 전 가격 자동 입력 (표시용 · 계산 미반영) ----
const origEl=$('ui-original-price'),priceEl=$(pre?'p-oprice':'i-price');
const autoNote=el('small','qf-auto-note','자료실 가격 자동 입력됨');autoNote.hidden=true;autoNote.setAttribute('role','status');origEl?.closest('.ig')?.append(autoNote);
const digitsOf=v=>Number(String(v==null?'':v).replace(/[^\d]/g,''))||0;
function setOrig(value){if(!origEl)return;filling++;origEl.value=value?Number(value).toLocaleString('ko-KR'):'';origEl.dispatchEvent(new Event('input',{bubbles:true}));filling--;}
function resetAutoPrice(clearAll){if(!autoReady)return;if(autoOrig&&origEl)setOrig(0);autoOrig=false;autoNote.hidden=true;if(clearAll){libPrice=null;origTouched=false;}}
function syncAutoPrice(){if(filling||!origEl||!libPrice)return;const cur=digitsOf(priceEl?.value);if(cur>0&&cur<libPrice){if(!origTouched&&(!origEl.value.trim()||autoOrig)){setOrig(libPrice);autoOrig=true;autoNote.hidden=false;}}else if(autoOrig){setOrig(0);autoOrig=false;autoNote.hidden=true;}}
autoReady=true;priceEl?.addEventListener('input',syncAutoPrice);
origEl?.addEventListener('input',()=>{if(filling)return;origTouched=true;autoOrig=false;autoNote.hidden=true;});
document.querySelector('.reset-button')?.addEventListener('click',()=>{autoOrig=false;libPrice=null;origTouched=false;autoNote.hidden=true;});
function calculate(){const fn=window[pre?'calculatePresale':'calculateSale'];if(typeof fn==='function')fn();else renderDocument();}
function fill(id,value,events=true){const node=$(id);if(!node)return;node.value=value==null?'':String(value);if(events){node.dispatchEvent(new Event('input',{bubbles:true}));node.dispatchEvent(new Event('change',{bubbles:true}));}}
/* 2026-12-12: 자료실 면적(m²·평)은 소수점 둘째 자리까지만 입력칸에 표시 */function area2(key,val){if(!/^(supply|exclusive)(M2|Py)$/.test(key)||String(val).trim()==='')return val;const n=Number(val);return Number.isFinite(n)?n.toFixed(2):val;}
function fillUnit(unit){resetAutoPrice(false);filling++;state.unit=unit;const v=values(unit);const ids={price:pre?'p-oprice':'i-price',deposit:prefix+'deposit',rent:prefix+'rent',supplyM2:prefix+'supply-m2',supplyPy:prefix+'supply-py',exclusiveM2:prefix+'priv-m2',exclusivePy:prefix+'priv-py'};
 for(const [key,id]of Object.entries(ids)){const n=$(id);if(!n)continue;const val=v[key];fill(id,val==null?'':(['price','deposit','rent'].includes(key)?Number(val).toLocaleString('ko-KR',{maximumFractionDigits:2}):area2(key,val)));}
 // Area sync listeners are unchanged; restore both supplied dimensions after their events.
 for(const k of ['supplyM2','supplyPy','exclusiveM2','exclusivePy'])if(v[k]!=null)fill(ids[k],area2(k,v[k]),false);
 fill(pre?'p-room':'ui-room',v.room||'');fill(prefix+'biz',v.biz||'');fill(prefix+'floor',/^B/i.test(state.floorKey)?-Number(state.floorKey.replace(/^B/i,'')):state.floorKey);
 const sources=Array.isArray(v.sources)?v.sources.join(' · '):'';for(const id of [ids.price,ids.deposit,ids.rent]){const n=$(id);if(!n)continue;let note=n.closest('.ig')?.querySelector('.qf-source');if(!note){note=el('small','qf-source');n.closest('.ig')?.append(note);}note.textContent=sources?'원자료: '+sources:'원자료 필드 미확인';}
 filling--;libPrice=(Number(String(ids.price?$(ids.price)?.value:'').replace(/[^\d]/g,''))||null);origTouched=!!origEl?.value.trim();state.position=positionOf(unit);expectedPosition=json(state.position);history=[];state.dirty=false;draw();calculate();}
function populateRooms(){renderChips();roomSelect.replaceChildren(new Option('호실 선택',''));state.units.forEach((u,i)=>{if(sameKey(keyOf(u),state.floorKey)){const v=values(u);roomSelect.append(new Option([v.room||'호실 미확인',v.biz,state.showAll?'['+(u['구분']||'구분 없음')+']':''].filter(Boolean).join(' · '),String(i)));}});}
function chooseFloor(){const originals=state.floors.filter(f=>!customerOf(f)&&keys(floorName(f)).some(k=>sameKey(k,state.floorKey)));const original=originals[0];return state.floors.find(f=>customerOf(f)&&originals.some(o=>String(o.id)===customerOf(f)))||state.floors.find(f=>customerOf(f)&&keys(floorName(f)).some(k=>sameKey(k,state.floorKey)))||original||null;}
async function loadFloor(){const token=++floorToken;state.floor=chooseFloor();hlLocal=hlApi().styleOf(state.floor,state.floors);renderHlControls();state.url='';readyImage=false;state.masks=[];state.position=null;state.dirty=false;history=[];expectedPosition=null;draw();renderDocument();if(!state.floor){say('이 층에 등록된 도면이 없습니다. 새 도면을 올릴 수 있습니다.');return;}const floor=state.floor;try{const result=await api().loadFloor(floor);if(token!==floorToken)return;state.url=result.url||'';state.clean=!!result.clean;state.masks=json(parse(floor.masks)||parse(floor.mask_rects)||[]);if(!Array.isArray(state.masks))state.masks=[];state.position=positionOf(state.unit);expectedPosition=json(state.position);const it=++imageToken;image.onload=()=>{if(it!==imageToken||token!==floorToken)return;readyImage=true;loadSample();draw();renderDocument();};image.onerror=()=>{if(it!==imageToken)return;readyImage=false;say('도면 이미지를 불러오지 못했습니다. 입력한 견적은 유지됩니다.',true);renderDocument();};image.src=state.url;say(result.customerOf?'고객용 도면을 불러왔습니다.':'도면을 불러왔습니다.');draw();}catch(e){if(token===floorToken)say(errorText(e),true);}}
async function selectResource(resource){if(!safeDirty())return;state.directInput=false;state.uploadedFloorIds=[];resetResource();if(planSection.tagName==='DETAILS')planSection.open=true;const token=resourceToken;building.value=resource.name||'';suggestions.hidden=true;building.setAttribute('aria-expanded','false');say('건물 자료를 불러오는 중입니다.');try{state.showAll=!!resource.showAll;const r=await api().select(resource.id,{all:!!resource.showAll});if(token!==resourceToken)return;state.resource=r.resource||resource;state.record=r.record;state.units=r.units||[];state.floors=r.floors||[];const all=new Set();state.units.forEach(u=>{const k=keyOf(u);if(k)all.add(k);});state.floors.forEach(f=>keys(floorName(f)).forEach(k=>all.add(String(k))));const list=sortKeys(Array.from(all));floorList.replaceChildren(...list.map(k=>new Option(k+'층',k)));const want=toKey($(floorId)?.value);state.floorKey=list.find(k=>sameKey(k,want))||list[0]||'';floorInput.value=state.floorKey;fill(pre?'p-room':'ui-room','');floorSync++;fill(floorId,state.floorKey?toNum(state.floorKey):'');floorSync--;populateRooms();calculate();await loadFloor();}catch(e){if(token===resourceToken)say(errorText(e),true);}}
function search(){const q=building.value.trim().toLocaleLowerCase();suggestions.replaceChildren();const found=state.resources.filter(r=>!q||String(r.name).toLocaleLowerCase().includes(q)).slice(0,30);for(const r of found){const kind=String(r.kind||r.category||'');const label=/오피스텔|officetel/i.test(kind)?'오피스텔':/상가|commercial|retail|shop/i.test(kind)?'상가':'기타';const b=button((r.name||'건물')+' · '+label+(r.category?' ('+r.category+')':'')+' · '+(r.office||state.office||''),()=>selectResource(r));b.setAttribute('role','option');suggestions.append(b);if(r.mixed){const b2=button((r.name||'건물')+' · '+label+(r.category?' ('+r.category+')':'')+' · 이 건물 전체 호실 보기',()=>selectResource(Object.assign({},r,{showAll:true})));b2.setAttribute('role','option');b2.classList.add('qf-all-units');suggestions.append(b2);}}suggestions.hidden=!found.length;building.setAttribute('aria-expanded',String(!!found.length));searchStatus.textContent=connected?(found.length?'내 사무실 자료만 표시됩니다.':'검색 결과 없음 · 직접 입력 가능합니다.'):'연결 전에도 직접 입력할 수 있습니다.';}
building.addEventListener('focus',()=>{search();if(!connected)connect().then(()=>{if(document.activeElement===building)search();});});building.addEventListener('input',()=>{state.directInput=true;resetResource();state.floorKey='';floorInput.value='';fill(pre?'p-room':'ui-room','');document.querySelectorAll('.qf-source').forEach(n=>n.remove());say('직접 입력 중입니다. 기존 금액 입력은 유지됩니다.');search();calculate();});building.addEventListener('keydown',e=>{if(e.key==='Escape'){suggestions.hidden=true;building.setAttribute('aria-expanded','false');}if(e.key==='ArrowDown'){e.preventDefault();suggestions.querySelector('button')?.focus();}});
suggestions.addEventListener('keydown',e=>{const options=Array.from(suggestions.querySelectorAll('button')),i=options.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();options[(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();}if(e.key==='Escape'){suggestions.hidden=true;building.focus();}});
document.addEventListener('click',e=>{if(e.target!==building&&!suggestions.contains(e.target)){suggestions.hidden=true;building.setAttribute('aria-expanded','false');}});
async function setFloor(k){if(!safeDirty()){floorSync++;fill(floorId,state.floorKey?toNum(state.floorKey):'');floorSync--;return;}state.floorKey=String(k||'');floorInput.value=state.floorKey;state.unit=null;fill(pre?'p-room':'ui-room','');floorSync++;fill(floorId,state.floorKey?toNum(state.floorKey):'');floorSync--;populateRooms();calculate();if(!state.resource){draw();renderDocument();return;}await loadFloor();}
$(floorId)?.addEventListener('change',()=>{if(floorSync)return;const k=toKey($(floorId).value);if(k===state.floorKey)return;setFloor(k);});
roomSelect.addEventListener('change',()=>{if(!safeDirty())return;const unit=state.units[Number(roomSelect.value)];if(roomSelect.value===''||!unit){state.unit=null;state.position=null;expectedPosition=null;draw();renderDocument();return;}fillUnit(unit);});
$(pre?'p-room':'ui-room')?.addEventListener('input',()=>{if(state.unit&&String(values(state.unit).room||'')!==$(pre?'p-room':'ui-room').value){state.unit=null;state.position=null;expectedPosition=null;roomSelect.value='';}renderDocument();});
let floorManual=false;$(floorId)?.addEventListener('input',e=>{if(e.isTrusted)floorManual=true;});
$(pre?'p-room':'ui-room')?.addEventListener('input',()=>{const v=String($(pre?'p-room':'ui-room').value||'').normalize('NFKC').trim();if(!v){floorManual=false;return;}if(floorManual||state.dirty||saving)return;const m=v.match(/^(B\d+|\d{3,})/i);if(!m)return;let k='';try{k=String(api().roomFloor({'호수':m[1]})||'');}catch{}if(!k||k===state.floorKey)return;state.floorKey=k;floorInput.value=k;floorSync++;fill(floorId,toNum(k));floorSync--;if(state.resource){populateRooms();loadFloor();}else{draw();renderDocument();}});
function errorText(e){return (e?.message||String(e)||'처리 실패')+' · 입력한 견적은 유지됩니다.';}
let connecting=null;
function connect(){if(connecting)return connecting;connecting=(async()=>{if(!api()){say('자료실 연결 모듈을 찾을 수 없습니다. 직접 입력은 가능합니다.',true);return;}connectBtn.disabled=true;try{const result=await api().connect();state.office=result.office||'';state.resources=result.resources||[];connected=true;searchStatus.textContent=(result.label||'내 사무실')+' · 건물 검색 가능';say('자료실 연결 완료');}catch(e){connected=false;searchStatus.textContent='자료실 연결 안 됨: '+(e?.message||'알 수 없는 오류')+' (건물 칸을 다시 누르면 재연결을 시도합니다)';say(errorText(e),true);}finally{connectBtn.disabled=false;connecting=null;}})();return connecting;}
async function savingTask(fn){if(saving)return;saving=true;say('저장 중… 잠시만 기다려 주세요. 끝날 때까지 다른 곳을 누르지 마세요.');draw();try{await fn();showToast(status.textContent||'저장 완료');}catch(e){say(errorText(e),true);showToast('저장 실패: '+(e?.message||String(e)),true);}finally{saving=false;draw();renderDocument();}}
async function saveMasks(){if(!state.floor||saving)return;savingKind='masks';await savingTask(async()=>{const token=floorToken,result=await api().saveMasks(state.floor,json(state.masks));if(token!==floorToken)return;if(!result?.backupId)throw new Error('백업 확인 실패. 저장 완료로 표시하지 않습니다');state.floor=result.floor||state.floor;state.floor.masks=json(state.masks);state.clean=false;state.dirty=JSON.stringify(state.position)!==JSON.stringify(expectedPosition);history=[];say('가리기 저장 완료 · 백업 생성됨');});}
async function savePosition(){if(!state.floor||!state.unit||saving)return;savingKind='position';await savingTask(async()=>{const token=floorToken,unit=state.unit,result=await api().savePosition({floor:state.floor,record:state.record,unitIndex:unit._index,floorKey:state.floorKey,position:json(state.position),expectedPosition:json(expectedPosition)});if(token!==floorToken||unit!==state.unit)return;if(!result?.backupId)throw new Error('백업 확인 실패. 저장 완료로 표시하지 않습니다');expectedPosition=json(result.position);state.position=json(result.position);if(!unit.plan_positions||typeof unit.plan_positions!=='object')unit.plan_positions={};if(!unit.plan_positions[state.floor.id])unit.plan_positions[state.floor.id]={};unit.plan_positions[state.floor.id][state.floorKey]=json(result.position);state.dirty=JSON.stringify(state.masks)!==JSON.stringify(parse(state.floor.masks)||[]);history=[];say('호실 표시 저장 완료 · 백업 생성됨');});}
async function markClean(){if(!state.floor||state.dirty||saving)return;savingKind='clean';await savingTask(async()=>{const token=floorToken,result=await api().setClean(state.floor.id,true);if(token!==floorToken)return;if(result?.clean!==true)throw new Error('정리 완료 확인 실패');state.clean=true;say('고객 전달용 정리 완료');});}
async function upload(){const file=fileInput.files?.[0];if(!file){say('이미지 파일을 선택해 주세요.',true);return;}if(!building.value.trim()||!state.floorKey){say('건물명과 도면 층을 먼저 입력해 주세요.',true);return;}if(!safeDirty())return;await savingTask(async()=>{const token=resourceToken,result=await api().upload({resourceId:state.resource?.id,buildingName:building.value.trim(),floorKey:state.floorKey,originalFloorId:customerOf(state.floor)||state.floor?.id,customer:customerInput.checked&&!!state.floor,file});if(token!==resourceToken)return;if(!result?.floor)throw new Error('업로드 결과 확인 실패');state.uploadedFloorIds.push(result.floor.id);if(result.resource)state.resource=result.resource;state.floors=state.floors.filter(f=>f.id!==result.floor.id);state.floors.push(result.floor);fileInput.value='';await loadFloor();say('새 도면 등록 완료');});}
// 브라우저 알림창(confirm)은 크롬에서 차단되면 아무 표시 없이 인쇄가 멈춰서, 화면 안 안내창으로 묻는다 (2026-12-25)
const originalPrint=window.print.bind(window);let printAsk=null;
function askPrint(){
 if(!printAsk){
  printAsk=document.createElement('dialog');printAsk.className='qf-print-ask no-print';printAsk.setAttribute('aria-labelledby','qf-print-ask-title');
  printAsk.innerHTML='<h2 id="qf-print-ask-title">평면도를 확인해 주세요</h2><p>이 도면은 아직 고객 전달용으로 정리되지 않았습니다. 다른 호실의 가격이나 임대조건이 보일 수 있어요.</p><div><button type="button" class="qf-button" data-no>취소</button><button type="button" class="qf-button qf-primary" data-yes>그래도 인쇄</button></div>';
  printAsk.querySelector('[data-no]').addEventListener('click',()=>printAsk.close());
  printAsk.querySelector('[data-yes]').addEventListener('click',()=>{printAsk.close();originalPrint();});
  document.body.append(printAsk);
 }
 if(!printAsk.open)printAsk.showModal();
}
window.print=function(){if(state.url&&readyImage&&!state.clean){askPrint();return;}return originalPrint();};
window.addEventListener('beforeunload',e=>{if(state.dirty||saving){e.preventDefault();e.returnValue='';}});
document.querySelector('.reset-button')?.addEventListener('click',()=>{resetResource();building.value='';state.floorKey='';floorInput.value='';calculate();});

function registrationContext(){
 const read=id=>$(id)?.value?.trim()||'';
 const name=building.value.trim(),room=read(pre?'p-room':'ui-room');
 const value=id=>read(id).replace(/,/g,'');
 return {eligible:state.directInput&&!state.unit&&!!name&&!!room&&!saving,office:state.office,mode,name,room,
  floor:read(prefix+'floor')||state.floorKey,biz:read(prefix+'biz'),
  supplyM2:value(prefix+'supply-m2'),supplyPy:value(prefix+'supply-py'),exclusiveM2:value(prefix+'priv-m2'),exclusivePy:value(prefix+'priv-py'),
  deposit:value(prefix+'deposit'),rent:value(prefix+'rent'),price:value('ui-original-price')||value(pre?'p-oprice':'i-price'),
  sourceFloorIds:[...new Set(state.uploadedFloorIds)],masks:json(state.masks),position:json(state.position),floorKey:state.floorKey,floorId:state.floor?.id||null};
}
async function adoptRegistration(result){
 const connection=await api().connect();state.office=connection.office;state.resources=connection.resources||[];connected=true;
 const selected=await api().select(result.resource.id,{all:true});
 state.resource=selected.resource;state.record=selected.record;state.units=selected.units||[];state.floors=selected.floors||[];
 const wanted=result.unit;state.unit=state.units.find(u=>String(u.호수)===String(wanted.호수)&&String(u.층)===String(wanted.층));
 if(!state.unit)throw new Error('등록된 호실 연결을 확인하지 못했습니다. 상가자료에서 확인해 주세요.');
 building.value=state.resource.name;state.floorKey=String(wanted.층||'').replace(/층/g,'');floorInput.value=state.floorKey;
 fill(pre?'p-room':'ui-room',wanted.호수,false);state.directInput=false;state.uploadedFloorIds=[];state.dirty=false;
 floorList.replaceChildren(...sortKeys([...new Set([...state.units.map(keyOf),...state.floors.flatMap(f=>keys(floorName(f)))].filter(Boolean))]).map(k=>new Option(k+'층',k)));
 populateRooms();roomSelect.value=String(state.units.indexOf(state.unit));await loadFloor();draw();renderDocument();
 document.dispatchEvent(new CustomEvent('quote-registration-contextchange'));
}
async function loadExistingRoom(resourceId,room,floor){
 if(!connected)await connect();const resource=state.resources.find(r=>r.id===resourceId);
 if(!resource)throw new Error('기존 건물을 검색에서 다시 찾아 주세요.');await selectResource(resource);
 const norm=v=>String(v||'').normalize('NFKC').replace(/\s|호|층/g,'').toUpperCase();
 const unit=state.units.find(u=>norm(u.호수)===norm(room)&&(!floor||norm(u.층||keyOf(u))===norm(floor)));
 if(unit){state.floorKey=String(unit.층||keyOf(unit));floorInput.value=state.floorKey;populateRooms();roomSelect.value=String(state.units.indexOf(unit));fillUnit(unit);await loadFloor();}
 document.dispatchEvent(new CustomEvent('quote-registration-contextchange'));
}
window.QuoteFloorUI={registrationContext,adoptRegistration,loadExistingRoom,state,refresh:()=>{draw();renderDocument();},setTool,connect};
draw();renderDocument();connect();
})();
