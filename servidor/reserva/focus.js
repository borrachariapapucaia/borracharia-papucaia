/* RESERVA, desligada: versão que emite por um intermediário pago (Focus NFe). O sistema usa ../worker.js, que envia direto ao governo. */
/* Servidor de notas da Borracharia Papucaia (Cloudflare Workers, plano gratuito).
   Segredos e variáveis: FOCUS_TOKEN, PROJETO (id do Firebase), AMBIENTE (homologacao ou producao), ORIGEM (endereço do aplicativo).
   A chave das notas fica só aqui. Quem pede é conferido pelo próprio Firebase: os dados são lidos com o login
   da pessoa, então as regras do banco valem também neste servidor. */
const val=v=>v==null?null:'stringValue'in v?v.stringValue:'integerValue'in v?+v.integerValue:'doubleValue'in v?v.doubleValue:'booleanValue'in v?v.booleanValue:'mapValue'in v?obj(v.mapValue.fields):'arrayValue'in v?(v.arrayValue.values||[]).map(val):null;
const obj=f=>Object.fromEntries(Object.entries(f||{}).map(([k,v])=>[k,val(v)]));
const falha=(msg,st=400)=>{throw{msg,st}};
const so=s=>String(s||'').toUpperCase().replace(/[^0-9A-Z]/g,''),din=c=>Math.round(c)/100;
const FORMA={Pix:'20',Dinheiro:'01','Débito':'04','Crédito':'03'};
const agora=()=>new Date(Date.now()-108e5).toISOString().slice(0,19)+'-03:00';

export const bruto=o=>o.itens.reduce((s,i)=>s+Math.round(i.q*i.preco),0);
/* divide um valor em partes proporcionais sem perder centavos */
export function rateia(total,pesos){const s=pesos.reduce((a,b)=>a+b,0);let r=total;return pesos.map((p,i)=>{const v=i===pesos.length-1?r:s?Math.round(total*p/s):0;r-=v;return v})}
export function partes(o){const b=bruto(o),t=Math.max(0,b-(o.desconto||0)),bs=o.itens.filter(i=>i.t==='s').reduce((s,i)=>s+Math.round(i.q*i.preco),0),s=b?Math.round(bs*t/b):0;return{s,p:t-s,t}}

export function montaServico(o,c,cli,servs){
  const its=o.itens.filter(i=>i.t==='s'),cod=[...new Set(its.map(i=>so(servs[i.id]?.ctn||c.ctn||'140101')))];
  if(cod.length>1)falha('Este atendimento tem serviços com códigos fiscais diferentes. Separe em dois atendimentos.');
  const nbs=[...new Set(its.map(i=>so(servs[i.id]?.nbs||c.nbs)).filter(Boolean))],doc=so(o.doc||cli?.doc);
  const n={data_emissao:agora(),data_competencia:o.dia,codigo_municipio_emissora:+(c.ibge||3300803),cnpj_prestador:so(c.cnpj),
    codigo_opcao_simples_nacional:3,regime_tributario_simples_nacional:1,regime_especial_tributacao:0,
    codigo_municipio_prestacao:+(c.ibge||3300803),codigo_tributacao_nacional_iss:cod[0],
    descricao_servico:its.map(i=>i.q+'x '+i.nome).join('; ')+(o.placa?'. Veículo placa '+o.placa:''),
    valor_servico:din(partes(o).s),tributacao_iss:1,tipo_retencao_iss:1,percentual_total_tributos_simples_nacional:(+c.aliqS||6).toFixed(2)};
  if(c.im&&c.imNota)n.inscricao_municipal_prestador=so(c.im);
  if(nbs.length===1)n.codigo_nbs=nbs[0];
  if(doc){n[doc.length===11?'cpf_tomador':'cnpj_tomador']=doc;n.razao_social_tomador=o.cliente||cli?.nome;
    if(cli?.ibge&&cli.cep&&cli.rua&&cli.num&&cli.bairro)Object.assign(n,{codigo_municipio_tomador:+cli.ibge,cep_tomador:so(cli.cep),logradouro_tomador:cli.rua,numero_tomador:cli.num,bairro_tomador:cli.bairro});
    if(cli?.email)n.email_tomador=cli.email}
  return{...n,...(c.extraServico||{})};
}
export function montaProduto(o,c,cli,prods,teste){
  const its=o.itens.filter(i=>i.t==='p'),v=partes(o).p,br=its.map(i=>Math.round(i.q*i.preco)),ds=rateia(br.reduce((a,b)=>a+b,0)-v,br),doc=so(o.doc||cli?.doc);
  const items=its.map((i,k)=>{const p=prods[i.id]||{},ncm=so(p.ncm);if(ncm.length!==8)falha('Falta o NCM de "'+i.nome+'". Complete no Estoque.');
    const x={numero_item:String(k+1),codigo_produto:String(i.id).slice(-40),descricao:teste&&k===0?'NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL':i.nome.slice(0,120),codigo_ncm:ncm,cfop:i.st?'5405':'5102',unidade_comercial:'UN',unidade_tributavel:'UN',quantidade_comercial:i.q,quantidade_tributavel:i.q,valor_unitario_comercial:din(i.preco),valor_unitario_tributavel:din(i.preco),valor_bruto:din(br[k]),icms_origem:'0',icms_situacao_tributaria:i.st?'500':'102'};
    if(ds[k])x.valor_desconto=din(ds[k]);if(so(p.cest).length===7)x.cest=so(p.cest);return{...x,...(c.extraProduto||{})}});
  const pg={};for(const p of o.pags||[])pg[FORMA[p.forma]||'99']=(pg[FORMA[p.forma]||'99']||0)+p.valor;
  const t=partes(o).t,pagou=Object.values(pg).reduce((a,b)=>a+b,0);if(t>pagou)pg['05']=t-pagou;
  const ks=Object.keys(pg),vs=rateia(v,ks.map(k=>pg[k]));
  const n={cnpj_emitente:so(c.cnpj),data_emissao:agora(),natureza_operacao:'VENDA AO CONSUMIDOR',presenca_comprador:'1',modalidade_frete:'9',local_destino:'1',indicador_inscricao_estadual_destinatario:'9',items,
    formas_pagamento:ks.map((k,i)=>({forma_pagamento:k,valor_pagamento:din(vs[i]),...(k==='03'||k==='04'?{tipo_integracao:'2'}:{})})).filter(x=>x.valor_pagamento>0)};
  if(doc){n[doc.length===11?'cpf_destinatario':'cnpj_destinatario']=doc;if(o.cliente)n.nome_destinatario=o.cliente}
  return n;
}
const host=e=>e.FOCUS_URL||(e.AMBIENTE==='producao'?'https://api.focusnfe.com.br':'https://homologacao.focusnfe.com.br');
async function focus(e,met,rota,corpo){
  const r=await fetch(host(e)+'/v2/'+rota,{method:met,headers:{authorization:'Basic '+btoa(e.FOCUS_TOKEN+':'),'content-type':'application/json'},body:corpo?JSON.stringify(corpo):undefined});
  if(r.status===401||r.status===403)falha('A chave do emissor de notas foi recusada. Confira o FOCUS_TOKEN.',502);
  if(r.status>=500)falha('O emissor de notas está fora do ar. Tente de novo em alguns minutos.',502);
  return{st:r.status,j:await r.json().catch(()=>({}))};
}
const arq=(e,c)=>c?/^https:/.test(c)?c:host(e)+c:'';
const limpa=(e,j,ref)=>({st:j.status||'erro_autorizacao',ref,num:String(j.numero||''),chave:String(j.chave_nfe||j.codigo_verificacao||''),pdf:arq(e,j.url_danfse||j.caminho_danfe||j.url),xml:arq(e,j.caminho_xml_nota_fiscal),
  msg:j.status==='autorizado'||j.status==='cancelado'?'':[j.mensagem_sefaz,j.mensagem,...(j.erros||[]).map(x=>[x.mensagem,x.correcao].filter(Boolean).join(' '))].filter(Boolean).join(' ').slice(0,600),teste:e.AMBIENTE!=='producao'});

export async function trata(req,e){
  const tok=(req.headers.get('authorization')||'').replace(/^Bearer /,'');if(!tok)falha('Entre no sistema de novo.',401);
  let uid;try{uid=JSON.parse(atob(tok.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).user_id}catch{falha('Entre no sistema de novo.',401)}
  const base=(e.FIRESTORE||'https://firestore.googleapis.com')+'/v1/projects/'+e.PROJETO+'/databases/(default)/documents/';
  const ler=async p=>{const r=await fetch(base+p,{headers:{authorization:'Bearer '+tok}});if(r.status===404)return null;if(!r.ok)falha(r.status===401?'Entre no sistema de novo.':'Você não tem acesso a este registro.',r.status===401?401:403);return obj((await r.json()).fields)};
  if(!/^[\w-]+$/.test(uid||''))falha('Entre no sistema de novo.',401);
  const eu=await ler('usuarios/'+uid);if(!eu?.ativo||!['dono','funcionario'].includes(eu.papel))falha('Você não tem permissão para emitir notas.',403);
  const{os:id,t,acao,motivo}=await req.json();if(!/^[A-Za-z0-9]{1,60}$/.test(id||'')||!['s','p'].includes(t))falha('Pedido inválido.');
  const o=await ler('os/'+id);if(!o)falha('Atendimento não encontrado. Se foi feito sem internet, espere enviar.',404);
  const v=o.notas?.[t]?.v||0,ref=id+t+(v||''),rota=t==='s'?'nfsen':'nfce';
  if(acao==='consultar'){const r=await focus(e,'GET',rota+'/'+ref);if(r.st===404)falha('Essa nota ainda não foi enviada.',404);return limpa(e,r.j,ref)}
  if(acao==='cancelar'){
    if(eu.papel!=='dono')falha('Só o dono pode cancelar notas.',403);
    const m=String(motivo||'').trim();if(m.length<15||m.length>200)falha('Explique o motivo com 15 a 200 letras.');
    const r=await focus(e,'DELETE',rota+'/'+ref,{justificativa:m});if(r.j.status!=='cancelado')falha(limpa(e,r.j,ref).msg||'O cancelamento não foi aceito.');return{st:'cancelado'};
  }
  if(acao!=='emitir')falha('Pedido inválido.');
  if(o.status!=='concluida')falha('Conclua o atendimento antes de emitir a nota.');
  const c=await ler('config/publico')||{};if(so(c.cnpj).length!==14)falha('Preencha o CNPJ da empresa em Ajustes.');
  if(!partes(o)[t])falha('Não há valor para esta nota.');
  const cli=o.cid?await ler('clientes/'+o.cid):null,cad={},col=t==='s'?'servicos':'produtos';
  for(const i of o.itens.filter(i=>i.t===t))if(/^[\w-]+$/.test(i.id)&&!cad[i.id])cad[i.id]=await ler(col+'/'+i.id)||{};
  const r=await focus(e,'POST',rota+'?ref='+ref,t==='s'?montaServico(o,c,cli,cad):montaProduto(o,c,cli,cad,e.AMBIENTE!=='producao'));
  /* referência já usada: a nota existe, então só traz o resultado, sem emitir outra */
  if(r.st===422&&/refer|autorizad|process/i.test(r.j.mensagem||'')){const g=await focus(e,'GET',rota+'/'+ref);if(g.st===200)return limpa(e,g.j,ref)}
  return limpa(e,r.j,ref);
}
export default{async fetch(req,e){
  const cors={'access-control-allow-origin':e.ORIGEM||'null','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST','vary':'origin'};
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  const re=(x,st=200)=>new Response(JSON.stringify(x),{status:st,headers:{...cors,'content-type':'application/json'}});
  if(req.method!=='POST'||new URL(req.url).pathname!=='/nota')return re({msg:'Servidor de notas no ar.'},req.method==='GET'?200:404);
  try{return re(await trata(req,e))}catch(x){if(!x?.msg)console.error(x);return re({msg:x?.msg||'Erro no servidor de notas.'},x?.st||500)}
}};
