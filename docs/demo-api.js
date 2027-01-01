// Browser-only demonstration adapter. No network, no secrets.
export function createLocalApi(storage,now=()=>new Date()){
const key='fluxo-demo-v1';
const palette=['#c39b49','#658cc7','#c46b69','#8e80ba','#4c9c8e','#a69a86','#d18655','#6c8b9b'];
const kind=v=>{if(v!=='income'&&v!=='expense')throw Error('Tipo inválido.');return v};
const str=(v,field,max=100)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw Error(field+' inválido.');return v.trim()};
const cents=(v,field,min=1)=>{if(!Number.isSafeInteger(v)||v<min||v>1e12)throw Error(field+' inválido.');return v};
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)throw Error('Data inválida.');return v};
const pos=v=>{if(!Number.isSafeInteger(v)||v<1)throw Error('Identificador inválido.');return v};
const copy=v=>JSON.parse(JSON.stringify(v));
const idOf=rows=>Math.max(0,...rows.map(x=>x.id))+1;
function seed(){
 const categories=['Salário','Freelance','Outros','Moradia','Alimentação','Transporte','Lazer','Serviços','Compras','Saúde'].map((name,i)=>({id:i+1,name,kind:i<3?'income':'expense',color:palette[i%palette.length]}));
 const transactions=[],goals=[
 {id:1,name:'Reserva de emergência',targetCents:1200000,savedCents:740000,deadline:null},
 {id:2,name:'Viagem de férias',targetCents:650000,savedCents:265000,deadline:null},
 {id:3,name:'Novo notebook',targetCents:800000,savedCents:320000,deadline:null}];
 const cur=now();
 for(let i=5;i>=0;i--){
 const m=new Date(cur.getFullYear(),cur.getMonth()-i,1),stamp=d=>`${m.getFullYear()}-${String(m.getMonth()+1).padStart(2,'0')}-${String(i===0?Math.min(d,cur.getDate()):d).padStart(2,'0')}`;
 const rows=[['Salário mensal','income',580000,1,1],['Projeto freelance','income',72000+i*13000,12,2],['Aluguel','expense',170000,5,4],['Supermercado','expense',54000+i*1600,9,5],['Combustível','expense',26000+i*800,10,6],['Internet e energia','expense',31000,15,8],['Cinema e lazer','expense',12000+i*900,19,7],['Farmácia','expense',6500+i*400,21,10],['Compras pessoais','expense',18500+i*1100,24,9]];
 for(const [description,kind,cents,d,categoryId] of rows)transactions.push({id:transactions.length+1,description,kind,cents,date:stamp(d),categoryId});
 }
 return {categories,transactions,goals};
}
let fallback=seed();
function read(){let value;try{value=storage?.getItem(key)}catch{return copy(fallback)}
 if(value!==null&&value!==undefined){try{const d=JSON.parse(value);if(d&&['categories','transactions','goals'].every(k=>Array.isArray(d[k])))return d}catch{}}
 return copy(fallback);
}
function save(d){fallback=copy(d);try{storage?.setItem(key,JSON.stringify(d))}catch{}}
function range(p){const from=p.get('from')?date(p.get('from')):null,to=p.get('to')?date(p.get('to')):null;if(from&&to&&from>to)throw Error('O início deve preceder o fim.');return {from,to}}
function listTx(d,p,filtered=true){
 const {from,to}=range(p),k=filtered&&p.get('kind')?kind(p.get('kind')):null,c=filtered&&p.get('categoryId')?pos(Number(p.get('categoryId'))):null;
 return d.transactions.filter(t=>(!from||t.date>=from)&&(!to||t.date<=to)&&(!k||t.kind===k)&&(!c||t.categoryId===c)).map(t=>{const cat=d.categories.find(c=>c.id===t.categoryId);return {...t,category:cat?.name||'',color:cat?.color||palette[0]}}).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
}
function summary(d,p){
 const rows=listTx(d,p,false),ms=new Map(),cs=new Map();let income=0,expense=0;
 for(const t of rows){const month=t.date.slice(0,7),m=ms.get(month)||{month,income:0,expense:0};m[t.kind]+=t.cents;ms.set(month,m);if(t.kind==='income')income+=t.cents;else{expense+=t.cents;const c=cs.get(t.categoryId)||{name:t.category,color:t.color,cents:0};c.cents+=t.cents;cs.set(t.categoryId,c)}}
 return {income,expense,balance:income-expense,count:rows.length,months:[...ms.values()].sort((a,b)=>a.month.localeCompare(b.month)),byCategory:[...cs.values()].sort((a,b)=>b.cents-a.cents),recent:rows.slice(0,5),goals:d.goals};
}
function csvCell(v){let s=String(v??'');if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function exportCsv(p){return '\uFEFF'+[['data','descricao','tipo','categoria','valor_brl'],...listTx(read(),new URLSearchParams(p)).map(t=>[t.date,t.description,t.kind==='income'?'Receita':'Despesa',t.category,(t.cents/100).toFixed(2)])].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'}
async function api(url,opts={}){
 const [path,qs='']=url.split('?'),[table,idStr]=path.split('/'),p=new URLSearchParams(qs),d=read(),method=opts.method||'GET';
 if(method==='GET'){
 if(table==='summary')return summary(d,p);
 if(table==='transactions')return listTx(d,p);
 if(table==='goals')return copy(d.goals);
 if(table==='categories')return copy(d.categories.sort((a,b)=>b.kind.localeCompare(a.kind)||a.name.localeCompare(b.name,'pt-BR')));
 throw Error('Rota inválida.');
 }
 if(!['categories','transactions','goals'].includes(table))throw Error('Rota inválida.');
 const records=d[table],missing=table==='transactions'?'Lançamento não encontrado.':table==='goals'?'Meta não encontrada.':'Categoria não encontrada.';
 let id,idx=-1; if(idStr){id=pos(Number(idStr));idx=records.findIndex(x=>x.id===id);if(idx<0)throw Error(missing)}
 if(method==='DELETE'){
 if(idx<0)throw Error(missing);
 if(table==='categories'&&d.transactions.some(t=>t.categoryId===id))throw Error('Categoria possui lançamentos e não pode ser excluída.');
 records.splice(idx,1);save(d);return {ok:true};
 }
 if(method!=='POST'&&method!=='PUT')throw Error('Método inválido.');
 if((method==='PUT'&&idx<0)||(method==='POST'&&idStr))throw Error('Rota inválida.');
 if(method==='PUT'&&table==='categories')throw Error('Rota inválida.');
 const v=JSON.parse(opts.body||'null');if(!v||typeof v!=='object')throw Error('Dados inválidos.');
 let row;
 if(table==='transactions'){
 const k=kind(v.kind),categoryId=pos(v.categoryId);if(!d.categories.some(c=>c.id===categoryId&&c.kind===k))throw Error('Selecione uma categoria do tipo correto.');
 row={description:str(v.description,'Descrição'),kind:k,cents:cents(v.cents,'Valor'),date:date(v.date),categoryId};
 }else if(table==='categories'){
 const name=str(v.name,'Categoria',50),k=kind(v.kind);if(records.some(c=>c.name.toLowerCase()===name.toLowerCase()&&c.kind===k))throw Error('Categoria já existe.');
 row={name,kind:k,color:palette[records.length%palette.length]};
 }else row={name:str(v.name,'Nome',80),targetCents:cents(v.targetCents,'Meta'),savedCents:cents(v.savedCents,'Valor poupado',0),deadline:v.deadline?date(v.deadline):null};
 row.id=method==='PUT'?id:idOf(records);if(method==='PUT')records[idx]=row;else records.push(row);save(d);
 return table==='transactions'?listTx(d,new URLSearchParams()).find(t=>t.id===row.id):copy(row);
}
return {api,exportCsv};
}
