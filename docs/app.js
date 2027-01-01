// Generated from public/app.js; run node scripts/build-demo.mjs to rebuild.
import {createLocalApi} from "./demo-api.js";
let storage;try{storage=window.localStorage}catch{}
const {api,exportCsv}=createLocalApi(storage);
const icons={
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  transactions:'<path d="M5 7h14l-3-3m3 3-3 3M19 17H5l3 3m-3-3 3-3"/>',
  goals:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  categories:'<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  calendar:'<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M7 3v6m10-6v6M3 11h18"/>',
  wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M15 11H21v5h-6a2.5 2.5 0 0 1 0-5"/>',
  arrowUp:'<path d="M5 15l7-7 7 7M12 8v12"/>',
  arrowDown:'<path d="M5 9l7 7 7-7M12 4v12"/>',
  percent:'<path d="M5 19 19 5"/><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/>',
  edit:'<path d="M15 5l4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/>',
  bin:'<path d="M3 6h18m-15 0 1 14h10l1-14M9 6V3h6v3M10 10v6m4-6v6"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>'
};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(icons[n]||'')+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const money=c=>currency.format(Number(c||0)/100);
const localDate=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const displayDate=d=>d?new Date(d+'T12:00:00').toLocaleDateString('pt-BR'):'Sem prazo';
const today=()=>localDate(new Date());
const state={view:'overview',period:'six',from:'',to:'',kind:'',categoryId:'',search:'',categories:[],tx:[],goals:[],summary:null};
let editor=null,sequence=0,timer;
const validViews={overview:'Visão geral',transactions:'Lançamentos',goals:'Metas',categories:'Categorias'};
function notify(msg,error=false){const t=$('#toast');t.textContent=msg;t.className='toast show'+(error?' error':'');clearTimeout(timer);timer=setTimeout(()=>t.className='toast',3500)}
function params(){const p=new URLSearchParams();if(state.from)p.set('from',state.from);if(state.to)p.set('to',state.to);return p}
function txParams(){const p=params();if(state.kind)p.set('kind',state.kind);if(state.categoryId)p.set('categoryId',state.categoryId);return p}
function setPeriod(period){
  state.period=period;
  const now=new Date(),year=now.getFullYear(),m=now.getMonth();
  if(period==='all'){state.from='';state.to=''}
  else if(period==='custom'){}
  else {state.from=localDate(new Date(year,period==='month'?m:period==='quarter'?m-2:period==='six'?m-5:0,1));state.to=localDate(now)}
  $('#fromDate').value=state.from;$('#toDate').value=state.to;
  document.querySelectorAll('[data-period]').forEach(b=>{b.classList.toggle('active',b.dataset.period===period);b.setAttribute('aria-pressed',b.dataset.period===period)});
}
async function refresh(){
  const seq=++sequence;
  try{
    const [categories,summary,initialTx,goals]=await Promise.all([api('categories'),api('summary?'+params()),api('transactions?'+txParams()),api('goals')]);
    if(seq!==sequence)return;
    let tx=initialTx;
    if(state.categoryId&&!categories.some(c=>String(c.id)===state.categoryId&&(!state.kind||c.kind===state.kind))){
      state.categoryId='';tx=await api('transactions?'+txParams());
      if(seq!==sequence)return;
    }
    Object.assign(state,{categories,summary,tx,goals});render();
  }catch(e){if(seq!==sequence)return;notify(e.message,true);$('#app').innerHTML='<div class="card empty"><p>'+esc(e.message)+'</p><button class="button outline" data-action="retry">Tentar novamente</button></div>'}
}
function navigate(view){
  if(!Object.hasOwn(validViews,view))return;
  state.view=view;$('#viewTitle').textContent=validViews[view];
  $('#filterbar').hidden=!['overview','transactions'].includes(view);
  $('#exportBtn').hidden=!['overview','transactions'].includes(view);
  document.querySelectorAll('[data-view]').forEach(b=>{const active=b.dataset.view===view;b.classList.toggle('active',active);active?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
  history.replaceState(null,'','#'+view);render();
}
function metric(label,value,caption,kind,ico){return '<article class="metric '+kind+'"><div class="metric-label"><span>'+esc(label)+'</span><span class="metric-icon">'+icon(ico)+'</span></div><div class="metric-value">'+esc(value)+'</div><p class="metric-caption">'+esc(caption)+'</p></article>'}
function progress(percent,color='',label='Progresso'){const p=Math.min(100,Math.max(0,Number(percent)||0));return '<div class="progress" role="progressbar" aria-label="'+esc(label)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(p)+'"><i style="width:'+p+'%;'+(color?'background:'+esc(color):'')+'"></i></div>'}
const empty=message=>'<div class="empty">'+esc(message)+'</div>';
function monthLabel(month){return new Date(month+'-01T12:00:00').toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}).replace(' de ',' ').replace('.','')}
function barChart(months){
   const visible=months.slice(-12);
   if(!visible.length)return empty('Não há lançamentos neste período.');
   const max=Math.max(1,...visible.flatMap(m=>[m.income,m.expense]));
   const ceil=Math.max(10000,Math.ceil(max/10000)*10000);
   const tick=[1,.75,.5,.25,0].map(x=>'<span>'+esc(new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1}).format(ceil*x/100))+'</span>').join('');
   return '<div class="graph-wrap" aria-label="Fluxo de caixa mensal em reais"><div class="ticks">'+tick+'</div><div class="bar-panel">'+visible.map(m=>'<div class="bar-col"><div class="bars"><div class="bar income" style="height:'+(m.income/ceil*100)+'%" title="'+esc(monthLabel(m.month)+': receitas '+money(m.income))+'"></div><div class="bar expense" style="height:'+(m.expense/ceil*100)+'%" title="'+esc(monthLabel(m.month)+': despesas '+money(m.expense))+'"></div></div><div class="bar-label">'+esc(monthLabel(m.month))+'</div></div>').join('')+'</div></div>';
}
function categoryList(summary){
  if(!summary.byCategory.length)return empty('Nenhuma despesa no período.');
  return '<div class="category-summary">'+summary.byCategory.slice(0,6).map(c=>'<div class="category-row"><span class="dot" style="background:'+esc(c.color)+'"></span><span>'+esc(c.name)+'</span><strong>'+esc(money(c.cents))+'</strong>'+progress(c.cents/summary.expense*100,c.color,'Participação: '+c.name)+'</div>').join('')+'</div><div class="total-note"><span>Total de despesas</span><strong>'+money(summary.expense)+'</strong></div>';
}
function goalMini(g){
  const pct=Math.round(g.savedCents/g.targetCents*100);
  return '<div class="goal-mini"><div class="goal-title"><span>'+esc(g.name)+'</span><span>'+pct+'%</span></div>'+progress(pct,'','Progresso da meta: '+g.name)+'<small>'+money(g.savedCents)+' de '+money(g.targetCents)+'</small></div>';
}
function recentRows(rows){
  return rows.length?'<div class="table-wrap"><table class="table mini-table"><thead><tr><th>Descrição</th><th>Data</th><th style="text-align:right">Valor</th></tr></thead><tbody>'+rows.map(t=>'<tr><td>'+esc(t.description)+'<br><small>'+esc(t.category)+'</small></td><td>'+displayDate(t.date)+'</td><td class="amount '+t.kind+'-text">'+(t.kind==='income'?'+':'−')+money(t.cents)+'</td></tr>').join('')+'</tbody></table></div>':empty('Nenhum lançamento no período.');
}
function overview(){
  const s=state.summary;
  return '<section class="metrics" aria-label="Indicadores financeiros">'+metric('Saldo do período',money(s.balance),'Receitas menos despesas','primary-card','wallet')+metric('Receitas',money(s.income),'Total de entradas','','arrowUp')+metric('Despesas',money(s.expense),'Total de saídas','expense','arrowDown')+metric('Taxa de economia',s.income?((s.balance/s.income)*100).toFixed(1).replace('.',',')+'%':'—','Saldo em relação à receita','','percent')+'</section>'+
    '<section class="overview-grid"><article class="card"><div class="card-head"><div><h2>Fluxo de caixa</h2><p>Entradas e saídas por mês'+(s.months.length>12?' · últimos 12 meses':'')+'</p></div><div class="legend"><span><i class="dot income-dot"></i>Receitas</span><span><i class="dot expense-dot"></i>Despesas</span></div></div>'+barChart(s.months)+'</article>'+
    '<article class="card"><div class="card-head"><div><h2>Despesas por categoria</h2><p>'+(s.byCategory.length>6?'6 maiores categorias · total inclui todas':'Onde seu dinheiro foi investido')+'</p></div></div>'+categoryList(s)+'</article></section>'+
    '<section class="bottom-grid"><article class="card"><div class="card-head"><div><h2>Lançamentos recentes</h2><p>Últimas movimentações do período</p></div><button class="text-btn" data-action="view-tx">Ver todos '+icon('chevron')+'</button></div>'+recentRows(s.recent)+'</article><article class="card"><div class="card-head"><div><h2>Minhas metas</h2><p>Acompanhe o seu progresso</p></div><button class="text-btn" data-action="view-goals">Ver metas '+icon('chevron')+'</button></div>'+(state.goals.length?state.goals.slice(0,4).map(goalMini).join(''):empty('Crie uma meta para começar.'))+'</article></section>';
}
function txView(){
  let rows=state.tx;
  if(state.search.trim())rows=rows.filter(t=>(t.description+' '+t.category).toLocaleLowerCase('pt-BR').includes(state.search.trim().toLocaleLowerCase('pt-BR')));
  return '<section class="card"><div class="card-head"><div><h2>Histórico de movimentações</h2><p><span id="txCount">'+rows.length+'</span> lançamento(s) encontrado(s)</p></div></div><div class="toolbar"><label for="txSearch">Buscar</label><input id="txSearch" type="search" placeholder="Descrição ou categoria" value="'+esc(state.search)+'"><label for="txKind">Tipo</label><select id="txKind"><option value="">Todos</option><option value="income">Receitas</option><option value="expense">Despesas</option></select><label for="txCat">Categoria</label><select id="txCat"><option value="">Todas</option>'+state.categories.filter(c=>!state.kind||c.kind===state.kind).map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('')+'</select></div><div id="txTable">'+transactionTable(rows)+'</div></section>';
}
function transactionTable(rows){return rows.length?'<div class="table-wrap"><table class="table"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Tipo</th><th style="text-align:right">Valor</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>'+rows.map(t=>'<tr><td>'+displayDate(t.date)+'</td><td><strong>'+esc(t.description)+'</strong></td><td><span class="pill"><i class="dot" style="background:'+esc(t.color)+'"></i>'+esc(t.category)+'</span></td><td>'+ (t.kind==='income'?'Receita':'Despesa')+'</td><td class="amount '+t.kind+'-text">'+(t.kind==='income'?'+':'−')+money(t.cents)+'</td><td><div class="actions"><button class="icon-btn" data-action="edit-tx" data-id="'+t.id+'" aria-label="Editar '+esc(t.description)+'">'+icon('edit')+'</button><button class="icon-btn remove" data-action="delete-tx" data-id="'+t.id+'" aria-label="Excluir '+esc(t.description)+'">'+icon('bin')+'</button></div></td></tr>').join('')+'</tbody></table></div>':empty('Nenhum lançamento corresponde aos filtros.');
}
function goalsView(){
  return '<div class="intro goals-intro"><div><h2>Planeje suas próximas conquistas</h2><p>Defina objetivos e acompanhe os valores poupados.</p></div><button class="button primary" data-action="new-goal">'+icon('plus')+'Nova meta</button></div><div class="goals-grid">'+(state.goals.length?state.goals.map(g=>{const pct=Math.round(g.savedCents/g.targetCents*100);return '<article class="card goal-card"><div class="goal-title"><h3>'+esc(g.name)+'</h3><span class="pill">'+pct+'%</span></div><p><strong>'+money(g.savedCents)+'</strong> de '+money(g.targetCents)+'</p>'+progress(pct,'','Progresso da meta: '+g.name)+'<small>Prazo: '+displayDate(g.deadline)+'</small><div class="actions"><button class="button outline compact" data-action="edit-goal" data-id="'+g.id+'">'+icon('edit')+'Editar</button><button class="icon-btn remove" data-action="delete-goal" data-id="'+g.id+'" aria-label="Excluir '+esc(g.name)+'">'+icon('bin')+'</button></div></article>'}).join(''):empty('Nenhuma meta cadastrada.'))+'</div>';
}
function categoriesView(){
  return '<div class="intro"><div><h2>Organize seus lançamentos</h2><p>Crie categorias para entradas e saídas. Categorias utilizadas não podem ser excluídas.</p></div><button class="button primary" data-action="new-category">'+icon('plus')+'Nova categoria</button></div><div class="category-grid">'+state.categories.map(c=>'<article class="card category-card"><div class="goal-title"><div class="category-name"><span class="dot" style="background:'+esc(c.color)+'"></span><div><h3>'+esc(c.name)+'</h3><small>'+(c.kind==='income'?'Receita':'Despesa')+'</small></div></div><button class="icon-btn remove" data-action="delete-category" data-id="'+c.id+'" aria-label="Excluir '+esc(c.name)+'">'+icon('bin')+'</button></div></article>').join('')+'</div>';
}
function render(){
  if(!state.summary)return;
  $('#app').innerHTML=state.view==='overview'?overview():state.view==='transactions'?txView():state.view==='goals'?goalsView():categoriesView();
  if(state.view==='transactions'){
    $('#txKind').value=state.kind;$('#txCat').value=state.categoryId;
    $('#txKind').addEventListener('change',e=>{state.kind=e.target.value;state.categoryId='';refresh()});
    $('#txCat').addEventListener('change',e=>{state.categoryId=e.target.value;refresh()});
    $('#txSearch').addEventListener('input',e=>{state.search=e.target.value;const q=state.search.trim().toLocaleLowerCase('pt-BR'),rows=state.tx.filter(t=>(t.description+' '+t.category).toLocaleLowerCase('pt-BR').includes(q));$('#txTable').innerHTML=transactionTable(rows);$('#txCount').textContent=rows.length});
  }
}
const editorDialog=$('#editor');
function field(label,name,value,type='text',args=''){return '<label class="field">'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+args+'></label>'}
function selectKind(value){return '<label class="field">Tipo<select id="kindField" name="kind"><option value="expense" '+(value==='expense'?'selected':'')+'>Despesa</option><option value="income" '+(value==='income'?'selected':'')+'>Receita</option></select></label>'}
function categoryOptions(kind,id){return state.categories.filter(c=>c.kind===kind).map(c=>'<option value="'+c.id+'" '+(c.id===id?'selected':'')+'>'+esc(c.name)+'</option>').join('')}
function openEditor(type,obj){
  editor={type,id:obj?.id||null};$('#formError').textContent='';
  let fields='',title='';
  if(type==='transactions'){
    title=obj?'Editar lançamento':'Novo lançamento';
    let kind=obj?.kind||'expense';
    fields=field('Descrição','description',obj?.description||'','text','maxlength="100" required')+'<div class="field-row">'+selectKind(kind)+field('Valor (R$)','amount',obj?(obj.cents/100).toFixed(2):'','number','min="0.01" max="10000000000" step="0.01" required')+'</div><div class="field-row">'+field('Data','date',obj?.date||today(),'date','required')+'<label class="field">Categoria<select name="categoryId" id="categoryField" required>'+categoryOptions(kind,obj?.categoryId)+'</select></label></div>';
  }else if(type==='goals'){
    title=obj?'Editar meta':'Nova meta';
    fields=field('Nome da meta','name',obj?.name||'','text','maxlength="80" required')+'<div class="field-row">'+field('Valor da meta (R$)','target',obj?(obj.targetCents/100).toFixed(2):'','number','min="0.01" max="10000000000" step="0.01" required')+field('Valor poupado (R$)','saved',obj?(obj.savedCents/100).toFixed(2):'0','number','min="0" max="10000000000" step="0.01" required')+'</div>'+field('Prazo (opcional)','deadline',obj?.deadline||'','date');
  }else{title='Nova categoria';fields=field('Nome da categoria','name','','text','maxlength="50" required')+selectKind('expense')}
  $('#editorTitle').textContent=title;$('#formFields').innerHTML='<div class="fields">'+fields+'</div>';
  if(type==='transactions')$('#kindField').addEventListener('change',e=>$('#categoryField').innerHTML=categoryOptions(e.target.value));
  editorDialog.showModal();$('#formFields').querySelector('input, select')?.focus();
}
const amountToCents=v=>Math.round(Number(v)*100);
$('#editorForm').addEventListener('submit',async e=>{
  e.preventDefault();
  if(!editor)return;
  const {id,type}=editor,values=Object.fromEntries(new FormData(e.target));
  let payload=type==='transactions'?{description:values.description,kind:values.kind,cents:amountToCents(values.amount),date:values.date,categoryId:Number(values.categoryId)}:type==='goals'?{name:values.name,targetCents:amountToCents(values.target),savedCents:amountToCents(values.saved),deadline:values.deadline||null}:{name:values.name,kind:values.kind};
  $('#saveBtn').disabled=true;
  try{await api(type+(id?'/'+id:''),{method:id?'PUT':'POST',body:JSON.stringify(payload)});editorDialog.close();notify(id?'Registro atualizado.':'Registro criado.');await refresh()}
  catch(err){$('#formError').textContent=err.message}
  finally{$('#saveBtn').disabled=false}
});
$('#cancelDialog').addEventListener('click',()=>editorDialog.close());
$('#closeDialog').addEventListener('click',()=>editorDialog.close());
async function remove(type,obj){
 const d=$('#confirmDialog');$('#confirmText').textContent='Tem certeza de que deseja excluir "'+(obj.description||obj.name)+'"? Esta ação não pode ser desfeita.';
 d.returnValue='';d.showModal();
 await new Promise(resolve=>d.addEventListener('close',resolve,{once:true}));
 if(d.returnValue!=='confirm')return;
 try{await api(type+'/'+obj.id,{method:'DELETE'});notify('Registro excluído.');await refresh()}catch(e){notify(e.message,true)}
}
$('#nav').addEventListener('click',e=>{const target=e.target.closest('[data-view]');if(target)navigate(target.dataset.view)});
$('.brand').addEventListener('click',e=>{e.preventDefault();navigate('overview')});
$('#newTx').addEventListener('click',()=>openEditor('transactions'));
$('#exportBtn').addEventListener('click',()=>{const p=state.view==='transactions'?txParams():params();const a=document.createElement('a');const blob=new Blob([exportCsv(p)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);a.href=url;a.download='lancamentos.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$('.quickfilters').addEventListener('click',e=>{const b=e.target.closest('[data-period]');if(b){setPeriod(b.dataset.period);refresh()}});
$('#applyDates').addEventListener('click',()=>{const f=$('#fromDate').value,t=$('#toDate').value;if(f&&t&&f>t){notify('A data inicial deve ser anterior à final.',true);return}state.from=f;state.to=t;setPeriod('custom');refresh()});
$('#app').addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const a=b.dataset.action,id=Number(b.dataset.id);
  if(a==='retry')return refresh();
  if(a==='view-tx')return navigate('transactions');if(a==='view-goals')return navigate('goals');
  if(a==='new-goal')return openEditor('goals');if(a==='new-category')return openEditor('categories');
  const table=a.endsWith('-tx')?'transactions':a.endsWith('-goal')?'goals':'categories',arr=table==='transactions'?state.tx:table==='goals'?state.goals:state.categories,obj=arr.find(x=>x.id===id);if(!obj)return;
  if(a.startsWith('edit-'))openEditor(table,obj);else if(a.startsWith('delete-'))remove(table,obj);
});
setPeriod('six');navigate(Object.hasOwn(validViews,location.hash.slice(1))?location.hash.slice(1):'overview');refresh();
