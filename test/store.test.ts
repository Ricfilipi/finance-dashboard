import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Store,InputError,MissingError,csvCell,date} from '../src/store.ts';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const sample={description:'Venda',kind:'income',cents:10555,date:'2026-12-05',categoryId:1};
test('money is represented as integer cents; CRUD and category types',()=>{
 const db=new Store(':memory:',false);
 try{
   const created=db.createTransaction(sample) as any;
   assert.equal(created.cents,10555);
   assert.throws(()=>db.createTransaction({...sample,cents:0}),InputError);
   assert.throws(()=>db.createTransaction({...sample,cents:1.25}),InputError);
   assert.throws(()=>db.createTransaction({...sample,categoryId:4}),InputError);
   assert.throws(()=>db.createTransaction({...sample,date:'2026-02-29'}),InputError);
   const update=db.updateTransaction(created.id,{...sample,description:'Novo valor',cents:2500}) as any;
   assert.equal(update.description,'Novo valor');
   assert.equal(update.cents,2500);
   db.deleteTransaction(created.id);
   assert.throws(()=>db.getTransaction(created.id),MissingError)
 }finally{db.close()}
});
test('date range, filters, cash flow, category aggregation and savings',()=>{
 const db=new Store(':memory:',false);
 try{
   db.createTransaction(sample);
   db.createTransaction({description:'Mercado',kind:'expense',cents:2300,date:'2026-12-05',categoryId:5});
   db.createTransaction({...sample,date:'2026-11-05',cents:1000});
   const s=db.summary('2026-12-01','2026-12-31');
   assert.equal(s.income,10555);assert.equal(s.expense,2300);assert.equal(s.balance,8255);
   assert.equal(s.count,2);assert.equal(s.months.length,1);assert.equal(s.byCategory[0].cents,2300);
   assert.equal(db.transactions(null,null,'expense').length,1);
   assert.equal(db.transactions(null,null,null,'1').length,2);
   assert.throws(()=>db.summary('2026-12-31','2026-12-01'),InputError);
 }finally{db.close()}
});
test('category and goal lifecycle; referenced category cannot be removed',()=>{
 const db=new Store(':memory:',false);
 try{
   const c=db.createCategory({name:'Educação',kind:'expense'}) as any;
   assert.throws(()=>db.createCategory({name:'Educação',kind:'expense'}),InputError);
   const tx=db.createTransaction({description:'Curso',kind:'expense',cents:19900,date:'2026-12-01',categoryId:c.id}) as any;
   assert.throws(()=>db.deleteCategory(c.id),InputError);db.deleteTransaction(tx.id);db.deleteCategory(c.id);
   const goal=db.createGoal({name:'Reserva',targetCents:100000,savedCents:5000,deadline:'2027-12-31'}) as any;
   assert.throws(()=>db.createGoal({name:'Inválido',targetCents:0,savedCents:0}),InputError);
   const g=db.updateGoal(goal.id,{name:'Reserva',targetCents:100000,savedCents:20000,deadline:null}) as any;
   assert.equal(g.savedCents,20000);assert.equal(g.deadline,null);db.deleteGoal(g.id);assert.equal(db.goals().length,0);
 }finally{db.close()}
});
test('CSV quote escaping, injection prevention, date and kind filters',()=>{
 const db=new Store(':memory:',false);
 try{
   db.createTransaction({...sample,description:'=HYPERLINK("example")'});
   db.createTransaction({...sample,description:'Janeiro',date:'2027-01-01'});
   const out=db.exportCsv('2026-12-01','2026-12-31','income');
   assert.ok(out.includes("'=HYPERLINK"));
   assert.ok(out.includes('""example""'));
   assert.ok(!out.includes('Janeiro'));
   assert.ok(csvCell('=1+2').includes("'=1+2"));
   assert.throws(()=>date('2026-13-01'),InputError);
 }finally{db.close()}
});
test('database persists across restarts and seeds only once',()=>{
 const dir=mkdtempSync(join(tmpdir(),'fluxo-test-'));const p=join(dir,'finance.sqlite');
 try{
   let db=new Store(p,true),count=db.transactions().length;
   assert.equal(count,54);db.createTransaction(sample);db.close();
   db=new Store(p,true);assert.equal(db.transactions().length,count+1);
   db.close();
 }finally{rmSync(dir,{recursive:true,force:true})}
});
