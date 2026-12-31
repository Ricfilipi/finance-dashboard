import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';

export type Kind = 'income'|'expense';
type Tx = {description:string; kind:Kind; cents:number; date:string; categoryId:number};
type Goal = {name:string; targetCents:number; savedCents:number; deadline:string|null};
type Category = {name:string; kind:Kind};
export class InputError extends Error {}
export class MissingError extends Error {}
const palette=['#c39b49','#658cc7','#c46b69','#8e80ba','#4c9c8e','#a69a86','#d18655','#6c8b9b'];
const validKind=(v:unknown):Kind=>{if(v!=='income'&&v!=='expense')throw new InputError('Tipo inválido.'); return v};
function str(v:unknown,field:string,max=100){if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw new InputError(field+' inválido.');return v.trim()}
function cents(v:unknown,field:string,min=1){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>1_000_000_000_000)throw new InputError(field+' inválido.');return v}
export function date(v:unknown){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)throw new InputError('Data inválida.'); return v}
function position(v:unknown){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<1)throw new InputError('Identificador inválido.');return v}
export function cleanRange(start?:string|null,end?:string|null){let from=start?date(start):null,to=end?date(end):null;if(from&&to&&from>to)throw new InputError('O início deve preceder o fim.');return {from,to}}
const decimal=(c:number)=>(c/100).toFixed(2);
export function csvCell(v:unknown){let s=String(v??'');if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export class Store {
  db:DatabaseSync;
  constructor(path:string, seed=true){
    if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
    this.db=new DatabaseSync(path);
    this.db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE,kind TEXT NOT NULL CHECK(kind IN ('income','expense')), color TEXT NOT NULL, UNIQUE(name,kind));
    CREATE TABLE IF NOT EXISTS transactions(id INTEGER PRIMARY KEY, description TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('income','expense')),cents INTEGER NOT NULL CHECK(cents>0),date TEXT NOT NULL,categoryId INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT);
    CREATE INDEX IF NOT EXISTS tx_date ON transactions(date);
    CREATE TABLE IF NOT EXISTS goals(id INTEGER PRIMARY KEY,name TEXT NOT NULL,targetCents INTEGER NOT NULL CHECK(targetCents>0),savedCents INTEGER NOT NULL CHECK(savedCents>=0),deadline TEXT);
    CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
    if(!this.db.prepare('SELECT 1 FROM meta WHERE key=?').get('initialized')){
      this.db.exec('BEGIN');try{
        const values:Category[]=[{name:'Salário',kind:'income'},{name:'Freelance',kind:'income'},{name:'Outros',kind:'income'},{name:'Moradia',kind:'expense'},{name:'Alimentação',kind:'expense'},{name:'Transporte',kind:'expense'},{name:'Lazer',kind:'expense'},{name:'Serviços',kind:'expense'},{name:'Compras',kind:'expense'},{name:'Saúde',kind:'expense'}];
        for(const c of values)this.createCategory(c);
        if(seed)this.seed();
        this.db.prepare('INSERT INTO meta VALUES (?,?)').run('initialized','1');
        this.db.exec('COMMIT');
      }catch(e){this.db.exec('ROLLBACK');throw e}
    }
  }
  close(){this.db.close()}
  seed(){
    const now=new Date(); const today=now.getDate();
    for(let i=5;i>=0;i--){
      const month=new Date(now.getFullYear(),now.getMonth()-i,1);
      const stamp=(day:number)=>`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-${String(i===0?Math.min(day,today):day).padStart(2,'0')}`;
      const rows=[['Salário mensal','income',580000,1,1],['Projeto freelance','income',72000+i*13000,12,2],['Aluguel','expense',170000,5,4],['Supermercado','expense',54000+i*1600,9,5],['Combustível','expense',26000+i*800,10,6],['Internet e energia','expense',31000,15,8],['Cinema e lazer','expense',12000+i*900,19,7],['Farmácia','expense',6500+i*400,21,10],['Compras pessoais','expense',18500+i*1100,24,9]] as const;
      for(const [description,kind,cents,day,categoryId] of rows)this.createTransaction({description,kind,cents,date:stamp(day),categoryId});
    }
    this.createGoal({name:'Reserva de emergência',targetCents:1200000,savedCents:740000,deadline:null});
    this.createGoal({name:'Viagem de férias',targetCents:650000,savedCents:265000,deadline:null});
    this.createGoal({name:'Novo notebook',targetCents:800000,savedCents:320000,deadline:null});
  }
  categories(){return this.db.prepare('SELECT * FROM categories ORDER BY kind DESC, name').all()}
  createCategory(value:unknown){
    const v=value as Record<string,unknown>;if(!v||typeof v!=='object')throw new InputError('Dados inválidos.');
    const name=str(v.name,'Categoria',50),kind=validKind(v.kind);
    let row=this.db.prepare('SELECT COUNT(*) AS n FROM categories').get() as {n:number};
    try{const res=this.db.prepare('INSERT INTO categories (name,kind,color) VALUES (?,?,?)').run(name,kind,palette[row.n%palette.length]);return this.db.prepare('SELECT * FROM categories WHERE id=?').get(res.lastInsertRowid)}
    catch(e:any){if(String(e.message).includes('UNIQUE'))throw new InputError('Categoria já existe.');throw e}
  }
  deleteCategory(id:number){
    if(this.db.prepare('SELECT 1 FROM transactions WHERE categoryId=?').get(id))throw new InputError('Categoria possui lançamentos e não pode ser excluída.');
    if(!this.db.prepare('DELETE FROM categories WHERE id=?').run(id).changes)throw new MissingError('Categoria não encontrada.');
  }
  checkTx(value:unknown):Tx{
    const v=value as Record<string,unknown>;if(!v||typeof v!=='object')throw new InputError('Dados inválidos.');
    const kind=validKind(v.kind),categoryId=position(v.categoryId);
    if(!this.db.prepare('SELECT 1 FROM categories WHERE id=? AND kind=?').get(categoryId,kind))throw new InputError('Selecione uma categoria do tipo correto.');
    return {description:str(v.description,'Descrição'),kind,cents:cents(v.cents,'Valor'),date:date(v.date),categoryId};
  }
  getTransaction(id:number){const row=this.db.prepare('SELECT t.*,c.name AS category,c.color FROM transactions t JOIN categories c ON c.id=t.categoryId WHERE t.id=?').get(id);if(!row)throw new MissingError('Lançamento não encontrado.');return row}
  createTransaction(value:unknown){
    const {description,kind,cents,date,categoryId}=this.checkTx(value);
    const res=this.db.prepare('INSERT INTO transactions(description,kind,cents,date,categoryId)VALUES(?,?,?,?,?)').run(description,kind,cents,date,categoryId);
    return this.getTransaction(Number(res.lastInsertRowid))
  }
  updateTransaction(id:number,value:unknown){const {description,kind,cents,date,categoryId}=this.checkTx(value);if(!this.db.prepare('UPDATE transactions SET description=?,kind=?,cents=?,date=?,categoryId=? WHERE id=?').run(description,kind,cents,date,categoryId,id).changes)throw new MissingError('Lançamento não encontrado.');return this.getTransaction(id)}
  deleteTransaction(id:number){if(!this.db.prepare('DELETE FROM transactions WHERE id=?').run(id).changes)throw new MissingError('Lançamento não encontrado.')}
  transactions(from?:string|null,to?:string|null,kind?:string|null,categoryId?:string|null){
    const r=cleanRange(from,to);
    const args:(string|number)[]=[];const clauses:string[]=[];
    if(r.from){clauses.push('t.date>=?');args.push(r.from)}
    if(r.to){clauses.push('t.date<=?');args.push(r.to)}
    if(kind){clauses.push('t.kind=?');args.push(validKind(kind))}
    if(categoryId){const id=position(Number(categoryId));clauses.push('t.categoryId=?');args.push(id)}
    return this.db.prepare('SELECT t.*,c.name AS category,c.color FROM transactions t JOIN categories c ON c.id=t.categoryId '+(clauses.length?'WHERE '+clauses.join(' AND '):'')+' ORDER BY t.date DESC,t.id DESC').all(...args);
  }
  goals(){return this.db.prepare('SELECT * FROM goals ORDER BY id').all()}
  checkGoal(value:unknown):Goal{
    const v=value as Record<string,unknown>;if(!v||typeof v!=='object')throw new InputError('Dados inválidos.');
    return {name:str(v.name,'Nome',80),targetCents:cents(v.targetCents,'Meta'),savedCents:cents(v.savedCents,'Valor poupado',0),deadline:v.deadline?date(v.deadline):null};
  }
  createGoal(value:unknown){const g=this.checkGoal(value);const res=this.db.prepare('INSERT INTO goals(name,targetCents,savedCents,deadline) VALUES(?,?,?,?)').run(g.name,g.targetCents,g.savedCents,g.deadline);return this.db.prepare('SELECT * FROM goals WHERE id=?').get(res.lastInsertRowid)}
  updateGoal(id:number,value:unknown){const g=this.checkGoal(value);if(!this.db.prepare('UPDATE goals SET name=?,targetCents=?,savedCents=?,deadline=? WHERE id=?').run(g.name,g.targetCents,g.savedCents,g.deadline,id).changes)throw new MissingError('Meta não encontrada.');return this.db.prepare('SELECT * FROM goals WHERE id=?').get(id)}
  deleteGoal(id:number){if(!this.db.prepare('DELETE FROM goals WHERE id=?').run(id).changes)throw new MissingError('Meta não encontrada.')}
  summary(from?:string|null,to?:string|null){
    const rows=this.transactions(from,to) as Array<Record<string,any>>;
    let income=0,expense=0;
    const months=new Map<string,{month:string;income:number;expense:number}>();
    const categories=new Map<number,{name:string;color:string;cents:number}>();
    for(const r of rows){const amount=Number(r.cents),month=r.date.slice(0,7);if(!months.has(month))months.set(month,{month,income:0,expense:0});const m=months.get(month)!;if(r.kind==='income'){income+=amount;m.income+=amount}else{expense+=amount;m.expense+=amount;const c=categories.get(r.categoryId)||{name:r.category,color:r.color,cents:0};c.cents+=amount;categories.set(r.categoryId,c)}}
    return {income,expense,balance:income-expense,count:rows.length,months:[...months.values()].sort((a,b)=>a.month.localeCompare(b.month)),byCategory:[...categories.values()].sort((a,b)=>b.cents-a.cents),recent:rows.slice(0,5),goals:this.goals()};
  }
  exportCsv(from?:string|null,to?:string|null,kind?:string|null,categoryId?:string|null){
    const rows=this.transactions(from,to,kind,categoryId) as Array<Record<string,any>>;
    const header=['data','descricao','tipo','categoria','valor_brl'];
    return '\uFEFF'+[header.map(csvCell).join(','),...rows.map(r=>[r.date,r.description,r.kind==='income'?'Receita':'Despesa',r.category,decimal(r.cents)].map(csvCell).join(','))].join('\r\n')+'\r\n'
  }
}
