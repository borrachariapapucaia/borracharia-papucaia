/* Emissor na Cloudflare. MTLS é o certificado A1 enviado com "wrangler mtls-certificate upload";
   CHAVE e CERTIFICADO são os mesmos arquivos, guardados como segredos, para assinar as notas.
   Os avisos no celular usam o KV AVISOS e rodam uma vez por dia. */
import{atende}from'./emissor.js';import{avisos,rodada,promos}from'./avisos.js';
const envia=e=>async(url,op)=>{const r=await e.MTLS.fetch(url,{...op,signal:AbortSignal.timeout(20000)});return{status:r.status,text:await r.text()}};
export default{
  fetch:(req,e)=>new URL(req.url).pathname==='/promos'?promos(e):new URL(req.url).pathname==='/avisos'?avisos(req,e):atende(req,{PROJETO:e.PROJETO,AMBIENTE:e.AMBIENTE,ORIGEM:e.ORIGEM,CHAVE:e.CHAVE,CERTIFICADO:e.CERTIFICADO,envia:envia(e)}),
  scheduled:(ev,e,c)=>c.waitUntil(rodada(e))
};
