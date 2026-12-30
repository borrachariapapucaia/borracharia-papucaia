/* Emissor no computador da loja, sem depender de hospedagem. Requer Node 20 ou mais novo.
   Na mesma pasta: loja.json, cert.pem e chave.pem. Rode com: node loja.mjs
   Só atende este computador. O celular deixa as notas na fila e o aplicativo aberto aqui emite. */
import http from'node:http';import fs from'node:fs';import{atende}from'./emissor.js';import{conexao}from'./node-envia.js';
const le=(f,o)=>{try{return fs.readFileSync(new URL(f,import.meta.url),'utf8')}catch{if(o)return'';console.error('Falta o arquivo '+f+' nesta pasta.');process.exit(1)}};
const cfg=JSON.parse(le('./loja.json')),cert=le('./cert.pem'),key=le('./chave.pem'),extra=le('./autoridades.pem',true);
const envia=conexao({cert,key,extra});
const env={...cfg,CHAVE:key,CERTIFICADO:cert,envia};
http.createServer(async(q,r)=>{try{const p=[];let n=0;for await(const d of q){if((n+=d.length)>1e5)throw new Error('pedido grande');p.push(d)}const x=await atende(new Request('http://localhost'+q.url,{method:q.method,headers:q.headers,body:p.length?Buffer.concat(p):undefined}),env);r.writeHead(x.status,Object.fromEntries(x.headers));r.end(await x.text())}catch(e){console.error(e.message);r.writeHead(400);r.end()}}).listen(cfg.PORTA||8787,'127.0.0.1',()=>console.log('Emissor ligado neste computador, ambiente de '+(cfg.AMBIENTE==='producao'?'PRODUÇÃO':'teste')+'. Deixe esta janela aberta.'));
