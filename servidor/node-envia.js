/* Conexão com o governo pelo Node: apresenta o certificado A1 e confia também na raiz da ICP-Brasil, usada pela SVRS. */
import https from'node:https';import tls from'node:tls';import{RAIZ}from'./icp-brasil.js';
export function conexao({cert,key,extra}){
  const agent=new https.Agent({cert,key,keepAlive:true,ca:[...tls.rootCertificates,RAIZ,...(extra?[extra]:[])]});
  return(url,{method,headers,body})=>new Promise((ok,nao)=>{const r=https.request(url,{method,headers:{...headers,...(body?{'content-length':Buffer.byteLength(body)}:{})},agent,timeout:20000},x=>{const p=[];x.on('data',d=>p.push(d)).on('end',()=>ok({status:x.statusCode,text:Buffer.concat(p).toString('utf8')})).on('error',nao)});r.on('timeout',()=>r.destroy(new Error('tempo esgotado'))).on('error',nao);r.end(body)});
}
