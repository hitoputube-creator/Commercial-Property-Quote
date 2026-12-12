/* A4 briefing presentation. Financial values are supplied by the existing calculator. */
(function(){
'use strict';
const pre=!!document.getElementById('mode-presale'),id=x=>document.getElementById(x),pane=document.querySelector('.est-pane');
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const field=x=>id(x)?.value.trim()||'';
const clean=x=>x&&x!=='-'?String(x):'';
// 호실 표기: 숫자로 끝나면 '호'를 붙임 (401 → 401호, 401호는 그대로). 입력값은 바꾸지 않음
const roomText=window.formatRoomLabel||(v=>{const s=String(v==null?'':v).normalize('NFKC').trim();return !s?'':/\d$/.test(s)?s+'호':s;});if(!window.formatRoomLabel)window.formatRoomLabel=roomText;
const amount=n=>Math.round(n).toLocaleString('ko-KR')+' 원';
const compact=n=>n>=1e8?(n/1e8).toLocaleString('ko-KR',{maximumFractionDigits:2})+'억':n>=1e4?(n/1e4).toLocaleString('ko-KR',{maximumFractionDigits:0})+'만원':Math.round(n).toLocaleString('ko-KR')+'원';
const customize=id('ui-title').closest('details');customize.classList.add('inline-customize');customize.querySelector('.section-number')?.remove();document.querySelector('.property-grid').closest('section').append(customize);
id('ui-title').placeholder=pre?'예: 401호 분양 브리핑 견적서':'예: 101호 매매 브리핑 견적서';
const customGrid=customize.querySelector('.customize-grid');
if(!pre){const g=node('div','ig'),label=node('label','','호실'),wrap=node('div','iw'),input=node('input');input.type='text';input.id='ui-room';input.placeholder='예: 401';input.maxLength=30;input.setAttribute('aria-label','호실');label.htmlFor=input.id;wrap.append(input);g.append(label,wrap);customGrid.prepend(g);}
const options=document.querySelector('.options-row');if(options.querySelectorAll('details').length===0)options.classList.add('only-reset');else options.classList.add('two-options');
let latest=null,frame=0;
function fit(){const doc=pane.querySelector('.briefing-doc');if(!doc)return;doc.classList.remove('brief-tight','brief-extra-tight');const over=()=>doc.querySelector('.brief-footer').getBoundingClientRect().bottom>doc.getBoundingClientRect().bottom+.6||doc.scrollHeight>doc.clientHeight+1;for(const cls of ['brief-tight','brief-extra-tight']){if(!over())break;doc.classList.add(cls);}doc.dataset.printFits=String(!over());}
function scheduleFit(){cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);}
window.addEventListener('beforeprint',fit);window.addEventListener('afterprint',scheduleFit);new ResizeObserver(scheduleFit).observe(pane);document.fonts.ready.then(scheduleFit);
function row(table,label,value,cls){const r=node('tr',cls),th=node('th','',label),td=node('td','amount',value);th.scope='row';r.append(th,td);table.tBodies[0].append(r);return r;}
function table(){const t=node('table','brief-table');t.append(node('tbody'));return t;}
function section(title){const s=node('section','brief-section'),t=table();s.append(node('h3','',title),t);return {s,t};}
function card(title,style,d,suffix,empty){const c=node('section','brief-yield '+style),dl=node('dl');c.append(node('h3','',title));for(const[label,value]of [[suffix==='N'?'연 임대수익':'연 순수익 (이자 차감)',d['pa'+suffix]],['실투자금 (취등록세 제외)',d['inv'+suffix]]]){const r=node('div');r.append(node('dt','',label),node('dd','amount',empty?'—':amount(value)));dl.append(r);}const result=node('div','brief-yield-result');result.append(node('span','',suffix==='N'?'현금 수익률':'대출 수익률'),node('strong',d['y'+suffix]<0?'negative':'',empty?'—%':d['y'+suffix].toFixed(2)+'%'));c.append(dl,result);return c;}
function render(d){
 latest=d;
 const old=pane.querySelector('.est-doc'),empty=!((pre?d.oprice:d.price)>0),doc=node('div','est-doc briefing-doc'+(empty?' empty-document':''));
 if(!old)return;
 const amt=(n,sign='')=>empty?'—':sign+amount(n),price=pre?d.dprice:d.price,room=pre?clean(d.room):roomText(field('ui-room')),tenant=clean(d.biz);
 doc.setAttribute('aria-label',(pre?'분양':'매매')+' 브리핑 견적서'+(empty?' 빈 양식':''));
 // 할인 기준가: '할인 전 가격'(꾸미기)을 적으면 그 값, 비우면 분양 견적서는 원분양가(할인 옵션 사용 시)를 씀
 const typedRef=Number(field('ui-original-price').replace(/,/g,''))||0,ref=typedRef>0?typedRef:(pre&&d.showDisc&&d.oprice>price?d.oprice:0),discount=!empty&&ref>price?ref-price:0;
 const head=node('header','brief-header'),badge=field('ui-badge')||(pre&&discount?compact(discount)+' 특별할인':'');if(badge)head.append(node('span','brief-badge',badge));head.append(node('div','brief-kicker','하이탑부동산 · COMMERCIAL PROPERTY'));
 const autoTitle=(room||(!pre?clean(d.biz):'')||'상가')+(pre?' 분양 브리핑 견적서':' 매매 브리핑 견적서');head.append(node('h2','brief-title',field('ui-title')||autoTitle));const desc=field('ui-description')||(pre&&discount?'분양가 '+compact(ref)+' → '+compact(price):'');if(desc)head.append(node('p','brief-subtitle',desc));doc.append(head);
 const bizText=pre?field('p-biz'):'',metaItems=[[pre?'호실':'층 · 호실',pre?(room||'—'):([d.floor>0?d.floor+'층':d.floor<0?'지하'+(-d.floor)+'층':'',room].filter(Boolean).join(' · ')||'—')],[pre?'분양면적 (평)':'공급면적 (평)',d.supplyPy>0?Number(d.supplyPy).toFixed(2)+' 평':'—'],['전용면적 (평)',d.privPy>0?Number(d.privPy).toFixed(2)+' 평':'—']];
 // 업종: 입력했을 때만 칸을 보여줌 (비우면 기존 3칸 그대로)
 if(bizText)metaItems.push(['업종',bizText]);
 const meta=node('div','brief-meta'+(metaItems.length===4?' brief-meta-4':''));for(const[label,value]of metaItems){const box=node('div','brief-meta-card');box.append(node('span','',label),node('strong','',value));meta.append(box);}doc.append(meta);
 const priceBox=node('section','brief-price'+(discount?' has-discount':''));
 if(discount){const left=node('div','brief-price-old'),line=node('div','brief-price-line');line.append(node('s','amount',amount(ref)),node('span','arrow','→'),node('span','brief-discount','−'+compact(discount)+' 할인'));left.append(node('span','',pre?'기존 분양가':'기존 매매가'),line);priceBox.append(left);}
 const current=node('div','brief-price-current');current.append(node('span','',(discount?'할인 ':'')+(pre?'분양가':'매매가')),node('strong','amount',amt(price)));priceBox.append(current);doc.append(priceBox);
 const details=node('div','brief-details'),lease=section('임대 조건'),loan=section('대출 조건');row(lease.t,'임대보증금',amt(d.dep));row(lease.t,'월세'+(tenant?' ('+tenant+')':''),amt(d.rent));row(lease.t,'연 임대수익',amt(d.rent*12),'total');row(loan.t,'대출 '+d.lratio+'%',amt(d.loan));row(loan.t,'금리 '+d.rate+'% · 월이자',amt(d.intM));row(loan.t,'연 이자',amt(d.intA),'total');details.append(lease.s,loan.s);doc.append(details);
 const funds=section('필요자금 계산');funds.s.classList.add('brief-funds');const balance=price+(pre?d.vatAmt:0)+d.acqtax-d.dep-d.loan,total=balance-(pre?d.vatAmt:0);
 row(funds.t,pre?(discount?'할인 분양가':'분양가'):'매매가',amt(price));if(pre)row(funds.t,'부가세 (100% 환급)',amt(d.vatAmt,'+ '));row(funds.t,'취등록세 4.6%',amt(d.acqtax,'+ '));row(funds.t,'임대보증금',amt(d.dep,'− '),'deduction');row(funds.t,'대출 '+d.lratio+'%',amt(d.loan,'− '),'deduction');
 if(pre){
  // 2026-12-12 소장님 요청: 예전 인쇄본처럼 한 표 안에 9줄 전부. 표 안 강조 세 줄은 글자 색으로
  row(funds.t,'잔금 시 필요자금',amt(balance),'key key-balance');
  row(funds.t,'부가세 환급',amt(d.vatAmt,'− '),'deduction');
  row(funds.t,'총 소요자금 (취등록세 포함)',amt(total),'key key-total');
  row(funds.t,'실투자금 (취등록세 제외 시)',amt(d.invL),'key key-invest');
  // 아래 초록·코랄 비교 박스는 그대로 유지 (잔금 시 필요자금 계산식 포함)
  const compare=node('div','brief-compare');
  const box=(cls,label,note,value)=>{const b=node('div','brief-compare-box '+cls);b.append(node('span','brief-compare-label',label),node('strong','amount',value),node('small','',note));return b;};
  compare.append(box('balance','잔금 시 필요자금','= 분양가 + 부가세 − 대출금 − 보증금 + 취등록세',amt(balance)),box('investment','수익률 기준 실투자금','취등록세 제외 · 수익률 계산 기준',amt(d.invL)));
  funds.s.append(compare);
 }else{row(funds.t,'총 소요자금 (취등록세 포함)',amt(total),'total');row(funds.t,'수익률 기준 실투자금 (취등록세 제외)',amt(d.invL),'investment');}doc.append(funds.s);
 const cards=node('div','brief-cards');cards.append(card('현금 매입 시','cash',d,'N',empty),card('대출 활용 시','loan',d,'L',empty));doc.append(cards);
 const notes=node('div','brief-notes');notes.append(node('p','','※ 수익률은 1회성 비용인 취등록세를 제외하고 계산했습니다.'));if(pre)notes.append(node('p','','※ 부가세는 사업자 등록 후 100% 환급 · 취등록세는 잔금 시 납부'));notes.append(node('p','','※ 대출 한도·금리는 은행 심사 결과에 따라 달라질 수 있습니다.'));doc.append(notes);
 const pay=old.querySelector('.pay-tbl'),plan=old.querySelector('#fp-area'),hasPlan=plan&&plan.style.display!=='none';
 if(pay||hasPlan){const extras=node('div','brief-options');if(pay){pay.querySelectorAll('.p-num').forEach(td=>{if(/\d$/.test(td.textContent.trim()))td.append(document.createTextNode(' 원'));});extras.append(pay);}if(plan&&!hasPlan)extras.append(plan);if(hasPlan){extras.append(plan);const img=plan.querySelector('img');if(img)img.addEventListener('load',scheduleFit,{once:true});}doc.append(extras);}else if(plan)doc.append(plan);
 const footer=node('footer','brief-footer'),company=node('div');company.append(node('strong','','하이탑부동산'),node('small','','파주·운정 상가·공장·토지 전문'));footer.append(company,node('b','','031-949-8969'));doc.append(footer);
 old.replaceWith(doc);if(old.style.getPropertyValue('--preview-scale'))doc.style.setProperty('--preview-scale',old.style.getPropertyValue('--preview-scale'));fit();scheduleFit();
 window.quoteBriefingData={balanceRequired:balance,totalRequired:total,investment:d.invL,cashInvestment:d.invN,loan:d.loan,annualInterest:d.intA,monthlyInterest:d.intM,annualNet:d.paL,annualRent:d.rent*12,tax:d.acqtax,yieldCash:d.yN,yieldLoan:d.yL,discount:discount};
}
const renderName=pre?'renderPresale':'renderSale',before=window[renderName];window[renderName]=function(d){before(d);render(d);};
document.querySelector('.reset-button').addEventListener('click',()=>{if(id('ui-room'))id('ui-room').value='';(pre?window.calculatePresale:window.calculateSale)();});
(pre?window.calculatePresale:window.calculateSale)();document.documentElement.dataset.quoteBriefing='20261210-brief1';
})();
