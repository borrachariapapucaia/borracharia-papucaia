/* Emissor na Cloudflare. MTLS é o certificado A1 enviado com "wrangler mtls-certificate upload";
   CHAVE e CERTIFICADO são os mesmos arquivos, guardados como segredos, para assinar as notas. */
import{atende}from'./emissor.js';
const envia=e=>async(url,op)=>{const r=await e.MTLS.fetch(url,{...op,signal:AbortSignal.timeout(20000)});return{status:r.status,text:await r.text()}};
export default{fetch:(req,e)=>atende(req,{PROJETO:e.PROJETO,AMBIENTE:e.AMBIENTE,ORIGEM:e.ORIGEM,CHAVE:e.CHAVE,CERTIFICADO:e.CERTIFICADO,envia:envia(e)})};
