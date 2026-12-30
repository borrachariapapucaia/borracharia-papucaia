/* Documentos impressos, com a logo da borracharia: cupom da nota de produto (DANFE NFC-e), recibo e orçamento.
   A logo no canto esquerdo do cupom é permitida pelo Manual do DANFE NFC-e, item 3.1.1.
   O impresso da nota de serviço (DANFSe) tem desenho fixo do governo e sai da Consulta Pública. */
import qrcode from'./qrcode.mjs';
const B=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}),dc=s=>{s=String(s||'');return s.length===14?s.replace(/(..)(...)(...)(....)(..)/,'$1.$2.$3/$4-$5'):s.replace(/(...)(...)(...)(..)/,'$1.$2.$3-$4')};
const TP={'01':'Dinheiro','03':'Cartão de crédito','04':'Cartão de débito','05':'A prazo','20':'Pix',99:'Outros'};
let lg;async function logo(){return lg??=await new Promise(f=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0);f({d:c.toDataURL('image/png'),p:i.height/i.width})};i.onerror=()=>f(null);i.src='logo.png'})}
async function pdf(){if(!window.jspdf)await new Promise((f,e)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';s.onload=f;s.onerror=e;document.head.append(s)});return window.jspdf.jsPDF}
const lp=t=>String(t??'').replace(/\u00a0/g,' ').replace(/−/g,'-');
/* escreve duas vezes: a primeira só mede a altura do papel de 80 mm */
async function rolo(faz){const P=await pdf();let y=await faz(new P({unit:'mm',format:[80,900]}));const p=new P({unit:'mm',format:[80,Math.max(81,y+6)]});await faz(p);return p}
export async function cabeca(p,x,y,w){const l=await logo();if(l)p.addImage(l.d,'PNG',x,y,w,w*l.p,'logo','FAST');return l?w*l.p:0}

export async function cupom(xml,aviso){
  const X=new DOMParser().parseFromString(xml,'text/xml'),g=(n,t)=>n?.getElementsByTagNameNS('*',t)[0]?.textContent||'',a=t=>X.getElementsByTagNameNS('*',t)[0];
  const ide=a('ide'),em=a('emit'),de=a('dest'),tot=a('ICMSTot'),pr=a('infProt'),nf=a('infNFe'),chave=nf.getAttribute('Id').slice(3),teste=g(ide,'tpAmb')==='2',n=(x,t)=>+g(x,t)||0,ibs=a('IBSCBSTot');
  return rolo(async p=>{
    let y=4;const L=4,R=76,C=40,f=(s,b)=>p.setFont('helvetica',b?'bold':'normal').setFontSize(s);
    const t=(s,x=L,o)=>p.text(lp(s),x,y,o),r={align:'right'},c={align:'center'},cen=(s,h=3.4)=>{for(const l of p.splitTextToSize(lp(s),R-L)){t(l,C,c);y+=h}},lin=(s,v,h=3.8)=>{t(s);t(v,R,r);y+=h},risco=()=>{p.setLineWidth(.15).line(L,y-1.6,R,y-1.6);y+=2.2};
    const h=await cabeca(p,L,y,20);y+=2.4;f(8.5,1);for(const l of p.splitTextToSize(lp(g(em,'xNome')),50)){t(l,26);y+=3.6}
    f(7);for(const s of['CNPJ '+dc(g(em,'CNPJ'))+'   IE '+g(em,'IE'),`${g(em,'xLgr')}, ${g(em,'nro')}, ${g(em,'xBairro')}, ${g(em,'xMun')}, ${g(em,'UF')}, CEP ${g(em,'CEP').replace(/(.{5})/,'$1-')}`])for(const l of p.splitTextToSize(lp(s),50)){t(l,26);y+=3.1}
    y=Math.max(y,4+h+4);f(7.5,1);cen('Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica');risco();
    f(6.5,1);t('Código  Descrição');y+=3;t('Qtde  UN   Vl. unitário',L+4);t('Vl. total',R,r);y+=3.6;f(7);
    const ds=[...X.getElementsByTagNameNS('*','det')];
    for(const d of ds){for(const l of p.splitTextToSize(lp(g(d,'cProd')+'  '+g(d,'xProd')),R-L)){t(l);y+=3}t(`${B(n(d,'qCom')).replace(/,00$/,'')}  ${g(d,'uCom')}  x  ${B(n(d,'vUnCom'))}`,L+4);t(B(n(d,'vProd')),R,r);y+=3.8}
    risco();f(7.5);lin('Qtde. total de itens',String(ds.length));lin('Valor total R$',B(n(tot,'vProd')));if(n(tot,'vDesc'))lin('Desconto R$',B(n(tot,'vDesc')));f(9,1);lin('Valor a pagar R$',B(n(tot,'vNF')),4.4);
    f(7.5);lin('FORMA DE PAGAMENTO','VALOR PAGO R$');for(const d of X.getElementsByTagNameNS('*','detPag'))lin(TP[g(d,'tPag')]||'Outros',B(n(d,'vPag')));
    if(ibs){f(7,1);cen('TRIBUTOS MERAMENTE INFORMATIVOS');f(7);lin('CBS R$',B(n(ibs,'vCBSSN')),3.4);lin('IBS R$',B(n(ibs,'vIBSSN')),3.4)}
    risco();f(7.5,1);cen('Consulte pela Chave de Acesso em');f(7.5);cen(g(X,'urlChave')||'www.fazenda.rj.gov.br/nfce/consulta');f(6.9);cen(chave.replace(/(.{4})/g,'$1 ').trim());f(7.5);y+=1;
    const q=qrcode(0,'M');q.addData(g(X,'qrCode'));q.make();const k=q.getModuleCount(),m=34/k,x0=C-17;p.setFillColor(0,0,0);for(let i=0;i<k;i++)for(let j=0;j<k;j++)if(q.isDark(i,j))p.rect(x0+j*m,y+i*m,m+.02,m+.02,'F');y+=39;
    const dd=g(de,'CPF')||g(de,'CNPJ');f(7.5,1);cen(dd?'CONSUMIDOR '+(dd.length===11?'CPF ':'CNPJ ')+dc(dd):'CONSUMIDOR NÃO IDENTIFICADO');f(7.5);if(dd&&g(de,'xNome')&&!teste)cen(g(de,'xNome'));
    const hr=s=>s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4)+' '+s.slice(11,19);
    cen(`NFC-e nº ${g(ide,'nNF').padStart(9,'0')}  Série ${g(ide,'serie').padStart(3,'0')}`);cen('Emissão '+hr(g(ide,'dhEmi')));if(pr){cen('Protocolo de autorização '+g(pr,'nProt'));cen('Data de autorização '+hr(g(pr,'dhRecbto')))}
    if(teste){f(8,1);cen('EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO, SEM VALOR FISCAL',3.8)}if(aviso){f(9,1);cen(aviso,4)}
    risco();f(6.5);cen(g(X,'infCpl'),3);return y;
  });
}
/* DANFE da NF-e em A4 (MOC 7.00, Anexo II). A logo no quadro do emitente é opcional pela mesma norma, item 3.1.3. */
const C128='212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
export function barras(ch){const v=[105,...ch.match(/\d\d/g).map(Number)];v.push(v.reduce((s,x,i)=>s+x*(i||1),0)%103,106);return v.map(i=>C128[i]).join('')}
export async function danfe(xml){
  const P=await pdf(),l=await logo(),X=new DOMParser().parseFromString(xml,'text/xml'),g=(n,t)=>n?.getElementsByTagNameNS('*',t)[0]?.textContent||'',a=t=>X.getElementsByTagNameNS('*',t)[0];
  const ide=a('ide'),em=a('emit'),de=a('dest'),tot=a('ICMSTot'),pr=a('infProt'),chave=a('infNFe').getAttribute('Id').slice(3),teste=g(ide,'tpAmb')==='2',cv=t=>B(+g(tot,t)||0),dia=s=>s?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'';
  const p=new P({unit:'mm',format:'a4'}),X0=2.1,W=205.7,num='Nº '+g(ide,'nNF').padStart(9,'0').replace(/(...)(...)(...)/,'$1.$2.$3'),ser='SÉRIE '+g(ide,'serie').padStart(3,'0');
  const f=(s,b)=>p.setFont('times',b?'bold':'normal').setFontSize(s),t=(s,x,y,o)=>p.text(lp(s),x,y,o),q=(s,w)=>p.splitTextToSize(lp(s),w);p.setLineWidth(.15);
  const cp=(r,v,x,y,w,al='l',b)=>{f(10,b);const ls=v?q(v,w-1.4):[''],h=Math.max(8.5,3.4+ls.length*3.9);return{h,d:h=>{p.rect(x,y,w,h);f(6);t(r.toUpperCase(),x+.6,y+2.3);f(10,b);ls.forEach((s,i)=>t(s,al==='r'?x+w-.7:al==='c'?x+w/2:x+.7,y+6.4+i*3.9,al==='l'?{}:{align:al==='r'?'right':'center'}))}}};
  const linha=(y,cs)=>{let x=X0;const a=cs.map(([r,v,w,al,b])=>{const c=cp(r,v,x,y,w,al,b);x+=w;return c}),h=Math.max(...a.map(c=>c.h));a.forEach(c=>c.d(h));return y+h},tit=(s,y)=>{f(6.5,1);t(s,X0,y+3);return y+4.2};
  /* itens: mede tudo antes, para saber quantas folhas */
  const CO=[['CÓDIGO',17],['DESCRIÇÃO DO PRODUTO / SERVIÇO',55],['NCM/SH',13,'c'],['CSOSN',9,'c'],['CFOP',9,'c'],['UN',7,'c'],['QUANT.',12,'r'],['V. UNIT.',14,'r'],['V. TOTAL',14,'r'],['V. DESC.',11,'r'],['BC ICMS',14,'r'],['V. ICMS',11.7,'r'],['V. IPI',10,'r'],['% ICMS',9,'r']];
  f(6.5);const it=[...X.getElementsByTagNameNS('*','det')].map(d=>{const ic=d.getElementsByTagNameNS('*','ICMS')[0],n=(x,k)=>+g(x,k)||0,v=[g(d,'cProd'),g(d,'xProd'),g(d,'NCM'),g(ic,'orig')+g(ic,'CSOSN'),g(d,'CFOP'),g(d,'uCom'),n(d,'qCom').toLocaleString('pt-BR',{maximumFractionDigits:4}),B(n(d,'vUnCom')),B(n(d,'vProd')),B(n(d,'vDesc')),B(n(ic,'vBC')),B(n(ic,'vICMS')),B(n(d,'vIPIDevol')),B(n(ic,'pICMS'))].map((s,i)=>q(s,CO[i][1]-1));return{v,h:Math.max(...v.map(x=>x.length))*2.75+1.6}});
  const cpl=q(g(X,'infCpl')+(teste?' EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO, SEM VALOR FISCAL.':''),134),fis=q(g(X,'infAdFisco'),68);
  const HA=Math.max(30.7,3.4+Math.max(cpl.length,fis.length)*2.75+1.5);
  const cab=(y,k,n)=>{
    const h=39.2;p.rect(X0,y,100,h);if(l)p.addImage(l.d,'PNG',X0+1.5,y+4,27,27*l.p,'logo','FAST');const ex=X0+65,ew=68;f(12,1);let yy=y+7;for(const s of q(g(em,'xNome'),ew)){t(s,ex,yy,{align:'center'});yy+=4.8}f(8,1);yy+=1;for(const s of q(`${g(em,'xLgr')}, ${g(em,'nro')}, ${g(em,'xBairro')}\n${g(em,'xMun')}, ${g(em,'UF')}, CEP ${g(em,'CEP').replace(/(.{5})/,'$1-')}`,ew)){t(s,ex,yy,{align:'center'});yy+=3.5}
    const x=X0+100,w=25.4;p.rect(x,y,w,h);f(14,1);t('DANFE',x+w/2,y+5.4,{align:'center'});f(8);['DOCUMENTO','AUXILIAR DA','NOTA FISCAL','ELETRÔNICA'].forEach((s,i)=>t(s,x+w/2,y+9+i*2.9,{align:'center'}));t('0-ENTRADA',x+.8,y+22);t('1-SAÍDA',x+.8,y+25.2);p.rect(x+19,y+19.6,5,5.6);f(12,1);t(g(ide,'tpNF'),x+21.5,y+23.9,{align:'center'});f(10,1);[num,ser,`FOLHA ${k}/${n}`].forEach((s,i)=>t(s,x+w/2,y+30+i*3.8,{align:'center'}));
    const bx=x+w,bw=X0+W-bx;p.rect(bx,y,bw,14.8);const bs=barras(chave),tm=[...bs].reduce((s,c)=>s+ +c,0),m=Math.min(.33,(bw-6)/tm);let cx=bx+(bw-tm*m)/2;p.setFillColor(0,0,0);[...bs].forEach((c,i)=>{if(i%2===0)p.rect(cx,y+2,c*m,10.8,'F');cx+=c*m});
    p.rect(bx,y+14.8,bw,8.5);f(6);t('CHAVE DE ACESSO',bx+.6,y+17);f(9,1);let fs=9;while(p.getTextWidth(chave.replace(/(.{4})/g,'$1 ').trim())>bw-1.5)f(fs-=.2,1);t(chave.replace(/(.{4})/g,'$1 ').trim(),bx+bw/2,y+21.4,{align:'center'});p.rect(bx,y+23.3,bw,h-23.3);f(9);q('Consulta de autenticidade no portal nacional da NF-e www.nfe.fazenda.gov.br/portal ou no site da Sefaz Autorizadora',bw-4).forEach((s,i)=>t(s,bx+bw/2,y+28+i*3.8,{align:'center'}));
    y+=h;y=linha(y,[['Natureza da operação',g(ide,'natOp'),125.4],['Protocolo de autorização de uso',pr?g(pr,'nProt')+' '+dia(g(pr,'dhRecbto'))+' '+g(pr,'dhRecbto').slice(11,19):'',W-125.4,'c',1]]);
    return linha(y,[['Inscrição estadual',g(em,'IE'),68.6],['Inscrição estadual do subst. trib.','',68.6],['CNPJ / CPF',dc(g(em,'CNPJ')),W-137.2]])};
  const primeira=(y,n)=>{
    f(6);p.rect(X0,y,161,8.5);t(q(`RECEBEMOS DE ${g(em,'xNome').toUpperCase()} OS PRODUTOS DA NOTA FISCAL INDICADA AO LADO. EMISSÃO ${dia(g(ide,'dhEmi'))}. VALOR R$ ${cv('vNF')}`,159),X0+.7,y+3);linha(y+8.5,[['Data de recebimento','',41],['Identificação e assinatura do recebedor','',120]]);p.rect(X0+161,y,W-161,17);f(10,1);['NF-e',num,ser].forEach((s,i)=>t(s,X0+161+(W-161)/2,y+5+i*4.4,{align:'center'}));p.setLineDashPattern([1,1],0).line(X0,y+19,X0+W,y+19).setLineDashPattern([],0);
    y=cab(y+21.2,1,n);const dd=g(de,'CPF')||g(de,'CNPJ'),D=dia(g(ide,'dhEmi')),S=g(ide,'dhSaiEnt');
    y=tit('DESTINATÁRIO / REMETENTE',y);y=linha(y,[['Nome / razão social',g(de,'xNome'),123.2],['CNPJ / CPF',dc(dd),53.3,'c',1],['Data da emissão',D,W-176.5,'c']]);y=linha(y,[['Endereço',g(de,'xLgr')+', '+g(de,'nro'),101.6],['Bairro / distrito',g(de,'xBairro'),48.3],['CEP',g(de,'CEP').replace(/(.{5})/,'$1-'),26.6,'c'],['Data da saída/entrada',dia(S),W-176.5,'c',1]]);y=linha(y,[['Município',g(de,'xMun'),71.1],['Fone / fax',g(de,'fone'),40.6],['UF',g(de,'UF'),11.5,'c'],['Inscrição estadual',g(de,'IE'),53.3,'c'],['Hora da saída/entrada',S.slice(11,19),W-176.5,'c',1]]);
    y=tit('CÁLCULO DO IMPOSTO',y);y=linha(y,[['Base de cálculo do ICMS',cv('vBC'),40.6,'r'],['Valor do ICMS',cv('vICMS'),40.6,'r'],['Base de cálculo do ICMS ST',cv('vBCST'),40.6,'r'],['Valor do ICMS ST',B((+g(tot,'vST')||0)+(+g(tot,'vFCPST')||0)),40.6,'r'],['Valor total dos produtos',cv('vProd'),W-162.4,'r']]);y=linha(y,[['Valor do frete',cv('vFrete'),33,'r'],['Valor do seguro',cv('vSeg'),33,'r'],['Desconto',cv('vDesc'),33,'r'],['Outras despesas',cv('vOutro'),33,'r'],['Valor do IPI devolvido',cv('vIPIDevol'),33,'r'],['Valor total da nota',cv('vNF'),W-165,'r',1]]);
    const fr={0:'0-Remetente',1:'1-Destinatário',3:'3-Próprio rem.',9:'9-Sem frete'}[g(X,'modFrete')]||'';y=tit('TRANSPORTADOR / VOLUMES TRANSPORTADOS',y);y=linha(y,[['Nome / razão social','',84.2],['Frete por conta',fr,33.9,'c'],['Código ANTT','',17.8],['Placa do veículo','',22.9],['UF','',7.6],['CNPJ / CPF','',W-166.4]]);y=linha(y,[['Endereço','',90.2],['Município','',68.6],['UF','',7.6],['Inscrição estadual','',W-166.4]]);return linha(y,[['Quantidade','',29.2],['Espécie','',30.5],['Marca','',30.5],['Numeração','',48.3],['Peso bruto','',34.3],['Peso líquido','',W-172.8]])};
  const cabT=y=>{y=tit('DADOS DOS PRODUTOS / SERVIÇOS',y);let x=X0;for(const[n,w]of CO){p.rect(x,y,w,5);f(5);t(n,x+w/2,y+3.2,{align:'center'});x+=w}return y+5};
  const planeja=()=>{let i=0,n=1,y=183;while(i<it.length){const lim=n===1?294-HA-5:290;while(i<it.length&&y+it[i].h<=lim)y+=it[i++].h;if(i<it.length){n++;y=75}}return n},n=planeja();let i=0;
  for(let k=1;k<=n;k++){if(k>1)p.addPage();let y=k===1?primeira(4.2,n):cab(4.2,k,n);y=cabT(y);const y0=y,lim=k===1?294-HA-5:290;while(i<it.length&&y+it[i].h<=lim){let x=X0;f(6.5);it[i].v.forEach((ls,j)=>{const[,w,al]=CO[j];ls.forEach((s,z)=>t(s,al==='r'?x+w-.5:al==='c'?x+w/2:x+.5,y+2.7+z*2.75,al?{align:al==='r'?'right':'center'}:{}));x+=w});y+=it[i++].h}let x=X0;for(const[,w]of CO){p.rect(x,y0,w,lim-y0);x+=w}
    if(k===1){const ya=tit('DADOS ADICIONAIS',294-HA-4.2);p.rect(X0,ya,135.7,HA);p.rect(X0+135.7,ya,70,HA);f(6);t('INFORMAÇÕES COMPLEMENTARES',X0+.6,ya+2.2);t('RESERVADO AO FISCO',X0+136.3,ya+2.2);f(6.5);cpl.forEach((s,z)=>t(s,X0+.6,ya+5.2+z*2.75));fis.forEach((s,z)=>t(s,X0+136.3,ya+5.2+z*2.75))}
    if(teste){p.setTextColor(200);f(30,1);t('SEM VALOR FISCAL',105,218,{align:'center'});p.setTextColor(0)}}
  return p;
}
/* recibo e orçamento: não são nota fiscal, e o papel diz isso */
export async function papel(d){
  const P=await pdf(),p=new P({unit:'mm',format:'a5'}),L=12,R=136,f=(s,b)=>p.setFont('helvetica',b?'bold':'normal').setFontSize(s),r={align:'right'};let y=10;
  const t=(s,x=L,o)=>p.text(lp(s),x,y,o),passa=h=>{if(y+h>198){p.addPage();y=16}};
  const h=await cabeca(p,L,y,38);f(9);const e=[d.nome,d.cnpj&&'CNPJ '+d.cnpj,d.end,d.tel].filter(Boolean);y+=5;e.forEach((s,i)=>{f(i?9:11,!i);for(const l of p.splitTextToSize(lp(s),80)){t(l,56);y+=i?4.4:5.4}});
  y=Math.max(y,10+h)+6;p.setFillColor(201,31,40).rect(L,y,R-L,1.2,'F');y+=9;f(15,1);t(d.titulo);f(10);t(d.data,R,r);y+=7;for(const s of d.quem){t(s);y+=5}y+=3;
  f(9,1);t('Item');t('Qtde.',96,r);t('Valor',R,r);y+=2;p.setLineWidth(.2).line(L,y,R,y);y+=5;f(10);
  for(const[a,q,v]of d.itens){const ls=p.splitTextToSize(lp(a),72);passa(ls.length*4.6+2);t(q,96,r);t(v,R,r);for(const l of ls){t(l);y+=4.6}y+=1.4}
  p.line(L,y-2,R,y-2);y+=4;for(const[a,v,b]of d.somas){passa(7);f(b?13:10,b);t(a);t(v,R,r);y+=b?7:5.4}
  y+=3;f(9);for(const s of d.notas){for(const l of p.splitTextToSize(lp(s),R-L)){passa(5);t(l);y+=4.5}}
  f(8);p.setTextColor(90);p.text(lp(d.rodape),L,203);return p;
}
/* zip sem compressão, para juntar os XMLs do mês num arquivo só */
const TB=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
export function zip(arqs){
  const te=new TextEncoder(),ps=[],cd=[];let o=0;
  for(const[nome,txt]of arqs){const n=te.encode(nome),b=te.encode(txt);let c=~0;for(const x of b)c=TB[(c^x)&255]^(c>>>8);c=~c>>>0;
    const h=(s,ex)=>{const v=new DataView(new ArrayBuffer(ex?46:30));let i=0;const u4=x=>{v.setUint32(i,x,true);i+=4},u2=x=>{v.setUint16(i,x,true);i+=2};u4(s);if(ex)u2(20);u2(20);u2(0x800);u2(0);u2(0);u2(0x5a21);u4(c);u4(b.length);u4(b.length);u2(n.length);u2(0);if(ex){u2(0);u2(0);u2(0);u4(0);u4(o)}return new Uint8Array(v.buffer)};
    cd.push(h(0x02014b50,1),n);const l=h(0x04034b50);ps.push(l,n,b);o+=l.length+n.length+b.length}
  const t=cd.reduce((s,x)=>s+x.length,0),v=new DataView(new ArrayBuffer(22));v.setUint32(0,0x06054b50,true);v.setUint16(8,arqs.length,true);v.setUint16(10,arqs.length,true);v.setUint32(12,t,true);v.setUint32(16,o,true);
  return new Blob([...ps,...cd,v.buffer],{type:'application/zip'});
}
