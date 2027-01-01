// Rebuild GitHub Pages files from the canonical full-stack UI.
import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const write=(p,v)=>writeFileSync(new URL('../'+p,import.meta.url),v);
const html=read('public/index.html').replaceAll('href="/','href="./').replace('src="/app.js"','src="./app.js"').replace('Um espaço seguro com dados fictícios para explorar suas finanças.','Dados fictícios. Alterações ficam apenas neste navegador. Não insira dados financeiros reais.').replace('Ambiente local','Demo no navegador').replace('Fluxo • Gestão financeira pessoal · Dados armazenados localmente','Fluxo • Demonstração pública com dados fictícios · Alterações apenas neste navegador · Não insira dados reais').replace('<section class="filterbar"','<p class="demo-notice" role="note">Demonstração interativa: dados fictícios; alterações ficam neste navegador. Não insira dados financeiros reais.</p><section class="filterbar"');
const app=read('public/app.js');
const start=app.indexOf('const api=async'),end=app.indexOf('function notify',start);
if(start<0||end<0)throw Error('API entry point changed; update demo build');
const exportSource="location.href='/api/export?'+p";
if(!app.includes(exportSource))throw Error('Export entry point changed; update demo build');
const prefix='// Generated from public/app.js; run node scripts/build-demo.mjs to rebuild.\nimport {createLocalApi} from "./demo-api.js";\nlet storage;try{storage=window.localStorage}catch{}\nconst {api,exportCsv}=createLocalApi(storage);\n';
const compiled=prefix+app.substring(0,start)+app.substring(end).replace(exportSource,"const a=document.createElement('a');const blob=new Blob([exportCsv(p)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);a.href=url;a.download='lancamentos.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)");
write('docs/index.html',html);
write('docs/app.js',compiled);
write('docs/style.css',read('public/style.css')+"\n.demo-notice{font-size:12px;color:#385745;border:1px solid #d2e0c9;background:#eff8df;border-radius:8px;padding:10px 12px;margin:0 0 12px;line-height:1.5}\n");
write('docs/favicon.svg',read('public/favicon.svg'));
