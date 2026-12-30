/* Robô de promoções. Roda no GitHub Actions, uma vez por dia, e grava ofertas.json no ramo "ofertas".
   Lê só preço público, respeita o robots.txt de cada loja, se identifica e espera entre um pedido e outro.
   Não usa Firebase e não conhece os custos da loja: a comparação é feita no aplicativo. */
import fs from'node:fs';import{LOJAS}from'../confianca.mjs';
const UA='Mozilla/5.0 (compatible; PapucaiaPrecos/1.0; +https://borrachariapapucaia.github.io/borracharia-papucaia/)';
const CFG=process.env.PROMOS??'https://papucaia-notas.borracharia-papucaia.workers.dev/promos',SAIDA=process.env.SAIDA||'ofertas.json',ESPERA=+(process.env.ESPERA||1500),CEP0='28691207';
const dorme=t=>new Promise(f=>setTimeout(f,t));
export const limpo=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const html=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/&(\w)(acute|grave|circ|tilde|cedil|uml);/g,'$1').replace(/&[a-z]+;/g,' ').replace(/\s+/g,' ').trim();
const num=s=>{s=String(s).replace(/[^\d.,]/g,'');return s.includes(',')?+s.replace(/\./g,'').replace(',','.'):+s};
/* ---------- entender o nome do produto ---------- */
export function medida(s){
  const t=limpo(s);let m=t.match(/(?<![\d.,])(\d{2,3})\s*[\/-]\s*(\d{2,3})\s*(?:-|z?r|aro|\s)*\s*(\d{2}(?:[.,]5)?)(?![\d%])/);
  if(m&&+m[1]>=50&&+m[1]<=455&&+m[2]>=25&&+m[2]<=100&&parseFloat(m[3])>=8&&parseFloat(m[3])<=26)return{l:m[1],p:m[2],a:m[3].replace(',','.'),k:`${m[1]}/${m[2]}-${m[3].replace(',','.')}`};
  m=t.match(/(?<![\d.,])(\d{1,2}[.,]\d{2})\s*(?:-|r|aro|\s)+\s*(\d{2})(?!\d)/);if(m&&+m[2]>=8&&+m[2]<=26)return{l:m[1].replace(',','.'),p:'',a:m[2],k:m[1].replace(',','.')+'-'+m[2]};
  return null;
}
export const carga=s=>{const m=String(s).toUpperCase().match(/(?<![\d\/.])(\d{2,3})(?:\/\d{2,3})?\s?([H-NP-WYZ])(?![A-Z0-9])/);return m&&+m[1]>=30&&+m[1]<=170?+m[1]:0};
const MARCAS='pirelli goodyear firestone bridgestone michelin continental dunlop hankook kumho yokohama bfgoodrich general barum westlake goodride xbri aptany sumitomo falken toyo maxxis levorin rinaldi technic metzeler vipal vulcaflex schebor schrader tortuga magnum speedmax onyx dynamo fate dayton fuzion seiberling kelly aderenza roadking atlas triangle linglong sailun giti nexen laufenn cooper cst ira remsa royal black jinyu durable winrun'.split(' ');
export const marca=s=>{const t=' '+limpo(s).replace(/[^a-z0-9]+/g,' ')+' ';return MARCAS.find(m=>t.includes(' '+m+' '))||''};
/* quantas peças vêm: "caixa com 120", "cx/25", "kit 4 pneus" */
export function pacote(s){
  const t=limpo(s);let m=t.match(/(?:caixa|cx|pacote|pct|pote|embalagem|jogo|kit)\s*(?:c\/|c\.|com|de|\/|-)?\s*(?:c\/|com)?\s*(\d{1,4})(?!\s*(?:mm|cm|ml|l\b|g\b|kg|x|\/|,|\.))/)||t.match(/\bc(?:\/|om)\s*(\d{1,4})\s*(?:un|pc|pec|und|rem|val|\)|$|-)/)||t.match(/\b(\d{1,4})\s*(?:unidades|unids?|und|pecas|pcs|pneus)\b/);
  m||=t.match(/^\s*(\d{1,3})\s+(?:bicos|valvulas|pneus|camaras|remendos|manchoes|refis)/);
  if(!m&&/\b(par|dupla)\b/.test(t))return 2;const q=m?+m[1]:1;return q>=1&&q<=2000?q:1;
}
const VAZIO=new Set('de da do para com a o e em por un und unidade unidades pc pcs pecas cx caixa c novo original kit sem tipo cor preto preta borracharia uso profissional'.split(' '));
export const palavras=s=>[...new Set((limpo(s).replace(/\brem[\s-]*0*(\d{1,2})\b/g,'r$1').replace(/\b([a-z]{1,3})[\s-]+0*(\d{1,3})\b/g,(x,a,b)=>['de','com','c','cx','un','mm','aro'].includes(a)?x:a+b).replace(/\b([a-z]{1,3})0+(\d)/g,'$1$2').match(/[a-z0-9]+(?:[.,]\d+)?/g)||[]).filter(w=>!VAZIO.has(w)&&(w.length>1||/\d/.test(w))))];
const camara=s=>/\bcamara/.test(limpo(s)),ruim=s=>/remold|recauchut|recapad|usad[oa]|meia vida|seminov|estepe|prova d.? ?agua|miniatura|adesivo de/.test(limpo(s));
/* só aceita o que é mesmo o produto pedido */
export function serve(termo,nome){
  if(ruim(nome)&&!ruim(termo))return null;const a=medida(termo),b=medida(nome),cp=pacote(nome),ct=pacote(termo),q=ct>1&&cp===ct?1:cp/ct;
  if(a){if(camara(termo)!==camara(nome))return null;if(!b||a.k!==b.k)return null;
    /* pneu de carga: 9.00-20 (diagonal) não é 9.00R20 (radial) */
    if(/\d\.\d\d\s*-\s*\d\d/.test(termo)&&/\d\.\d\d\s*r\s*\d\d/i.test(nome))return null;if(!camara(termo)&&!/pneu/.test(limpo(nome))&&!marca(nome))return null;
    const ma=marca(termo),mb=marca(nome),ca=carga(termo),cb=carga(nome);return{q:Math.max(1,cp),m:!ma?null:ma===mb,c:ca&&cb?cb>=ca:null}}
  const A=palavras(termo.replace(/\b(cx|caixa|kit)\b.*$/i,'')||termo),B=new Set(palavras(nome));if(!A.length)return null;
  if(A.filter(w=>/\d/.test(w)).some(w=>!B.has(w)))return null;const tem=w=>B.has(w)||[...B].some(x=>w.length>4&&x.length>4&&(x.startsWith(w.slice(0,-1))||w.startsWith(x.slice(0,-1))));
  if(!tem(A[0]))return null;const ma=marca(termo),mb=marca(nome),R=A.filter(w=>w!==ma);if(R.filter(tem).length/R.length<.75)return null;
  return{q:Math.max(1,q),m:!ma?null:ma===mb,c:null};
}
/* ---------- pedidos, com calma e respeitando o robots.txt ---------- */
class Loja{
  constructor(l){Object.assign(this,l);this.nome=l.n;this.o=new URL(l.u.replace(/\{[^}]*\}/g,'1')).origin;this.ult=0;this.n=0;this.erros=0;this.regras=[]}
  async pede(url,op={}){
    const u=new URL(url,this.o);if(u.origin!==this.o)throw new Error('fora da loja');if(!this.livre(u.pathname+u.search))throw new Error('a loja não permite robôs nessa página');
    if(this.n>=260)throw new Error('limite de consultas do dia');await dorme(Math.max(0,this.ult+ESPERA-Date.now()));this.ult=Date.now();this.n++;
    const r=await fetch(u,{...op,headers:{'user-agent':UA,'accept-language':'pt-BR',...op.headers},signal:AbortSignal.timeout(25000)});this.ult=Date.now();
    if([401,403,407,429,503].includes(r.status)){this.fim=r.status===429?'pediu para parar':'não aceita robôs';throw new Error(this.fim)}
    const b=Buffer.from(await r.arrayBuffer()),iso=/iso-8859-1/i.test(r.headers.get('content-type')||'')||/charset=["']?iso-8859-1/i.test(b.subarray(0,3000).toString('latin1'));
    const t=b.toString(iso?'latin1':'utf8');if(t.length<60000&&/<title>[^<]*(captcha|just a moment|challenge|verifica)/i.test(t)||/challenge-central/.test(r.url)){this.fim='não aceita robôs';throw new Error(this.fim)}
    if(!r.ok&&r.status!==206&&r.status!==404)throw new Error('erro '+r.status);return{t,s:r.status,r};
  }
  async robots(){try{const r=await fetch(this.o+'/robots.txt',{headers:{'user-agent':UA},signal:AbortSignal.timeout(15000)}),t=r.ok?await r.text():'';if(/^\s*</.test(t))return;this.regras=lerRobots(t)}catch{}}
  livre(c){let m=null;for(const x of this.regras)if(x.re.test(c)&&(!m||x.p.length>m.p.length||(x.p.length===m.p.length&&x.ok)))m=x;return!m||m.ok}
}
export function lerRobots(t){
  let ag=[],dentro=false,r=[],esp=[];for(const ln of t.split(/\r?\n/)){const m=ln.replace(/#.*/,'').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);if(!m)continue;const k=m[1].toLowerCase(),v=m[2];
    if(k==='user-agent'){if(dentro){ag=[];dentro=false}ag.push(v.toLowerCase());continue}
    if(k!=='allow'&&k!=='disallow')continue;dentro=true;if(!v)continue;const x={ok:k==='allow',p:v,re:new RegExp('^'+v.replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*').replace(/\\\$$/,'$'))};
    if(ag.some(a=>a.includes('papucaiaprecos')))esp.push(x);if(ag.includes('*'))r.push(x)}
  return esp.length?esp:r;
}
/* ---------- tipos de loja ---------- */
const busca=t=>{const m=medida(t);return m?(camara(t)?'camara de ar ':'pneu ')+(m.p?`${m.l}/${m.p} r${m.a}`:`${m.l}-${m.a}`):palavras(t).slice(0,5).join(' ')};
const T={
  vtex:{
    acha:async(l,t)=>{const{t:x}=await l.pede('/api/catalog_system/pub/products/search?ft='+encodeURIComponent(busca(t))+'&_from=0&_to=24');const j=JSON.parse(x);
      return j.flatMap(p=>{const i=p.items?.[0],s=i?.sellers?.find(s=>s.commertialOffer?.AvailableQuantity>0);return s?[{n:p.productName,b:p.brand,p:s.commertialOffer.Price,u:p.link?new URL(new URL(p.link).pathname,l.o).href:'',id:i.itemId,v:s.sellerId,e:s.commertialOffer.AvailableQuantity}]:[]})},
    frete:async(l,os,cep,qt)=>{const its=os.map(o=>({id:o.id,quantity:Math.min(qt,o.e),seller:o.v})),out=[];
      for(const[k,it]of its.entries()){const{t}=await l.pede('/api/checkout/pub/orderForms/simulation?sc=1',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({items:[it],country:'BRA',postalCode:cep})});const j=JSON.parse(t),s=(j.logisticsInfo?.[0]?.slas||[]).filter(z=>z.deliveryChannel==='delivery').sort((a,b)=>a.price-b.price)[0];
        out[k]=s?{f:s.price/100,q:it.quantity,d:parseInt(s.shippingEstimate)||0}:{nao:1};if(j.items?.[0]?.sellingPrice)out[k].p=j.items[0].sellingPrice/100}return out}},
  tray:{
    acha:async(l,t)=>{const m=medida(t),{t:x}=await l.pede('/loja/busca.php?palavra_busca='+encodeURIComponent(m&&!camara(t)?(m.p?`${m.l}/${m.p}`:m.l):busca(t)));return cartoes(x,l.o)},
    frete:async(l,os,cep,qt)=>{const out=[];for(const[k,o]of os.entries()){const{t}=await l.pede(o.u),m=t.match(/data-url=['"]([^'"]*\/mvc\/store\/product\/shipping\/?\?[^'"]+)['"]/),id=t.match(/IdProd=(\d+)/)?.[1]||t.match(/"(?:product_id|idProduct|id_produto|productId)"\s*:\s*"?(\d+)/i)?.[1];
        const lj=t.match(/loja=([\w]+)/)?.[1];if(!id||!lj){out[k]=null;continue}
        const{t:f}=await l.pede(`/mvc/store/product/shipping/?loja=${lj}&simular=ok&cep1=${cep.slice(0,5)}&cep2=${cep.slice(5)}&quantidade=${qt}&IdProd=${id}`,{headers:{'x-requested-with':'XMLHttpRequest'}});out[k]=freteTray(f,qt)}return out}},
  woo:{acha:async(l,t)=>{const{t:x}=await l.pede('/wp-json/wc/store/v1/products?per_page=30&search='+encodeURIComponent(medida(t)?busca(t):palavras(t)[0]));const j=JSON.parse(x.slice(x.indexOf('[')));return j.filter(p=>p.is_in_stock&&+p.prices?.price>0).map(p=>({n:html(p.name),p:+p.prices.price/10**(p.prices.currency_minor_unit??2),u:p.permalink}))}},
  shopify:{acha:async(l,t)=>{const{t:x}=await l.pede('/search/suggest.json?resources[type]=product&resources[limit]=10&q='+encodeURIComponent(busca(t)));return(JSON.parse(x).resources?.results?.products||[]).filter(p=>p.available).map(p=>({n:html(p.title),p:num(p.price),u:new URL(p.url.split('?')[0],l.o).href}))}},
  pagina:{acha:async(l,t)=>{let u=l.u;if(/\{/.test(u)){const m=medida(t);if(/\{busca\}/.test(u))u=u.replace('{busca}',encodeURIComponent(busca(t)));else if(!m||!m.p||camara(t))return[];else u=u.replace('{medida}',`${m.l}-${m.p}-${m.a}`).replace('{largura}',m.l).replace('{perfil}',m.p).replace('{aro}',m.a)}
    l.pags??=new Map();if(!l.pags.has(u)){const{t:x,s}=await l.pede(u);l.pags.set(u,s===404?[]:juntas(x,l.o))}return l.pags.get(u)}}
};
export function freteTray(f,q){
  const t=html(f);if(/n[aã]o (atende|entrega)|indispon[ií]vel para|nenhuma forma/i.test(t))return{nao:1};const v=[];
  for(const m of f.matchAll(/<tr[\s\S]*?<\/tr>|<li[\s\S]*?<\/li>/gi)){const x=html(m[0]);if(/retir|balc[aã]o/i.test(x))continue;const p=x.match(/R\$\s*([\d.]+,\d\d)/),d=x.match(/(\d+)\s*(?:a\s*(\d+)\s*)?dia/i);if(p||/gr[aá]tis/i.test(x))v.push({f:p?num(p[1]):0,d:d?+(d[2]||d[1]):0,q})}
  return v.sort((a,b)=>a.f-b.f)[0]||null;
}
/* produtos marcados pela própria loja (JSON-LD) */
export function marcados(x,o){
  const r=[],ve=j=>{if(!j||typeof j!=='object')return;if(Array.isArray(j))return j.forEach(ve);const t=[].concat(j['@type']||[]);
    if(t.includes('Product')){const f=[].concat(j.offers||[])[0]||{},p=num(f.price??f.lowPrice??f.offers?.[0]?.price??'');if(p>0&&!/OutOfStock|SoldOut|Discontinued/i.test(f.availability||''))r.push({n:html(j.name),b:j.brand?.name||'',p,u:(()=>{try{return new URL(f.url||j.url||j['@id'],o).href}catch{return''}})()})}
    for(const k of['@graph','itemListElement','item','mainEntity','itemOffered'])ve(j[k])};
  for(const m of x.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi))try{ve(JSON.parse(m[1].trim()))}catch{}
  return r;
}
/* listas sem marcação: junta o link do produto com o preço que vem depois dele */
export function cartoes(x,o){
  x=x.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>|<!--[\s\S]*?-->/gi,' ');const g=new Map(),pos=[];
  for(const m of x.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)){const hr=m[1].match(/href=["']([^"'#]+)["']/i)?.[1];if(!hr)continue;let u;try{u=new URL(hr.replace(/&amp;/g,'&'),o)}catch{continue}if(u.origin!==o||u.pathname.length<4||/\/(carrinho|cart|login|checkout|conta)/.test(u.pathname))continue;
    const n=[m[2].match(/<img[^>]*\balt=["']([^"']{6,})["']/i)?.[1],m[1].match(/title=["']([^"']{6,})["']/i)?.[1],m[2].replace(/R\$[\s\S]*/,'')].map(html).filter(n=>n.length>5&&n.length<220);pos.push({u:u.origin+u.pathname,n,i:m.index,f:m.index+m[0].length})}
  for(const[k,p]of pos.entries()){const e=g.get(p.u)||{u:p.u,ns:[],i:p.i,f:p.f};e.ns.push(...p.n);if(p.i-e.f<4000)e.f=p.f;e.k=k;g.set(p.u,e)}
  const r=[];for(const e of g.values()){if(!e.ns.length)continue;const prox=pos.find(p=>p.i>e.f&&p.u!==e.u),tr=x.slice(e.i,Math.min(prox?prox.i:x.length,e.f+3500));
    if(/esgotad|indispon[ií]vel|avise-me|fora de estoque|sob consulta/i.test(html(tr)))continue;const v=[];
    for(const m of tr.matchAll(/R\$(?:\s|&nbsp;|<[^>]*>)*([\d.]{1,9},\d\d)/g)){const an=html(tr.slice(Math.max(0,m.index-90),m.index));if(/\d+\s*x\s*(de|sem juros de)?\s*$|\bde:?\s*$|economi|desconto de|juros/i.test(an))continue;v.push(num(m[1]))}
    if(!v.length)continue;const mx=Math.max(...v),p=Math.min(...v.filter(y=>y>=mx*.6));r.push({n:e.ns.sort((a,b)=>b.length-a.length)[0],p,u:e.u})}
  return r;
}
const juntas=(x,o)=>{const a=marcados(x,o),b=cartoes(x,o),v=new Set(a.map(y=>limpo(y.n)));return[...a,...b.filter(y=>!v.has(limpo(y.n)))]};
/* descobre sozinho o tipo das lojas que o dono incluiu */
async function descobre(l){
  if(/\{/.test(l.u)||new URL(l.u).pathname.length>1)return'pagina';
  const{t:x}=await l.pede('/');
  if(/vteximg|vtexassets|vtexcommerce/i.test(x))try{const{t}=await l.pede('/api/catalog_system/pub/products/search?ft=pneu&_from=0&_to=0');if(Array.isArray(JSON.parse(t)))return'vtex'}catch{if(l.fim)throw new Error(l.fim)}
  if(/images\.tcdn\.com\.br|tray tecnologia|traycorp/i.test(x))return'tray';if(/cdn\.shopify\.com/i.test(x))return'shopify';
  if(/woocommerce/i.test(x))try{const{t}=await l.pede('/wp-json/wc/store/v1/products?per_page=1');if(t.includes('"prices"'))return'woo'}catch{if(l.fim)throw new Error(l.fim)}
  return'pagina';
}
/* ---------- a ronda ---------- */
const PADRAO=['175/70 R13','175/65 R14','175/70 R14','185/65 R14','185/65 R15','195/55 R15','205/55 R16','90/90-18','80/100-18','2.75-17','Câmara de ar aro 18','Remendo a frio R-01 Vipal','Remendo a frio R-03 Vipal','Válvula TR 414','Cola vulcanizante CV-00 Vipal'];
async function ronda(l,itens,cep,R){
  const st={n:l.nome,u:l.o,ok:0,msg:'',achou:0,frete:0};
  try{
    await l.robots();l.t??=await descobre(l);const D=T[l.t];
    for(const t of itens){const pn=!!medida(t)||/^pneu/.test(limpo(t));if(l.v==='pneus'&&!pn&&!camara(t))continue;if(l.v==='materiais'&&pn&&!camara(t))continue;
      let a=[];try{a=await D.acha(l,t)}catch(e){if(l.fim)throw e;if(++l.erros>4)throw e;continue}
      st.ok=1;const v=new Set(),os=a.flatMap(o=>{if(!(o.p>0)||!o.u||v.has(o.u))return[];const s=serve(t,o.n+(o.b&&!limpo(o.n).includes(limpo(o.b))?' '+o.b:''));if(!s||o.p<=1&&s.q===1)return[];
        /* muita loja só diz no endereço da página quantas peças vêm na caixa */
        if(s.q===1){const q=pacote(decodeURIComponent(new URL(o.u).pathname.split('/').filter(Boolean).pop()||'').replace(/[-_]+/g,' '));if(q>1&&pacote(t)===1)s.q=q}v.add(o.u);return[{...o,...s}]}).sort((x,y)=>x.p/x.q-y.p/y.q);
      /* as mais baratas, garantindo as da mesma marca */
      const pega=[...new Set([...os.filter(o=>o.m).slice(0,2),...os.slice(0,3)])];if(!pega.length)continue;const qt=pn&&!camara(t)&&pega[0].q===1?2:1;let fr=[];
      if(D.frete)try{fr=await D.frete(l,pega,cep,qt)}catch(e){if(l.fim)throw e}
      for(const[k,o]of pega.entries()){const f=fr[k];if(f?.nao)continue;const p=f?.p||o.p;(R[t]??=[]).push({l:l.nome,n:o.n.slice(0,110),p:Math.round(p*100),q:o.q,u:o.u,...(f?{f:Math.round(f.f*100),fq:f.q,d:f.d}:{}),...(o.m!=null?{m:+o.m}:{}),...(o.c===false?{c:0}:{})});st.achou++;if(f)st.frete++}}
    if(!st.ok&&!l.erros){st.ok=1;st.msg='nenhum produto deste tipo no estoque'}else if(!st.ok)st.msg='não respondeu direito';else if(!st.achou)st.msg='nada parecido com os produtos';
  }catch(e){st.msg=l.fim||e.message||'não abriu';if(!st.achou)st.ok=0}
  return st;
}
/* CNPJ de cada loja, uma vez por mês, na base da Receita publicada pela BrasilAPI */
async function cnpjs(v={}){
  const r={},hj=new Date().toISOString().slice(0,10);let falhas=0;
  for(const[n,{c}]of Object.entries(LOJAS)){if(!c)continue;const a=v[n];if(a&&Date.now()-Date.parse(a.em)<30*864e5){r[n]=a;continue}
    if(falhas<3)try{await dorme(4000);const x=await fetch('https://brasilapi.com.br/api/cnpj/v1/'+c,{headers:{'user-agent':UA},signal:AbortSignal.timeout(20000)});if(!x.ok)throw 0;const j=await x.json();if(!j.descricao_situacao_cadastral)throw 0;r[n]={s:String(j.descricao_situacao_cadastral).toUpperCase(),em:hj};continue}catch{falhas++}
    if(a)r[n]=a}
  return r;
}
async function roda(){
  let c={};try{const r=await fetch(CFG,{signal:AbortSignal.timeout(20000)});if(r.ok)c=await r.json()}catch{}
  const base=JSON.parse(fs.readFileSync(new URL('./lojas.json',import.meta.url),'utf8')),fora=new Set(c.fora||[]);
  const lojas=[...base.filter(l=>!fora.has(l.n)),...(c.lojas||[]).slice(0,15).map(l=>({n:String(l.n).slice(0,40),u:l.u,dono:1}))].flatMap(l=>{try{const x=new Loja(l);x.nome=l.n;return x.o.startsWith('https:')?[x]:[]}catch{return[]}});
  const itens=(c.itens?.length?c.itens:PADRAO).map(String).slice(0,60),cep=/^\d{8}$/.test(c.cep||'')?c.cep:CEP0,R={},marcaC=JSON.stringify([itens,[...fora],c.lojas||[],cep]);
  if(process.env.SO_SE_MUDOU&&fs.existsSync(SAIDA)){const v=JSON.parse(fs.readFileSync(SAIDA,'utf8'));if(v.cfg===resumo(marcaC)&&Date.now()-Date.parse(v.em)<20*36e5){console.log('Nada mudou desde a última ronda.');return}}
  let ant={};try{ant=JSON.parse(fs.readFileSync(SAIDA,'utf8')).cnpj||{}}catch{}
  const[cn,...st]=await Promise.all([cnpjs(ant),...lojas.map(l=>ronda(l,itens,cep,R))]);
  for(const[k,s]of st.entries()){s.n=lojas[k].nome;s.c=lojas[k].n;s.t=lojas[k].t;s.dono=lojas[k].dono}
  for(const t in R)R[t]=R[t].sort((a,b)=>tot(a)-tot(b)).filter((o,i,v)=>i<8||(o.m&&v.slice(0,i).filter(x=>x.m).length<3));
  fs.writeFileSync(SAIDA,JSON.stringify({em:new Date().toISOString(),cep,cfg:resumo(marcaC),lojas:st,cnpj:cn,itens:R}));
  for(const s of st)console.log((s.ok?'ok  ':'fora'),s.n.padEnd(28),s.t||'-',s.c+' consultas,',s.achou+' ofertas,',s.frete+' com frete',s.msg);
}
const tot=o=>o.p/o.q+(o.f||0)/((o.fq||1)*o.q),resumo=s=>{let h=5381;for(const c of s)h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
if(process.argv[1]===new URL(import.meta.url).pathname)await roda();
