import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalApi} from '../docs/demo-api.js';

test('browser-only demo: seeded figures, CRUD, filters, reload persistence, CSV safety', async()=>{
 const db={v:null as string|null,getItem(){return this.v},setItem(_k:string,v:string){this.v=v}};
 const {api,exportCsv}=createLocalApi(db,()=>new Date(2027,0,1));
 const post=(route:string,body:unknown)=>api(route,{method:'POST',body:JSON.stringify(body)});
 const s=await api('summary');assert.equal(s.count,54);assert.equal(s.months.length,6);assert.ok(s.income>s.expense);
 const c=await post('categories',{name:'Estudo',kind:'expense'});
 const t=await post('transactions',{description:'=2+2',kind:'expense',categoryId:c.id,cents:1234,date:'2027-01-01'});
 assert.equal((await api('transactions?categoryId='+c.id)).length,1);
 assert.match(exportCsv('categoryId='+c.id),/'=2\+2/);
 await assert.rejects(api('categories/'+c.id,{method:'DELETE'}),/possui lançamentos/);
 const again=createLocalApi(db);
 assert.equal((await again.api('transactions?categoryId='+c.id))[0].id,t.id);
 await api('transactions/'+t.id,{method:'PUT',body:JSON.stringify({...t,cents:1450})});
 assert.equal((await api('transactions?categoryId='+c.id))[0].cents,1450);
 await api('transactions/'+t.id,{method:'DELETE'});await api('categories/'+c.id,{method:'DELETE'});
 const g=await post('goals',{name:'Teste',targetCents:20000,savedCents:0,deadline:null});
 await api('goals/'+g.id,{method:'PUT',body:JSON.stringify({...g,savedCents:10000})});
 assert.equal((await api('goals')).find(x=>x.id===g.id).savedCents,10000);
 await api('goals/'+g.id,{method:'DELETE'});
});
