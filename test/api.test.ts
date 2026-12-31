import {test} from 'node:test';
import {request} from 'node:http';
import assert from 'node:assert/strict';
import {Store} from '../src/store.ts';
import {createApp} from '../src/server.ts';
test('HTTP entry point serves the app and validates all core data flows',async()=>{
 const store=new Store(':memory:',false),server=createApp(store);
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const address=server.address();if(!address||typeof address==='string')throw Error('Invalid address');
 const base='http://127.0.0.1:'+address.port;
 const call=(path:string,method='GET',value?:unknown)=>fetch(base+path,{method,...(value===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(value)})});
 try{
 const home=await call('/');assert.equal(home.status,200);assert.match(await home.text(),/Fluxo/);
 assert.equal((await call('/app.js')).status,200);assert.equal((await call('/style.css')).status,200);
 const categories=await (await call('/api/categories')).json();assert.equal(categories.length,10);
 const category=await call('/api/categories','POST',{name:'Reembolso',kind:'income'});assert.equal(category.status,201);
 const c=await category.json();
 const transaction={description:'Teste API',kind:'income',date:'2026-12-10',cents:12345,categoryId:c.id};
 const created=await call('/api/transactions','POST',transaction);assert.equal(created.status,201);
 const x=await created.json();assert.equal(x.description,'Teste API');
 assert.equal((await call('/api/transactions','POST',{...transaction,cents:-1})).status,400);
 const edited=await call('/api/transactions/'+x.id,'PUT',{...transaction,cents:12300});assert.equal(edited.status,200);
 assert.equal((await edited.json()).cents,12300);
 const summary=await (await call('/api/summary?from=2026-12-01&to=2026-12-31')).json();assert.equal(summary.balance,12300);
 const csv=await call('/api/export?kind=income');assert.match(csv.headers.get('content-type')||'',/text\/csv/);assert.match(await csv.text(),/Teste API/);
 assert.equal((await call('/api/export?from=2026-12-31&to=2026-12-01')).status,400);
 const blocked=await fetch(base+'/api/transactions',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://other.example'},body:JSON.stringify(transaction)});assert.equal(blocked.status,403);
 const rawHost=(path:string)=>new Promise<number>((resolve,reject)=>{const req=request(base+path,{headers:{Host:'evil.example'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode||0));});req.on('error',reject);req.end()});
 assert.equal(await rawHost('/api/summary'),403);
 assert.equal(await rawHost('/'),403);
 assert.equal((await fetch(base+'/api/transactions',{method:'POST',headers:{'Content-Type':'application/json',Origin:'null'},body:JSON.stringify(transaction)})).status,403);
 assert.equal((await fetch(base+'/api/transactions',{method:'POST',headers:{'Content-Type':'application/json',Origin:base.replace('http:','https:')},body:JSON.stringify(transaction)})).status,403);
 assert.equal((await call('/api/categories/'+c.id,'DELETE')).status,400);
 assert.equal((await call('/api/transactions/'+x.id,'DELETE')).status,200);
 assert.equal((await call('/api/categories/'+c.id,'DELETE')).status,200);
 const goal=await call('/api/goals','POST',{name:'Teste meta',targetCents:10000,savedCents:1000,deadline:null});assert.equal(goal.status,201);
 const g=await goal.json();assert.equal((await call('/api/goals/'+g.id,'PUT',{name:'Teste meta',targetCents:10000,savedCents:5000,deadline:null})).status,200);
 assert.equal((await call('/api/goals/'+g.id,'DELETE')).status,200);
 assert.equal((await call('/no-such-page')).status,404)
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));store.close()}
});
