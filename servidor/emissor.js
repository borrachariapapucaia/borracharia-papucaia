/* Emissor de notas da Borracharia Papucaia, sem intermediário.
   Serviço: NFS-e do Ambiente Nacional (leiaute 1.02). Produto: NFC-e autorizada pela SVRS para a Sefaz RJ (leiaute 4.00).
   Devolução: NF-e modelo 55, de entrada quando o cliente devolve e de saída quando a loja devolve ao fornecedor.
   Monta, assina, envia, consulta e cancela. Serve para o worker.js (Cloudflare) e para o loja.mjs (computador da loja).
   Quem pede é conferido pelo Firebase: tudo é lido e gravado com o login da pessoa, então as regras do banco valem aqui. */
export const falha=(msg,st=400)=>{throw{msg,st}};
const te=new TextEncoder(),td=new TextDecoder();
const so=s=>String(s||'').toUpperCase().replace(/[^0-9A-Z]/g,''),num=s=>String(s||'').replace(/\D/g,'');
const b64=b=>{let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const de64=s=>Uint8Array.from(atob(String(s).replace(/\s/g,'')),c=>c.charCodeAt(0));
const cano=async(b,t)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
const gz=async s=>b64(await cano(te.encode(s),new CompressionStream('gzip')));
const ungz=async s=>td.decode(await cano(de64(s),new DecompressionStream('gzip')));
/* texto aceito pelos esquemas: sem quebra de linha, sem espaço sobrando e só com letras do português */
const lim=(s,n)=>String(s??'').replace(/[–—]/g,'-').replace(/[“”]/g,'"').replace(/[’‘]/g,"'").replace(/[^\x20-\x7e\xa1-\xff]/g,' ').replace(/\s+/g,' ').trim().slice(0,n).trim();
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const T=(t,v)=>v===undefined||v===null||v===''?'':`<${t}>${esc(v)}</${t}>`,G=(t,...x)=>`<${t}>${x.join('')}</${t}>`;
const din=c=>(Math.round(c)/100).toFixed(2);
export const hora=(ms=Date.now())=>new Date(ms-108e5).toISOString().slice(0,19)+'-03:00';
const tira=(x,t)=>x?.match(new RegExp('<(?:\\w+:)?'+t+'(?:\\s[^>]*)?>([^<]*)<'))?.[1]??'';
const REFORMA='2027-03-01'; /* Ato Conjunto RFB/CGIBS 27/2026: IBS e CBS nas notas do Simples a partir desta data */

/* ---------- contas ---------- */
export const bruto=o=>o.itens.reduce((s,i)=>s+Math.round(i.q*i.preco),0);
/* divide um valor em partes proporcionais sem perder centavos */
export function rateia(total,pesos){const s=pesos.reduce((a,b)=>a+b,0);let r=total,ps=s;return pesos.map((p,i)=>{const v=i===pesos.length-1?r:ps?Math.round(r*p/ps):0;r-=v;ps-=p;return v})}
export function partes(o){const b=bruto(o),t=Math.max(0,b-(o.desconto||0)),bs=o.itens.filter(i=>i.t==='s').reduce((s,i)=>s+Math.round(i.q*i.preco),0),s=b?Math.round(bs*t/b):0;return{s,p:t-s,t}}
/* repartição do Simples em 2027 e 2028 (LC 214/2025, Anexo XIX): alíquota da 1ª faixa quando o aplicativo ainda não calculou */
const simples=c=>({es:c.trib?.es||6,ep:c.trib?.ep||4,cbsP:15.33,ibsP:.17});

/* ---------- assinatura XMLDSig ---------- */
const DS='http://www.w3.org/2000/09/xmldsig#',C14='http://www.w3.org/TR/2001/REC-xml-c14n-20010315';
const ALG={1:['SHA-1',DS+'rsa-sha1',DS+'sha1'],256:['SHA-256','http://www.w3.org/2001/04/xmldsig-more#rsa-sha256','http://www.w3.org/2001/04/xmlenc#sha256']};
const der=p=>de64(p.replace(/[\s\S]*?-----BEGIN [^-]+-----/,'').replace(/-----END[\s\S]*/,''));
/* o XML daqui já nasce na forma canônica; falta só repetir o xmlns do pai no elemento assinado */
export async function assina(xml,tag,ns,alg,e){
  const m=xml.match(new RegExp(`<${tag}( [^>]*)>[\\s\\S]*</${tag}>`)),id=m[1].match(/Id="([^"]+)"/)[1],[h,sm,dm]=ALG[alg];
  const dig=b64(await crypto.subtle.digest(h,te.encode(m[0].replace('<'+tag,`<${tag} xmlns="${ns}"`))));
  const si=x=>`<SignedInfo${x}><CanonicalizationMethod Algorithm="${C14}"></CanonicalizationMethod><SignatureMethod Algorithm="${sm}"></SignatureMethod><Reference URI="#${id}"><Transforms><Transform Algorithm="${DS}enveloped-signature"></Transform><Transform Algorithm="${C14}"></Transform></Transforms><DigestMethod Algorithm="${dm}"></DigestMethod><DigestValue>${dig}</DigestValue></Reference></SignedInfo>`;
  if(!/BEGIN PRIVATE KEY/.test(e.CHAVE||'')||!/BEGIN CERTIFICATE/.test(e.CERTIFICADO||''))falha('O certificado digital ainda não foi instalado no servidor de notas.',502);
  const k=await crypto.subtle.importKey('pkcs8',der(e.CHAVE),{name:'RSASSA-PKCS1-v1_5',hash:h},false,['sign']);
  const v=b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',k,te.encode(si(` xmlns="${DS}"`))));
  const s=`<Signature xmlns="${DS}">${si('')}<SignatureValue>${v}</SignatureValue><KeyInfo><X509Data><X509Certificate>${b64(der(e.CERTIFICADO))}</X509Certificate></X509Data></KeyInfo></Signature>`;
  return{xml:xml.replace(`</${tag}>`,()=>`</${tag}>`+s)};
}
/* validade do certificado: a segunda data gravada nele */
export function venceEm(pem){const d=der(pem);let n=0;for(let i=0;i<d.length-15;i++)if((d[i]===0x17&&d[i+1]===13)||(d[i]===0x18&&d[i+1]===15)){if(++n===2){const s=td.decode(d.subarray(i+2,i+2+d[i+1])),a=d[i]===0x17?'20'+s:s;return a.slice(0,4)+'-'+a.slice(4,6)+'-'+a.slice(6,8)}i+=d[i+1]+1}return''}

/* ---------- NFS-e ---------- */
const NS_S='http://www.sped.fazenda.gov.br/nfse';
export const idDps=(c,serie,n)=>'DPS'+(c.ibge||'3300803')+'2'+so(c.cnpj)+String(serie).padStart(5,'0')+String(n).padStart(15,'0');
export function montaServico(o,c,cli,servs,{serie,n,tpAmb,agora=hora(Date.now()-6e4)}){
  const its=o.itens.filter(i=>i.t==='s'),cod=[...new Set(its.map(i=>so(servs[i.id]?.ctn||c.ctn||'140101')))],cMun=String(c.ibge||'3300803');
  if(cod.length>1)falha('Este atendimento tem serviços com códigos fiscais diferentes. Separe em dois atendimentos.');
  if(!/^\d{6}$/.test(cod[0]))falha('O código do serviço precisa ter 6 números, como 14.01.01.');
  const nbs=[...new Set(its.map(i=>num(servs[i.id]?.nbs||c.nbs)||'120013110'))],doc=so(o.doc||cli?.doc),hoje=agora.slice(0,10),dia=o.dia>hoje?hoje:o.dia;
  const end=cli?.ibge&&num(cli.cep).length===8&&cli.rua&&cli.num&&cli.bairro?G('end',G('endNac',T('cMun',cli.ibge),T('CEP',num(cli.cep))),T('xLgr',lim(cli.rua,255)),T('nro',lim(cli.num,60)),T('xCpl',lim(cli.comp,156)),T('xBairro',lim(cli.bairro,60))):'';
  const nome=lim(o.cliente||cli?.nome,300);if(doc&&!nome)falha('Para nota com CPF ou CNPJ, preencha o nome do cliente.');
  const toma=doc?G('toma',T(doc.length===11?'CPF':'CNPJ',doc),T('xNome',nome),end,/^\S+@\S+\.\S+$/.test(cli?.email||'')?T('email',lim(cli.email,80)):''):'';
  const desc=lim(its.map(i=>String(i.q).replace('.',',')+'x '+lim(i.nome,200)).join('; ')+(o.placa?'. Veículo placa '+o.placa:''),2000);
  const ibs=dia>=REFORMA?G('IBSCBS',T('cIndOp',servs[its[0].id]?.indop||'050101'),G('valores',G('trib',T('CST','000'),T('cClassTrib','000001')))):'';
  const id=idDps(c,serie,n);
  return{id,xml:`<DPS xmlns="${NS_S}" versao="1.02"><infDPS Id="${id}">`+T('tpAmb',tpAmb)+T('dhEmi',agora)+T('verAplic','papucaia-3')+T('serie',serie)+T('nDPS',n)+T('dCompet',dia)+T('tpEmit',1)+T('finNFSe',0)+T('cLocEmi',cMun)
    +G('prest',T('CNPJ',so(c.cnpj)),c.imNota?T('IM',lim(c.im,15)):'',G('regTrib',T('opSimpNac',3),T('regApTribSN',1),T('regEspTrib',0)))+toma+T('indDest',0)
    +G('serv',G('locPrest',T('cLocPrestacao',cMun)),G('cServ',T('cTribNac',cod[0]),nbs.length===1?T('cNBS',nbs[0]):'',T('xDescServ',desc)))
    +G('valores',G('vServPrest',T('vServ',din(partes(o).s))),G('trib',G('tribMun',T('tribISSQN',1),T('tpRetISSQN',1)),G('totTrib',T('pTotTribSN',simples(c).es.toFixed(2)))))+ibs+'</infDPS></DPS>'};
}
export const montaCancelS=(chave,c,tpAmb,motivo)=>`<pedRegEvento xmlns="${NS_S}" versao="1.02"><infPedReg Id="PRE${chave}101101">`+T('tpAmb',tpAmb)+T('verAplic','papucaia-3')+T('dhEvento',hora(Date.now()-3e4))+T('CNPJAutor',so(c.cnpj))+T('chNFSe',chave)+G('e101101',T('xDesc','Cancelamento de NFS-e'),T('cMotivo',9),T('xMotivo',lim(motivo,255)))+'</infPedReg></pedRegEvento>';

/* ---------- NFC-e ---------- */
const NS_P='http://www.portalfiscal.inf.br/nfe',FORMA={Pix:'20',Dinheiro:'01','Débito':'04','Crédito':'03'};
const SEMVALOR='NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
export const dv=k=>{let s=0,p=2;for(let i=k.length-1;i>=0;i--){s+=(k.charCodeAt(i)-48)*p;p=p===9?2:p+1}const r=s%11;return r<2?0:11-r};
const QR='https://consultadfe.fazenda.rj.gov.br/consultaNFCe/QRCode',CONSULTA='www.fazenda.rj.gov.br/nfce/consulta';
export function montaProduto(o,c,cli,prods,{serie,n,cnf,tpAmb,agora=hora()}){
  const e={xNome:lim(c.razao,60),rua:lim(c.rua,60),num:lim(c.num,60)||'S/N',bairro:lim(c.bairro,60),cep:num(c.cep),ie:so(c.ie)};
  const f=[['razao','a razão social',e.xNome],['rua','a rua',e.rua],['bairro','o bairro',e.bairro],['cep','o CEP',e.cep.length===8],['ie','a inscrição estadual',e.ie]].filter(x=>!x[2]).map(x=>x[1]);
  if(f.length)falha('Falta '+f.join(', ')+' da empresa. Complete em Ajustes.');
  const its=o.itens.filter(i=>i.t==='p'),v=partes(o).p,br=its.map(i=>Math.round(i.q*i.preco)),ds=rateia(br.reduce((a,b)=>a+b,0)-v,br),doc=so(o.doc||cli?.doc),sn=simples(c),novo=agora.slice(0,10)>=REFORMA;
  const base=['33',agora.slice(2,4)+agora.slice(5,7),so(c.cnpj),'65',String(serie).padStart(3,'0'),String(n).padStart(9,'0'),'1',cnf].join(''),chave=base+dv(base);
  let tT=0,tI=0,tC=0;
  const det=its.map((i,k)=>{const p=prods[i.id]||{},ncm=num(p.ncm);if(ncm.length!==8)falha('Falta o NCM de "'+i.nome+'". Complete no Estoque.');
    const liq=br[k]-ds[k],tr=Math.round(liq*sn.ep/100),mono=/^401[13]/.test(ncm),un=lim(p.un,6)||'UN',cod=lim(i.id,60),nome=tpAmb===2&&k===0?SEMVALOR:lim(i.nome,120),pr=din(i.preco),q=String(+i.q.toFixed(4)),cest=num(p.cest);tT+=tr;
    const pI=+(sn.ep*sn.ibsP/100).toFixed(4),pC=+(sn.ep*sn.cbsP/100).toFixed(4),vI=Math.round(liq*pI/100),vC=Math.round(liq*pC/100);tI+=vI;tC+=vC;
    return`<det nItem="${k+1}">`+G('prod',T('cProd',cod),T('cEAN','SEM GTIN'),T('xProd',nome),T('NCM',ncm),cest.length===7?T('CEST',cest):'',T('CFOP',i.st?'5405':'5102'),T('uCom',un),T('qCom',q),T('vUnCom',pr),T('vProd',din(br[k])),T('cEANTrib','SEM GTIN'),T('uTrib',un),T('qTrib',q),T('vUnTrib',pr),ds[k]?T('vDesc',din(ds[k])):'',T('indTot',1),novo?T('cAtivSN','01'):'')
      +G('imposto',T('vTotTrib',din(tr)),G('ICMS',i.st?G('ICMSSN500',T('orig',p.orig||'0'),T('CSOSN','500')):G('ICMSSN102',T('orig',p.orig||'0'),T('CSOSN','102'))),
        novo?G('IBSCBS',T('CST','000'),T('cClassTrib','000001'),G('gTribSN',G('gIBSSN',T('pIBSSN',pI.toFixed(4)),T('vIBSSN',din(vI))),G('gCBSSN',T('pCBSSN',pC.toFixed(4)),T('vCBSSN',din(vC))))):
        mono?G('PIS',G('PISNT',T('CST','04')))+G('COFINS',G('COFINSNT',T('CST','04'))):G('PIS',G('PISOutr',T('CST','49'),T('vBC','0.00'),T('pPIS','0.00'),T('vPIS','0.00')))+G('COFINS',G('COFINSOutr',T('CST','49'),T('vBC','0.00'),T('pCOFINS','0.00'),T('vCOFINS','0.00'))))+'</det>'}).join('');
  const pg={};for(const p of o.pags||[])pg[FORMA[p.forma]||'99']=(pg[FORMA[p.forma]||'99']||0)+p.valor;
  const t=partes(o).t,pagou=Object.values(pg).reduce((a,b)=>a+b,0);if(t>pagou)pg['05']=t-pagou;
  const ks=Object.keys(pg).sort(),vs=rateia(v,ks.map(k=>pg[k])),sb=br.reduce((a,b)=>a+b,0),z='0.00';
  const pag=G('pag',...ks.map((k,i)=>vs[i]?G('detPag',T('tPag',k),k==='99'?T('xPag','Outros'):'',T('vPag',din(vs[i])),k==='03'||k==='04'?G('card',T('tpIntegra',2)):''):''));
  const xml=`<NFe xmlns="${NS_P}"><infNFe Id="NFe${chave}" versao="4.00">`
    +G('ide',T('cUF',33),T('cNF',cnf),T('natOp','VENDA AO CONSUMIDOR'),T('mod',65),T('serie',serie),T('nNF',n),T('dhEmi',agora),T('tpNF',1),T('idDest',1),T('cMunFG',c.ibge||'3300803'),T('tpImp',4),T('tpEmis',1),T('cDV',chave[43]),T('tpAmb',tpAmb),T('finNFe',1),T('indFinal',1),T('indPres',1),T('procEmi',0),T('verProc','papucaia-3'))
    +G('emit',T('CNPJ',so(c.cnpj)),T('xNome',e.xNome),T('xFant',lim(c.nome,60)),G('enderEmit',T('xLgr',e.rua),T('nro',e.num),T('xBairro',e.bairro),T('cMun',c.ibge||'3300803'),T('xMun',lim(c.cidade,60)||'Cachoeiras de Macacu'),T('UF','RJ'),T('CEP',e.cep),T('cPais','1058'),T('xPais','BRASIL')),T('IE',e.ie),T('CRT',1))
    +(doc?G('dest',T(doc.length===11?'CPF':'CNPJ',doc),tpAmb===2?T('xNome','NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL'):T('xNome',lim(o.cliente||cli?.nome,60)),T('indIEDest',9)):'')+det
    +G('total',G('ICMSTot',...['vBC','vICMS','vICMSDeson','vFCP','vBCST','vST','vFCPST','vFCPSTRet'].map(x=>T(x,z)),T('vProd',din(sb)),T('vFrete',z),T('vSeg',z),T('vDesc',din(sb-v)),...['vII','vIPI','vIPIDevol','vPIS','vCOFINS','vOutro'].map(x=>T(x,z)),T('vNF',din(v)),T('vTotTrib',din(tT))),
      novo?G('IBSCBSTot',T('vBCIBSCBS',z),G('gTribSN',T('vIBSSN',din(tI)),T('vCBSSN',din(tC))))+T('vNFTot',din(v)):'')
    +G('transp',T('modFrete',9))+pag+G('infAdic',T('infCpl',`Tributos aproximados: R$ ${din(tT).replace('.',',')} (Lei 12.741/2012), alíquota do Simples Nacional. Atendimento ${lim(o.n,20)}.${o.placa?' Placa '+lim(o.placa,10)+'.':''}`))+'</infNFe></NFe>';
  return{chave,xml,qr:QR+'?p='+[chave,3,tpAmb].join('|')};
}
export const comQr=(x,qr)=>x.replace('</infNFe>',()=>'</infNFe>'+G('infNFeSupl',T('qrCode',qr),T('urlChave',CONSULTA)));
export const montaCancelP=(chave,prot,c,tpAmb,motivo)=>`<evento xmlns="${NS_P}" versao="1.00"><infEvento Id="ID110111${chave}01">`+T('cOrgao',33)+T('tpAmb',tpAmb)+T('CNPJ',so(c.cnpj))+T('chNFe',chave)+T('dhEvento',hora())+T('tpEvento','110111')+T('nSeqEvento',1)+T('verEvento','1.00')+'<detEvento versao="1.00">'+T('descEvento','Cancelamento')+T('nProt',prot)+T('xJust',lim(motivo,255))+'</detEvento></infEvento></evento>';

/* ---------- NF-e de devolução ---------- */
const parteDe=(v,q,Q)=>Math.round((v||0)*q/Q);
/* itens da venda que voltaram, com o mesmo preço e o mesmo desconto da nota original */
export function itensVenda(dev,o,prods){
  const its=o.itens.filter(i=>i.t==='p'),v=partes(o).p,br=its.map(i=>Math.round(i.q*i.preco)),ds=rateia(br.reduce((a,b)=>a+b,0)-v,br);
  return dev.itens.map(x=>{const k=x.k,i=its[k];if(!i||i.id!==x.id||!(x.q>0)||x.q>i.q)falha('A quantidade devolvida não confere com a venda.');const p=prods[i.id]||{};
    return{cod:i.id,nome:i.nome,ncm:p.ncm,cest:p.cest,orig:p.orig||'0',un:p.un||'UN',q:x.q,vProd:parteDe(br[k],x.q,i.q),vDesc:parteDe(ds[k],x.q,i.q),cfop:i.st?'1411':'1202',csosn:i.st?'500':'102',mono:/^401[13]/.test(num(p.ncm))}});
}
/* itens da compra que voltam: tudo proporcional ao que veio na nota do fornecedor */
export function itensCompra(dev,c){
  const normal=String(dev.emit?.crt)==='3',fora=dev.emit?.uf!=='RJ';
  return dev.itens.map(x=>{const f=x.fx,Q=f?.q;if(!f||!(x.q>0)||x.q>Q)falha('A quantidade devolvida não confere com a compra.');const g=k=>parteDe(f[k],x.q,Q),st=!!(f.vICMSST||x.st);
    return{cod:f.cod||x.id,nome:x.nome,ncm:f.ncm,cest:f.cest,orig:f.orig||'0',un:f.un||'UN',q:x.q,vProd:g('vProd'),vDesc:g('vDesc'),vFrete:g('vFrete'),vSeg:g('vSeg'),vOutro:g('vOutro'),vIPI:g('vIPI'),cfop:(fora?'6':'5')+(st?'411':'202'),csosn:'900',pDevol:x.q/Q*100,
      ...(normal&&f.vICMS?{modBC:f.modBC||'3',vBC:g('vBC'),pICMS:f.pICMS,vICMS:g('vICMS')}:{}),...(f.vICMSST?{modBCST:f.modBCST||'4',pMVAST:f.pMVAST,vBCST:g('vBCST'),pICMSST:f.pICMSST,vST:g('vICMSST'),vBCFCPST:g('vBCFCPST'),pFCPST:f.pFCPST,vFCPST:g('vFCPST')}:{}),vFCP:normal?g('vFCP'):0}});
}
export function montaDev(dev,o,c,cli,prods,{serie,n,cnf,tpAmb,agora=hora()}){
  const venda=dev.tipo==='c',e={xNome:lim(c.razao,60),rua:lim(c.rua,60),num:lim(c.num,60)||'S/N',bairro:lim(c.bairro,60),cep:num(c.cep),ie:so(c.ie),ibge:c.ibge||'3300803',cid:lim(c.cidade,60)||'Cachoeiras de Macacu'};
  if(!e.xNome||!e.rua||!e.bairro||e.cep.length!==8||!e.ie)falha('Complete razão social, endereço e inscrição estadual em Ajustes.');
  const ref=venda?o?.notas?.p?.chave:dev.chave;if(!/^[0-9A-Z]{44}$/.test(ref||''))falha(venda?'A venda precisa ter a nota de produto autorizada antes da devolução.':'Falta a chave da nota do fornecedor.');
  if(venda&&o.notas.p.st!=='autorizado')falha('A nota da venda não está autorizada. Sem ela, basta cancelar o atendimento.');
  const its=venda?itensVenda(dev,o,prods):itensCompra(dev,c),S=k=>its.reduce((a,i)=>a+(i[k]||0),0),novo=agora.slice(0,10)>=REFORMA,sn=simples(c),z='0.00',mot=lim(dev.motivo,200);
  if(mot.length<5)falha('Explique o motivo da devolução.');
  const f=dev.emit||{},doc=venda?so(o.doc||cli?.doc):so(dev.fdoc),cliOk=venda&&doc&&cli?.rua&&cli.bairro&&cli.cidade&&cli.uf&&/^\d{7}$/.test(cli.ibge||'')&&num(cli.cep).length===8;
  if(!venda&&(doc.length<11||!f.rua||!f.uf||!so(f.ie)||!/^\d{7}$/.test(f.ibge||'')))falha('Faltam dados do fornecedor. Abra a compra e envie o XML da nota dele.');
  const base=['33',agora.slice(2,4)+agora.slice(5,7),so(c.cnpj),'55',String(serie).padStart(3,'0'),String(n).padStart(9,'0'),'1',cnf].join(''),chave=base+dv(base);
  const end=(t,x)=>G(t,T('xLgr',lim(x.rua,60)),T('nro',lim(x.num,60)||'S/N'),T('xBairro',lim(x.bairro,60)||'Centro'),T('cMun',x.ibge),T('xMun',lim(x.cidade,60)),T('UF',x.uf),T('CEP',num(x.cep).length===8?num(x.cep):''),T('cPais','1058'),T('xPais','BRASIL')),eu={rua:e.rua,num:e.num,bairro:e.bairro,ibge:e.ibge,cidade:e.cid,uf:'RJ',cep:e.cep};
  const TESTE='NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL',nome=x=>T('xNome',tpAmb===2?TESTE:lim(x,60)),di=d=>T(d.length===11?'CPF':'CNPJ',d);
  /* o cliente entra como remetente quando o cadastro tem endereço; sem isso, a loja emite em nome próprio e identifica o cliente no texto */
  const dest=venda?(cliOk?G('dest',di(doc),nome(cli.nome||o.cliente),end('enderDest',cli),T('indIEDest',9)):G('dest',T('CNPJ',so(c.cnpj)),nome(c.razao),end('enderDest',eu),T('indIEDest',1),T('IE',e.ie))):G('dest',di(doc),nome(f.nome),end('enderDest',f),T('indIEDest',so(f.ie)?1:9),so(f.ie)?T('IE',so(f.ie)):'');
  let tI=0,tC=0;
  const det=its.map((i,k)=>{const ncm=num(i.ncm),cest=num(i.cest);if(ncm.length!==8)falha('Falta o NCM de "'+i.nome+'". Complete no Estoque.');
    const q=String(+i.q.toFixed(4)),un=lim(i.un,6)||'UN',vu=(i.vProd/100/i.q).toFixed(10).replace(/0{1,8}$/,''),m=k=>i[k]?din(i[k]):'',liq=i.vProd-i.vDesc,rtc=novo&&venda,pI=+(sn.ep*sn.ibsP/100).toFixed(4),pC=+(sn.ep*sn.cbsP/100).toFixed(4),vI=Math.round(liq*pI/100),vC=Math.round(liq*pC/100);if(rtc){tI+=vI;tC+=vC}
    const cs=venda?'98':'49',P=v=>(+v||0).toFixed(4);
    return`<det nItem="${k+1}">`+G('prod',T('cProd',lim(i.cod,60)),T('cEAN','SEM GTIN'),T('xProd',lim(i.nome,120)),T('NCM',ncm),cest.length===7?T('CEST',cest):'',T('CFOP',i.cfop),T('uCom',un),T('qCom',q),T('vUnCom',vu),T('vProd',din(i.vProd)),T('cEANTrib','SEM GTIN'),T('uTrib',un),T('qTrib',q),T('vUnTrib',vu),T('vFrete',m('vFrete')),T('vSeg',m('vSeg')),T('vDesc',m('vDesc')),T('vOutro',m('vOutro')),T('indTot',1),rtc?T('cAtivSN','01'):'')
      +G('imposto',G('ICMS',i.csosn==='900'?G('ICMSSN900',T('orig',i.orig),T('CSOSN','900'),i.vICMS?T('modBC',i.modBC)+T('vBC',din(i.vBC))+T('pICMS',P(i.pICMS))+T('vICMS',din(i.vICMS)):'',i.vST?T('modBCST',i.modBCST)+(i.pMVAST?T('pMVAST',P(i.pMVAST)):'')+T('vBCST',din(i.vBCST))+T('pICMSST',P(i.pICMSST))+T('vICMSST',din(i.vST))+(i.vFCPST?T('vBCFCPST',din(i.vBCFCPST))+T('pFCPST',P(i.pFCPST))+T('vFCPST',din(i.vFCPST)):''):''):i.csosn==='500'?G('ICMSSN500',T('orig',i.orig),T('CSOSN','500')):G('ICMSSN102',T('orig',i.orig),T('CSOSN','102'))),
        rtc?G('IBSCBS',T('CST','000'),T('cClassTrib','000001'),G('gTribSN',G('gIBSSN',T('pIBSSN',pI.toFixed(4)),T('vIBSSN',din(vI))),G('gCBSSN',T('pCBSSN',pC.toFixed(4)),T('vCBSSN',din(vC))))):novo?'':G('PIS',G('PISOutr',T('CST',cs),T('vBC',z),T('pPIS',z),T('vPIS',z)))+G('COFINS',G('COFINSOutr',T('CST',cs),T('vBC',z),T('pCOFINS',z),T('vCOFINS',z))))
      +(i.vIPI?G('impostoDevol',T('pDevol',i.pDevol.toFixed(2)),G('IPI',T('vIPIDevol',din(i.vIPI)))):'')+'</det>'}).join('');
  const vNF=S('vProd')-S('vDesc')+S('vST')+S('vFCPST')+S('vFrete')+S('vSeg')+S('vOutro')+S('vIPI'),b=v=>'R$ '+din(v).replace('.',','),dt=d=>String(d||'').split('-').reverse().join('/');
  const quem=venda?[lim(o.cliente||cli?.nome,60)||'consumidor não identificado',doc&&(doc.length===11?'CPF ':'CNPJ ')+doc,cli&&[cli.rua,cli.num,cli.bairro,cli.cidade,cli.uf].filter(Boolean).join(', ')].filter(Boolean).join(', '):'';
  const fisco=venda?`Motivo da devolução: ${mot}. Cliente: ${quem}.`:`Motivo da devolução: ${mot}.`;
  const comp=(venda?`Devolução ${dev.total?'total':'parcial'} da NFC-e nº ${o.notas.p.num}, de ${dt(o.notas.p.dia)}, chave ${ref}. Resolução SEFAZ 720/2014, Anexo XIII, art. 36.`:`Devolução ${dev.total?'total':'parcial'} da NF-e nº ${lim(dev.num,20)}, de ${dt(dev.diaCompra)}, chave ${ref}.${S('vICMS')?` ICMS da nota de origem destacado conforme a Resolução CGSN 140/2018, art. 59: base ${b(S('vBC'))}, valor ${b(S('vICMS'))}.`:''}${S('vST')?` ICMS-ST devolvido: base ${b(S('vBCST'))}, valor ${b(S('vST'))}.`:''}${S('vFCP')?` FCP da nota de origem: ${b(S('vFCP'))}.`:''}${S('vIPI')?` IPI devolvido: ${b(S('vIPI'))}.`:''}`)+' Empresa optante pelo Simples Nacional.';
  const fora=!venda&&f.uf!=='RJ',fr=venda?'9':/^[0139]$/.test(dev.frete||'')?dev.frete:'3',v0=k=>din(S(k));
  const xml=`<NFe xmlns="${NS_P}"><infNFe Id="NFe${chave}" versao="4.00">`
    +G('ide',T('cUF',33),T('cNF',cnf),T('natOp',venda?'Devolução de mercadoria adquirida por não contribuinte':'Devolução de compra para comercialização'),T('mod',55),T('serie',serie),T('nNF',n),T('dhEmi',agora),T('dhSaiEnt',agora),T('tpNF',venda?0:1),T('idDest',fora?2:1),T('cMunFG',e.ibge),T('tpImp',1),T('tpEmis',1),T('cDV',chave[43]),T('tpAmb',tpAmb),T('finNFe',4),T('indFinal',venda?1:0),T('indPres',venda?1:9),venda?'':T('indIntermed',0),T('procEmi',0),T('verProc','papucaia-3'),G('NFref',T('refNFe',ref)))
    +G('emit',T('CNPJ',so(c.cnpj)),T('xNome',e.xNome),T('xFant',lim(c.nome,60)),end('enderEmit',eu),T('IE',e.ie),T('CRT',1))+dest+det
    +G('total',G('ICMSTot',T('vBC',v0('vBC')),T('vICMS',v0('vICMS')),T('vICMSDeson',z),T('vFCP',z),T('vBCST',v0('vBCST')),T('vST',v0('vST')),T('vFCPST',v0('vFCPST')),T('vFCPSTRet',z),T('vProd',v0('vProd')),T('vFrete',v0('vFrete')),T('vSeg',v0('vSeg')),T('vDesc',v0('vDesc')),T('vII',z),T('vIPI',z),T('vIPIDevol',v0('vIPI')),T('vPIS',z),T('vCOFINS',z),T('vOutro',v0('vOutro')),T('vNF',din(vNF))),novo&&venda?G('IBSCBSTot',T('vBCIBSCBS',z),G('gTribSN',T('vIBSSN',din(tI)),T('vCBSSN',din(tC))))+T('vNFTot',din(vNF)):'')
    +G('transp',T('modFrete',fr))+G('pag',G('detPag',T('tPag','90'),T('vPag',z)))+G('infAdic',T('infAdFisco',fisco),T('infCpl',comp))+'</infNFe></NFe>';
  return{chave,xml,total:vNF};
}

/* ---------- conversa com o governo ---------- */
const SEM='sem resposta';
const amb=e=>e.AMBIENTE==='producao'?1:2;
const svrs=(e,m)=>e.SVRS||'https://'+(m==='d'?'nfe':'nfce')+(amb(e)===1?'':'-homologacao')+'.svrs.rs.gov.br';
const sefin=e=>e.SEFIN||(amb(e)===1?'https://sefin.nfse.gov.br/v2':'https://sefin.producaorestrita.nfse.gov.br/SefinNacional');
async function envia(e,url,op={}){try{return await e.envia(url,{method:'GET',...op})}catch(x){console.error('envio',x?.message||x);return{status:0,text:'',erro:x?.message||SEM}}}
async function soap(e,rota,serv,dados,m){
  const r=await envia(e,svrs(e,m)+'/ws/'+rota,{method:'POST',headers:{'content-type':'application/soap+xml; charset=utf-8'},body:`<?xml version="1.0" encoding="UTF-8"?><soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope"><soap:Body><nfeDadosMsg xmlns="${NS_P}/wsdl/${serv}">${dados}</nfeDadosMsg></soap:Body></soap:Envelope>`});
  if(r.status===401||r.status===403)return{...r,barrado:true};
  return r.status===200&&tira(r.text,'cStat')?r:{...r,status:0};
}
const BARRADO='O governo recusou o certificado digital. Confira a validade e se ele é do CNPJ da empresa.';
const recusa=(st,m)=>({st:'erro_autorizacao',msg:(st?'Recusa '+st+': ':'')+m});
const espera=m=>({st:'enviada',msg:m||'O governo ainda não respondeu. O sistema consulta de novo antes de reenviar.'});
const autP=(env,prot)=>({st:'autorizado',prot:tira(prot,'nProt'),quando:tira(prot,'dhRecbto'),xml:`<?xml version="1.0" encoding="UTF-8"?><nfeProc xmlns="${NS_P}" versao="4.00">${env}${prot}</nfeProc>`,msg:''});
const pegaProt=x=>x.match(/<protNFe[\s\S]*?<\/protNFe>/)?.[0]||'';
async function mandaP(e,d){
  const r=await soap(e,'NfeAutorizacao/NFeAutorizacao4.asmx','NFeAutorizacao4',`<enviNFe xmlns="${NS_P}" versao="4.00"><idLote>${d.num}</idLote><indSinc>1</indSinc>${d.env}</enviNFe>`,d.t);
  if(r.barrado)return recusa('',BARRADO);if(!r.status)return espera();
  const p=pegaProt(r.text),st=tira(p||r.text,'cStat'),m=tira(p||r.text,'xMotivo');
  if(p&&(st==='100'||st==='150'))return autP(d.env,p);
  if(['103','105','108','109','204'].includes(st)||(st==='104'&&!p))return espera(st==='204'?'A nota já tinha chegado. Buscando o resultado.':m);
  return recusa(st,m);
}
async function vejaP(e,d){
  const r=await soap(e,'NfeConsulta/NfeConsulta4.asmx','NFeConsultaProtocolo4',`<consSitNFe xmlns="${NS_P}" versao="4.00">${T('tpAmb',amb(e))}<xServ>CONSULTAR</xServ>${T('chNFe',d.chave)}</consSitNFe>`,d.t);
  if(r.barrado)return recusa('',BARRADO);if(!r.status)return espera();
  const st=tira(r.text,'cStat'),p=pegaProt(r.text);
  if((st==='100'||st==='150')&&p)return autP(d.env,p);
  if(st==='101'||st==='151'||st==='155')return{st:'cancelado',msg:''};
  if(st==='217')return null; /* não chegou: pode reenviar o mesmo arquivo */
  return espera(tira(r.text,'xMotivo'));
}
const js=r=>{try{return JSON.parse(r.text)}catch{return null}};
const pega=(j,n)=>{for(const k in j||{})if(k.toLowerCase()===n.toLowerCase())return j[k]};
const errosS=j=>[pega(j,'erros'),pega(j,'erro')].flat().filter(Boolean).map(x=>typeof x==='string'?{c:'',d:x}:{c:pega(x,'codigo')||'',d:[pega(x,'descricao')||pega(x,'mensagem'),pega(x,'complemento')].filter(Boolean).join(' ')});
async function autS(e,j,chave){
  let z=pega(j,'nfseXmlGZipB64');if(!z){const r=await envia(e,sefin(e)+'/nfse/'+chave);z=r.status===200&&pega(js(r),'nfseXmlGZipB64')}
  if(!z)return espera();const x=await ungz(z);
  return{st:'autorizado',chave,num:tira(x,'nNFSe'),quando:tira(x,'dhProc'),xml:x,msg:''};
}
async function mandaS(e,d){
  const r=await envia(e,sefin(e)+'/nfse',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({dpsXmlGZipB64:await gz('<?xml version="1.0" encoding="UTF-8"?>'+d.env)})}),j=js(r),ch=pega(j,'chaveAcesso');
  if((r.status===200||r.status===201)&&ch)return autS(e,j,ch);
  if((r.status===401||r.status===403)&&!errosS(j).length)return recusa('',BARRADO);
  const er=errosS(j);if(!er.length||r.status>=500||!r.status)return espera();
  if(er.some(x=>['E1217','E1206'].includes(x.c)))return espera(er[0].d);
  if(er.some(x=>x.c==='E0014'))return espera('A nota já tinha chegado. Buscando o resultado.');
  return recusa(er[0].c,er.map(x=>x.d).join(' ').slice(0,600));
}
async function vejaS(e,d){
  const r=await envia(e,sefin(e)+'/dps/'+d.dps),ch=pega(js(r),'chaveAcesso');
  if(r.status===200&&ch)return autS(e,null,ch);
  if(r.status===404)return null;
  if(r.status===401||r.status===403)return recusa('',BARRADO);
  return espera();
}

/* ---------- Firestore com o login de quem pede ---------- */
const val=v=>v==null?null:'stringValue'in v?v.stringValue:'integerValue'in v?+v.integerValue:'doubleValue'in v?v.doubleValue:'booleanValue'in v?v.booleanValue:'mapValue'in v?obj(v.mapValue.fields):'arrayValue'in v?(v.arrayValue.values||[]).map(val):null;
const obj=f=>Object.fromEntries(Object.entries(f||{}).map(([k,v])=>[k,val(v)]));
const cod=v=>v==null?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
const campos=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,cod(v)]));
function banco(e,tok){
  const raiz='projects/'+e.PROJETO+'/databases/(default)/documents',url=(e.FIRESTORE||'https://firestore.googleapis.com')+'/v1/'+raiz,h={authorization:'Bearer '+tok,'content-type':'application/json'};
  const le=async p=>{const r=await fetch(url+'/'+p,{headers:h});if(r.status===404)return null;if(!r.ok)falha(r.status===401?'Entre no sistema de novo.':r.status===429?'O limite gratuito de hoje acabou. Volta a funcionar amanhã cedo.':'Você não tem acesso a este registro.',r.status===401?401:403);const j=await r.json();return{d:obj(j.fields),u:j.updateTime}};
  /* grava tudo junto, só se ninguém mudou os registros desde a leitura; devolve false para tentar de novo */
  const grava=async l=>{const r=await fetch(url+':commit',{method:'POST',headers:h,body:JSON.stringify({writes:l.map(([p,o,u])=>({update:{name:raiz+'/'+p,fields:campos(o)},currentDocument:u?{updateTime:u}:{exists:false}}))})});if(r.ok)return true;const j=await r.json().catch(()=>({})),s=j.error?.status;if(['ABORTED','ALREADY_EXISTS','FAILED_PRECONDITION','NOT_FOUND'].includes(s))return false;/* número já usado por outro aparelho também chega como recusa das regras */if(s==='PERMISSION_DENIED')return null;falha('O banco de dados não respondeu. Tente de novo.',502)};
  return{le,grava};
}

/* ---------- pedidos do aplicativo ---------- */
const LINK_S='https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=';
const resp=(ref,d)=>({st:d.st==='enviada'?'processando_autorizacao':d.st,ref,num:String((d.t==='s'?d.nfse:d.num)||''),chave:d.st==='autorizado'||d.st==='cancelado'?d.chave||'':'',pdf:d.st==='autorizado'?(d.t==='s'?d.teste?'':LINK_S+d.chave:d.qr||''):'',xml:'',msg:d.msg||'',teste:!!d.teste});
export async function trata(req,e){
  const tok=(req.headers.get('authorization')||'').replace(/^Bearer /,'');if(!tok)falha('Entre no sistema de novo.',401);
  let uid;try{uid=JSON.parse(atob(tok.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).user_id}catch{falha('Entre no sistema de novo.',401)}
  if(!/^[\w-]+$/.test(uid||''))falha('Entre no sistema de novo.',401);
  const B=banco(e,tok),ler=async p=>(await B.le(p))?.d||null,eu=await ler('usuarios/'+uid);
  if(!eu?.ativo||!['dono','funcionario'].includes(eu.papel))falha('Você não tem permissão para emitir notas.',403);
  const{os:id,t,acao,motivo}=await req.json(),c=await ler('config/publico')||{},tp=amb(e);
  if(acao==='testar')return testa(e,c,eu);
  if(!/^[A-Za-z0-9]{1,60}$/.test(id||'')||!['s','p','d'].includes(t))falha('Pedido inválido.');
  if(t==='d'&&eu.papel!=='dono')falha('Só o dono pode emitir nota de devolução.',403);
  const dev=t==='d'?await ler('devs/'+id):null;if(t==='d'&&!dev)falha('Devolução não encontrada.',404);
  const o=dev?dev.tipo==='c'?await ler('os/'+dev.os):{itens:[]}:await ler('os/'+id);if(!o)falha('Atendimento não encontrado. Se foi feito sem internet, espere enviar.',404);
  const v=(dev?dev.nota:o.notas?.[t])?.v||0,ref=id+t+(v||'')+(tp===2?'h':''),P='fiscal/'+ref;
  const [manda,veja]=t==='s'?[mandaS,vejaS]:[mandaP,vejaP];
  /* guarda o resultado; se a gravação falhar, a nota continua como enviada e a próxima consulta recupera tudo */
  const fecha=async(f,r)=>{const d={...f.d,...r};if(d.nfse===undefined&&r.num){d.nfse=r.num}if(t==='s')d.num=f.d.num;const ok=await B.grava([[P,d,f.u]]).catch(()=>false);return resp(ref,ok||r.st!=='autorizado'?d:{...f.d,...espera()})};
  const segue=async f=>fecha(f,await veja(e,f.d)||await manda(e,f.d));
  let f=await B.le(P);
  if(acao==='consultar'){if(!f)falha('Essa nota ainda não foi enviada.',404);return f.d.st==='enviada'?segue(f):resp(ref,f.d)}
  if(so(c.cnpj).length!==14)falha('Preencha o CNPJ da empresa em Ajustes.');
  if(acao==='cancelar'){
    if(eu.papel!=='dono')falha('Só o dono pode cancelar notas.',403);
    const m=lim(motivo,200);if(m.length<15)falha('Explique o motivo com 15 a 200 letras.');
    if(f?.d.st==='cancelado')return resp(ref,f.d);if(f?.d.st!=='autorizado')falha('Esta nota não está autorizada.');
    let ok,msg,ev;
    if(t!=='s'){
      ev=(await assina(montaCancelP(f.d.chave,f.d.prot,c,tp,m),'infEvento',NS_P,1,e)).xml;
      const r=await soap(e,'recepcaoevento/recepcaoevento4.asmx','NFeRecepcaoEvento4',`<envEvento xmlns="${NS_P}" versao="1.00"><idLote>${f.d.num}</idLote>${ev}</envEvento>`,t),x=r.text?.match(/<retEvento[\s\S]*<\/retEvento>/)?.[0]||r.text,st=tira(x,'cStat');
      ok=['135','136','155','573'].includes(st);msg=r.barrado?BARRADO:!r.status?'O governo não respondeu. Tente de novo em alguns minutos.':st+': '+tira(x,'xMotivo');
    }else{
      ev=(await assina(montaCancelS(f.d.chave,c,tp,m),'infPedReg',NS_S,256,e)).xml;
      const r=await envia(e,sefin(e)+'/nfse/'+f.d.chave+'/eventos',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({pedidoRegistroEventoXmlGZipB64:await gz('<?xml version="1.0" encoding="UTF-8"?>'+ev)})}),er=errosS(js(r));
      ok=r.status===200||r.status===201||er.some(x=>/j[áa].{0,40}cancelad/i.test(x.d));msg=er.map(x=>x.c+' '+x.d).join(' ')||'O governo não respondeu. Tente de novo em alguns minutos.';
    }
    if(!ok)falha('O cancelamento não foi aceito. '+msg);
    return fecha(f,{st:'cancelado',canc:ev,msg:''});
  }
  if(acao!=='emitir')falha('Pedido inválido.');
  if(f&&['autorizado','cancelado'].includes(f.d.st))return resp(ref,f.d);
  if(f?.d.st==='enviada')return segue(f);
  if(!dev){if(o.status!=='concluida')falha('Conclua o atendimento antes de emitir a nota.');if(!partes(o)[t])falha('Não há valor para esta nota.')}
  const cli=o.cid?await ler('clientes/'+o.cid):null,cad={},col=t==='s'?'servicos':'produtos';
  for(const i of o.itens.filter(i=>i.t===(dev?'p':t)))if(/^[\w-]+$/.test(i.id)&&!cad[i.id])cad[i.id]=await ler(col+'/'+i.id)||{};
  const serie=+(t==='s'?c.serieS:dev?c.serieD:c.serieP)||50;
  const cnf0=[...new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(ref)))].slice(0,6).reduce((a,b)=>a*256+b,0)%99999989+1;
  let negou=false;for(let k=0;k<12;k++){
    /* número novo só para nota nova; nota recusada usa de novo o número que já era dela */
    const N='numeros/'+t+tp+'-'+serie,mesma=f&&f.d.serie===serie,q=mesma?null:await B.le(N),n=mesma?f.d.num:(q?.d.n||0)+1,cnf=String(cnf0===n?cnf0+1:cnf0).padStart(8,'0');
    const op={serie,n,cnf,tpAmb:tp},m=dev?montaDev(dev,o,c,cli,cad,op):(t==='s'?montaServico:montaProduto)(o,c,cli,cad,op);
    let env=(await assina(m.xml,t==='s'?'infDPS':'infNFe',t==='s'?NS_S:NS_P,t==='s'?256:1,e)).xml;if(t==='p')env=comQr(env,m.qr);
    const d={os:id,t,por:uid,dia:hora().slice(0,10),num:n,serie,chave:m.chave||'',dps:m.id||'',qr:m.qr||'',st:'enviada',env,xml:'',prot:'',msg:'',teste:tp===2,valor:dev?m.total:partes(o)[t]};
    /* o arquivo assinado fica guardado antes do envio: se a resposta se perder, nada é emitido em dobro */
    const foi=await B.grava([[P,d,f?.u],...(mesma?[]:[[N,{n},q?.u]])]);if(foi)return segue1(await B.le(P));negou=foi===null;
    await new Promise(r=>setTimeout(r,60+Math.random()*200*(k+1)));f=await B.le(P);
    if(f&&['autorizado','cancelado'].includes(f.d.st))return resp(ref,f.d);if(f?.d.st==='enviada')return resp(ref,f.d);
  }
  falha(negou?'O banco não liberou a emissão. Confira se as regras novas foram publicadas.':'Muitas notas ao mesmo tempo. Tente de novo.',409);
  async function segue1(f){return fecha(f,await manda(e,f.d))}
}
/* confere certificado e conexão com os dois serviços, sem emitir nada */
async function testa(e,c,eu){
  if(eu.papel!=='dono')falha('Só o dono pode testar.',403);
  if(!e.CERTIFICADO||!e.CHAVE)falha('O certificado digital ainda não foi instalado no servidor de notas.',502);
  const vence=venceEm(e.CERTIFICADO);await assina(`<a xmlns="x"><b Id="t">1</b></a>`,'b','x',256,e);
  const est=m=>soap(e,'NfeStatusServico/NfeStatusServico4.asmx','NFeStatusServico4',`<consStatServ xmlns="${NS_P}" versao="4.00">${T('tpAmb',amb(e))}<cUF>33</cUF><xServ>STATUS</xServ></consStatServ>`,m);
  const[p,d,s]=await Promise.all([est('p'),est('d'),envia(e,sefin(e)+'/dps/'+idDps({ibge:c.ibge,cnpj:c.cnpj||'00000000000000'},99,1))]);
  const nao=r=>'sem conexão'+(r.erro?' ('+String(r.erro).slice(0,120)+')':r.status?' ('+r.status+')':'');
  const sv=p=>p.barrado?{ok:false,msg:'certificado recusado'}:p.status?{ok:tira(p.text,'cStat')==='107',msg:tira(p.text,'xMotivo')}:{ok:false,msg:nao(p)};
  return{vence,teste:amb(e)===2,p:sv(p),d:sv(d),s:s.status===404||s.status===200?{ok:true,msg:'conectado'}:s.status===401||s.status===403?{ok:false,msg:'certificado recusado'}:{ok:false,msg:nao(s)}};
}
export async function atende(req,e){
  const cors={'access-control-allow-origin':e.ORIGEM||'null','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST','access-control-allow-private-network':'true',vary:'origin'};
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  const re=(x,st=200)=>new Response(JSON.stringify(x),{status:st,headers:{...cors,'content-type':'application/json'}});
  if(req.method!=='POST'||new URL(req.url).pathname!=='/nota')return re({msg:'Servidor de notas no ar.'},req.method==='GET'?200:404);
  try{return re(await trata(req,e))}catch(x){if(!x?.msg)console.error(x);return re({msg:x?.msg||'Erro no servidor de notas.'},x?.st||500)}
}
