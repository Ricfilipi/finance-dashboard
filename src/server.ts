import {createServer} from 'node:http';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Store,InputError,MissingError} from './store.ts';
const base=resolve(dirname(fileURLToPath(import.meta.url)),'../public');
const assets:Record<string,[string,string]>={'/':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/favicon.svg':['favicon.svg','image/svg+xml']};
export function createApp(store:Store){
 return createServer(async(req:IncomingMessage,res:ServerResponse)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const json=(status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
    const body=async()=>{
      if(!(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))throw new InputError('Formato JSON obrigatório.');
      let bytes=0;const chunks:Buffer[]=[];
      for await(const part of req){const b=Buffer.from(part); bytes+=b.length;if(bytes>65536)throw new InputError('Requisição muito grande.');chunks.push(b)}
      try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new InputError('JSON inválido.')}
    };
    try{
      // Local-only demo: reject arbitrary Host values to stop DNS rebinding.
      const host=(req.headers.host||'').toLowerCase();
      if(!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/.test(host))return json(403,{error:'Host não permitido.'});
      const url=new URL(req.url||'/', 'http://localhost'),p=url.pathname, method=req.method||'GET';
      if(!['GET','HEAD'].includes(method) && req.headers.origin){
        let origin;try{origin=new URL(req.headers.origin)}catch{return json(403,{error:'Origem não permitida.'})}
        if(origin.protocol!=='http:'||origin.host.toLowerCase()!==host)return json(403,{error:'Origem não permitida.'});
      }
      if(p.startsWith('/api/')){
        const q=url.searchParams, from=q.get('from'),to=q.get('to'),kind=q.get('kind'),cat=q.get('categoryId');
        if(p==='/api/categories'&&method==='GET')return json(200,store.categories());
        if(p==='/api/categories'&&method==='POST')return json(201,store.createCategory(await body()));
        if(p==='/api/transactions'&&method==='GET')return json(200,store.transactions(from,to,kind,cat));
        if(p==='/api/transactions'&&method==='POST')return json(201,store.createTransaction(await body()));
        if(p==='/api/goals'&&method==='GET')return json(200,store.goals());
        if(p==='/api/goals'&&method==='POST')return json(201,store.createGoal(await body()));
        if(p==='/api/summary'&&method==='GET')return json(200,store.summary(from,to));
        if(p==='/api/export'&&method==='GET'){const csv=store.exportCsv(from,to,kind,cat);res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="lancamentos.csv"','Cache-Control':'no-store'});return res.end(csv)}
        const match=p.match(/^\/api\/(transactions|goals|categories)\/(\d+)$/);
        if(match){
          const [,type,s]=match,id=Number(s);
          if(method==='PUT'&&type==='transactions')return json(200,store.updateTransaction(id,await body()));
          if(method==='PUT'&&type==='goals')return json(200,store.updateGoal(id,await body()));
          if(method==='DELETE'){if(type==='transactions')store.deleteTransaction(id);else if(type==='goals')store.deleteGoal(id);else store.deleteCategory(id);return json(200,{ok:true})}
        }
        return json(404,{error:'Rota não encontrada.'});
      }
      if(method==='GET'&&assets[p]){
        const [file,type]=assets[p]; res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});return res.end(readFileSync(resolve(base,file)));
      }
      json(404,{error:'Página não encontrada.'});
    }catch(e){
      if(res.headersSent){res.end();return}
      if(e instanceof InputError)return json(400,{error:e.message});
      if(e instanceof MissingError)return json(404,{error:e.message});
      console.error(e);return json(500,{error:'Erro interno. Tente novamente.'});
    }
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const store=new Store(process.env.DB_PATH||'data/finance.sqlite',process.env.SEED!=='0');
 const server=createApp(store),port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';
 server.listen(port,host,()=>console.log(`Fluxo em http://${host}:${port}`));
 for(const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>server.close(()=>{store.close();process.exit(0)}));
}
