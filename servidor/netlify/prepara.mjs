/* Cifra cert.pem e chave.pem (e autoridades.pem, se houver) para a Netlify. Rode em servidor: node netlify/prepara.mjs */
import{createCipheriv,randomBytes}from'node:crypto';import fs from'node:fs';
const le=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),k=randomBytes(32),iv=randomBytes(12),c=createCipheriv('aes-256-gcm',k,iv);let extra='';try{extra=le('autoridades.pem')}catch{}
const d=Buffer.concat([c.update(JSON.stringify({cert:le('cert.pem'),key:le('chave.pem'),extra})),c.final()]);
fs.writeFileSync(new URL('./functions/cofre.json',import.meta.url),JSON.stringify({iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),dados:d.toString('base64')}));
console.log('Certificado cifrado. Na Netlify, crie a variável SENHA com este valor e não o guarde em outro lugar:\n'+k.toString('base64'));
