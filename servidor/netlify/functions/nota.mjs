/* Emissor na Netlify, alternativa à Cloudflare. O certificado vai cifrado em cofre.json; só a variável SENHA abre. */
import{createDecipheriv}from'node:crypto';import{atende}from'../../emissor.js';import{conexao}from'../../node-envia.js';import cofre from'./cofre.json' with{type:'json'};
let env;
function abre(){if(env)return env;const p=process.env,b=x=>Buffer.from(x,'base64'),d=createDecipheriv('aes-256-gcm',b(p.SENHA),b(cofre.iv));d.setAuthTag(b(cofre.tag));const{cert,key,extra}=JSON.parse(Buffer.concat([d.update(b(cofre.dados)),d.final()]));
  return env={PROJETO:p.PROJETO,AMBIENTE:p.AMBIENTE,ORIGEM:p.ORIGEM,FIRESTORE:p.FIRESTORE,SEFIN:p.SEFIN,SVRS:p.SVRS,CHAVE:key,CERTIFICADO:cert,envia:conexao({cert,key,extra})}}
export default req=>atende(req,abre());
export const config={path:'/nota'};
