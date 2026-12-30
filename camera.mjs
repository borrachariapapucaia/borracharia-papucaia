/* Câmera: lê código de barras e reduz fotos. Só é carregado quando alguém toca no botão. */
const DIG=/^\d+$/;
/* confere o dígito final de EAN, UPC e GTIN: evita guardar leitura errada */
const gtin=c=>{if(!DIG.test(c)||![8,12,13,14].includes(c.length))return false;const d=[...c].map(Number),u=d.pop();return(10-d.reverse().reduce((s,x,i)=>s+x*(i%2?1:3),0)%10)%10===u};
let leitor;
async function abreLeitor(){
  if('BarcodeDetector'in window)try{
    const f=await BarcodeDetector.getSupportedFormats(),q=['ean_13','ean_8','upc_a','upc_e','code_128'].filter(x=>f.includes(x));
    if(q.includes('ean_13')){const b=new BarcodeDetector({formats:q});return async v=>(await b.detect(v)).map(r=>({c:r.rawValue,livre:r.format==='code_128',e:r.format==='upc_e'}))}
  }catch{}
  const z=await import('./leitor/zxing.mjs');
  await z.prepareZXingModule({overrides:{locateFile:()=>new URL('./leitor/zxing_reader.wasm',import.meta.url).href},fireImmediately:true});
  const t=document.createElement('canvas'),g=t.getContext('2d',{willReadFrequently:true});
  return async v=>{
    const k=Math.min(1,1280/v.videoWidth);t.width=v.videoWidth*k;t.height=v.videoHeight*k;if(!t.width)return[];g.drawImage(v,0,0,t.width,t.height);
    const l=await z.readBarcodes(g.getImageData(0,0,t.width,t.height),{formats:['EAN13','EAN8','UPCA','UPCE','Code128'],tryHarder:true,maxNumberOfSymbols:2});
    return l.filter(r=>r.isValid).map(r=>({c:r.text,livre:r.format==='Code128',e:r.format==='UPCE'}))};
}
/* abre a câmera por cima da tela e devolve o código, ou null se a pessoa desistir */
export function lerCodigo(){return new Promise(fim=>{
  const j=document.createElement('dialog');j.setAttribute('aria-labelledby','cam-t');
  j.innerHTML=`<form method="dialog"><h2 id="cam-t">Ler código de barras</h2><div style="position:relative;background:#000;border-radius:10px;overflow:hidden;aspect-ratio:4/3"><video playsinline muted autoplay style="width:100%;height:100%;object-fit:cover;display:block"></video><i style="position:absolute;left:8%;right:8%;top:50%;height:2px;background:#ff5146"></i></div><p id="cam-m" class="sm" aria-live="polite">Abrindo a câmera…</p><label>Ou digite o número<input id="cam-n" inputmode="numeric" autocomplete="off"></label><footer><button type="button" id="cam-l" hidden style="margin-right:auto">Luz</button><button type="button" id="cam-x">Voltar</button><button class="pri">Usar número</button></footer></form>`;
  document.body.append(j);j.showModal();
  const q=s=>j.querySelector(s),v=q('video'),msg=t=>q('#cam-m').textContent=t;let fluxo,parou=false,ult='',vez=0;
  const sai=c=>{if(parou)return;parou=true;fluxo?.getTracks().forEach(t=>t.stop());j.close();j.remove();fim(c||null)};
  j.addEventListener('close',()=>sai(null));q('#cam-x').onclick=()=>sai(null);
  q('form').addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();const c=q('#cam-n').value.replace(/\s/g,'');if(!c)return msg('Digite o número que fica embaixo das barras.');if(DIG.test(c)&&[8,12,13,14].includes(c.length)&&!gtin(c))return msg('Esse número não confere. Veja se algum dígito foi trocado.');sai(c)});
  (async()=>{
    try{fluxo=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}})}
    catch(e){return msg(e?.name==='NotAllowedError'?'A câmera está bloqueada para este site. Libere nas permissões do navegador ou digite o número.':'Não encontrei uma câmera neste aparelho. Digite o número.')}
    if(parou)return fluxo.getTracks().forEach(t=>t.stop());
    v.srcObject=fluxo;await v.play().catch(()=>{});
    const tr=fluxo.getVideoTracks()[0],cap=tr.getCapabilities?.()||{};if(cap.torch){let on=false;q('#cam-l').hidden=false;q('#cam-l').onclick=()=>tr.applyConstraints({advanced:[{torch:on=!on}]}).catch(()=>{})}
    if(cap.focusMode?.includes('continuous'))tr.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
    let le;try{le=await(leitor??=abreLeitor())}catch(e){leitor=null;console.error(e);return msg('O leitor não abriu. Confira a internet ou digite o número.')}
    msg('Aponte para o código e chegue mais perto até ficar nítido.');
    while(!parou){
      let l=[];try{if(v.readyState>=2)l=await le(v)}catch(e){console.error(e)}
      if(parou)return;
      const r=l.find(x=>x.livre?x.c.trim().length>3:x.e||gtin(x.c));
      /* só aceita depois de ler igual duas vezes seguidas */
      if(r){const c=r.c.trim();vez=c===ult?vez+1:1;ult=c;if(vez>1){navigator.vibrate?.(60);return sai(c)}}
      await new Promise(f=>setTimeout(f,110));
    }
  })();
})}
/* deixa a foto com até uns 30 KB de texto, que cabe com folga no banco gratuito */
export async function reduzFoto(arq){
  const u=URL.createObjectURL(arq),i=new Image();
  try{i.src=u;await i.decode()}catch{throw{code:'nota',msg:'Não consegui abrir essa imagem. Tente outra.'}}finally{setTimeout(()=>URL.revokeObjectURL(u),0)}
  const t=document.createElement('canvas'),g=t.getContext('2d');let s='';
  for(const m of[560,460,360,280]){
    const k=Math.min(1,m/Math.max(i.naturalWidth,i.naturalHeight));t.width=Math.max(1,Math.round(i.naturalWidth*k));t.height=Math.max(1,Math.round(i.naturalHeight*k));
    g.fillStyle='#fff';g.fillRect(0,0,t.width,t.height);g.drawImage(i,0,0,t.width,t.height);
    for(const f of['webp','jpeg'])for(const q of[.75,.6,.45]){s=t.toDataURL('image/'+f,q);if(!s.startsWith('data:image/'+f))break;if(s.length<=30000)return s}
  }
  return s;
}
