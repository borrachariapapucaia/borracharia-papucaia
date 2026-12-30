/* Avisos no celular, de 3 em 3 dias. O aplicativo manda só tipos e datas, sem nomes nem valores.
   KV AVISOS: promos (o que o robô procura), a:uid:aparelho (inscrição e último envio) e l:dono ou l:uid (o que está pendente). */
const CADA=3,TIPOS=['conta','estoque','ferias','nota','fiado','volta','promo'],HOSTS=/(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const T=new TextEncoder(),u8=(...p)=>{const r=new Uint8Array(p.reduce((s,x)=>s+x.length,0));let i=0;for(const x of p){r.set(x,i);i+=x.length}return r};
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),de64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const hkdf=async(sal,ikm,info,n)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:sal,info},await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']),n*8));
const EC={name:'ECDH',namedCurve:'P-256'};
/* RFC 8291: só o aparelho consegue ler o texto */
export async function cifra(sub,txt){
  const ua=de64(sub.keys.p256dh),au=de64(sub.keys.auth),par=await crypto.subtle.generateKey(EC,true,['deriveBits']),pub=new Uint8Array(await crypto.subtle.exportKey('raw',par.publicKey)),sal=crypto.getRandomValues(new Uint8Array(16));
  const seg=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:await crypto.subtle.importKey('raw',ua,EC,false,[])},par.privateKey,256));
  const ikm=await hkdf(au,seg,u8(T.encode('WebPush: info\0'),ua,pub),32),cek=await hkdf(sal,ikm,T.encode('Content-Encoding: aes128gcm\0'),16),iv=await hkdf(sal,ikm,T.encode('Content-Encoding: nonce\0'),12);
  const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']),u8(T.encode(txt),[2])));
  return u8(sal,[0,0,16,0,65],pub,c);
}
export async function vapid(url,e){
  const p=de64(e.VAPID),k=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64(p.slice(1,33)),y:b64(p.slice(33)),d:e.VAPID_PRIV},{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const j=o=>b64(T.encode(JSON.stringify(o))),t=j({typ:'JWT',alg:'ES256'})+'.'+j({aud:new URL(url).origin,exp:Math.floor(Date.now()/1000)+43200,sub:e.ORIGEM});
  return'vapid t='+t+'.'+b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,T.encode(t)))+', k='+e.VAPID;
}
const manda=async(sub,o,e)=>(await(e.busca||fetch)(sub.endpoint,{method:'POST',headers:{authorization:await vapid(sub.endpoint,e),'content-encoding':'aes128gcm','content-type':'application/octet-stream',ttl:'86400',urgency:'normal'},body:await cifra(sub,JSON.stringify(o)),signal:AbortSignal.timeout(15000)})).status;
export const hojeRJ=t=>new Date(t-108e5).toISOString().slice(0,10);
const n=(q,um,mais)=>q+' '+(q>1?mais:um);
export function resumo(lista,dia){
  const c={},v=[0,0,0];let total=0;
  for(const[t,de,venc]of lista){if(de&&de>dia)continue;total++;if(t==='conta')v[venc<dia?0:venc===dia?1:2]++;else c[t]=(c[t]||0)+1}
  if(!total)return null;
  const l=[v[0]&&n(v[0],'conta vencida','contas vencidas'),v[1]&&n(v[1],'conta vence hoje','contas vencem hoje'),v[2]&&n(v[2],'conta a vencer','contas a vencer'),c.estoque&&n(c.estoque,'produto para repor','produtos para repor'),c.fiado&&n(c.fiado,'fiado para cobrar','fiados para cobrar'),c.nota&&n(c.nota,'nota para emitir','notas para emitir'),c.promo&&n(c.promo,'promoção de fornecedor','promoções de fornecedores'),c.volta&&n(c.volta,'cliente para chamar de volta','clientes para chamar de volta'),c.ferias&&n(c.ferias,'pessoa com férias a marcar','pessoas com férias a marcar')].filter(Boolean);
  return{titulo:total>1?total+' avisos na borracharia':'1 aviso na borracharia',texto:l.join('\n')};
}
const falha=(msg,st=400)=>{throw{msg,st}};
async function quem(req,e){
  const tok=(req.headers.get('authorization')||'').replace(/^Bearer /,'');let uid;try{uid=JSON.parse(atob(tok.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).user_id}catch{}
  if(!/^[\w-]{1,128}$/.test(uid||''))falha('Entre no sistema de novo.',401);
  const r=await(e.busca||fetch)((e.FIRESTORE||'https://firestore.googleapis.com')+'/v1/projects/'+e.PROJETO+'/databases/(default)/documents/usuarios/'+uid,{headers:{authorization:'Bearer '+tok}});
  if(!r.ok)falha('Entre no sistema de novo.',401);const f=(await r.json()).fields||{};if(!f.ativo?.booleanValue)falha('Seu acesso está desligado.',403);
  const papel=f.papel?.stringValue;if(papel!=='dono'&&papel!=='funcionario')falha('Os avisos são para o dono e o funcionário.',403);return{uid,papel};
}
const aparelho=async(uid,url)=>'a:'+uid+':'+b64(await crypto.subtle.digest('SHA-256',T.encode(url))).slice(0,24);
async function trata(req,e){
  const u=await quem(req,e),txt=await req.text();if(txt.length>20000)falha('Pedido grande demais.');let b;try{b=JSON.parse(txt)}catch{falha('Pedido inválido.')}
  const KV=e.AVISOS,data=x=>/^\d{4}-\d\d-\d\d$/.test(x);
  /* o que o robô de promoções deve procurar: nomes de produtos e lojas, sem custo nem estoque */
  if(b.acao==='promos'){
    if(u.papel!=='dono')falha('Só o dono muda as promoções.',403);const tx=(v,n)=>String(v??'').slice(0,n).trim(),L=v=>Array.isArray(v)?v:[],url=v=>{try{const x=new URL(v);return x.protocol==='https:'&&x.hostname.includes('.')&&v.length<=300}catch{return false}};
    await KV.put('promos',JSON.stringify({lojas:L(b.lojas).filter(l=>url(l?.u)).slice(0,15).map(l=>({n:tx(l.n,40),u:l.u})),fora:L(b.fora).slice(0,30).map(x=>tx(x,40)),itens:L(b.itens).map(x=>tx(x,90)).filter(Boolean).slice(0,60),cep:/^\d{8}$/.test(b.cep)?b.cep:''}));return{ok:1}}
  if(b.acao==='lista'){
    if(!Array.isArray(b.lista)||b.lista.length>400||!b.lista.every(x=>Array.isArray(x)&&TIPOS.includes(x[0])&&(!x[1]||data(x[1]))&&(!x[2]||data(x[2]))))falha('Lista inválida.');
    const o={lista:b.lista.map(x=>x.slice(0,3))};if(u.papel==='dono'&&b.ativos&&typeof b.ativos==='object')o.ativos=Object.fromEntries(Object.entries(b.ativos).slice(0,50).map(([k,v])=>[String(k).slice(0,128),String(v).slice(0,20)]));
    await KV.put('l:'+(u.papel==='dono'?'dono':u.uid),JSON.stringify(o));return{ok:1}}
  let url;try{url=new URL(b.sub?.endpoint||b.endpoint)}catch{falha('Aparelho inválido.')}
  if(url.protocol!=='https:'||!HOSTS.test(url.hostname)||url.href.length>1500)falha('Este navegador não é aceito para avisos.');
  const k=await aparelho(u.uid,url.href);
  if(b.acao==='desligar'){await KV.delete(k);return{ok:1}}
  if(b.acao==='ligar'){
    const c=b.sub.keys||{};let p,a;try{p=de64(c.p256dh);a=de64(c.auth)}catch{}if(p?.length!==65||a?.length!==16)falha('Aparelho inválido.');
    const sub={endpoint:url.href,keys:{p256dh:c.p256dh,auth:c.auth}},st=await manda(sub,{titulo:'Avisos ligados',texto:'Você recebe um resumo a cada '+CADA+' dias, enquanto houver algo pendente.'},e);
    if(st>=300)falha('O celular não aceitou o aviso de teste ('+st+'). Desligue e ligue de novo.',502);
    const v=await KV.get(k,'json');await KV.put(k,JSON.stringify({sub,uid:u.uid,papel:u.papel,ult:v?.ult||''}));return{ok:1}}
  falha('Pedido inválido.');
}
export async function avisos(req,e){
  const cors={'access-control-allow-origin':e.ORIGEM,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST',vary:'origin'},re=(x,st=200)=>new Response(JSON.stringify(x),{status:st,headers:{...cors,'content-type':'application/json'}});
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(!e.AVISOS||!e.VAPID||!e.VAPID_PRIV)return re({msg:'Os avisos ainda não foram ligados no servidor.'},503);
  if(req.method==='GET')return re({chave:e.VAPID});
  try{return re(await trata(req,e))}catch(x){if(!x?.msg)console.error(x);return re({msg:x?.msg||'Erro no servidor de avisos.'},x?.st||500)}
}
/* leitura pública, usada pelo robô no GitHub */
export const promos=async e=>new Response(await e.AVISOS?.get('promos')||'{}',{headers:{'content-type':'application/json','cache-control':'no-store'}});
/* roda uma vez por dia e só envia a quem está há 3 dias ou mais sem aviso */
export async function rodada(e,agora=Date.now()){
  if(!e.AVISOS||!e.VAPID||!e.VAPID_PRIV)return;
  const KV=e.AVISOS,dia=hojeRJ(agora),dn=await KV.get('l:dono','json');let cursor;
  do{const p=await KV.list({prefix:'a:',cursor});cursor=p.list_complete?null:p.cursor;
    for(const{name}of p.keys)try{
      const a=await KV.get(name,'json');if(!a)continue;
      if(dn?.ativos&&dn.ativos[a.uid]!==a.papel){await KV.delete(name);continue}
      if(a.ult&&(Date.parse(dia)-Date.parse(a.ult))/864e5<CADA)continue;
      const l=a.papel==='dono'?dn:await KV.get('l:'+a.uid,'json'),r=l&&resumo(l.lista,dia);if(!r)continue;
      const st=await manda(a.sub,r,e);
      if(st===404||st===410)await KV.delete(name);else if(st<300)await KV.put(name,JSON.stringify({...a,ult:dia}));else console.error('aviso recusado',st);
    }catch(x){console.error(x)}
  }while(cursor);
}
