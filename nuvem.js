/* Ligação com o Firebase: login, dados em tempo real e uso sem internet. */
const V='https://www.gstatic.com/firebasejs/12.19.0/';
const [{initializeApp},A,F]=await Promise.all([import(V+'firebase-app.js'),import(V+'firebase-auth.js'),import(V+'firebase-firestore.js')]);
const C=window.PAPUCAIA,app=initializeApp(C.firebase),auth=A.getAuth(app);
let db;try{db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})}catch{db=F.getFirestore(app)}
if(C.simulador){A.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});F.connectFirestoreEmulator(db,'127.0.0.1',8080)}
auth.languageCode='pt-BR';
const D=p=>F.doc(db,p),Col=c=>F.collection(db,c);
let paradas=[];
const parar=()=>{paradas.forEach(f=>f());paradas=[]};
export const sessao=f=>A.onAuthStateChanged(auth,f);
export const google=()=>A.signInWithPopup(auth,new A.GoogleAuthProvider());
export const entrar=(e,s)=>A.signInWithEmailAndPassword(auth,e,s);
export const criar=async(e,s)=>{const r=await A.createUserWithEmailAndPassword(auth,e,s);await A.sendEmailVerification(r.user);return r};
export const confirmar=()=>A.sendEmailVerification(auth.currentUser);
export const recarrega=async()=>{await auth.currentUser.reload();await auth.currentUser.getIdToken(true);return auth.currentUser};
export const novaSenha=e=>A.sendPasswordResetEmail(auth,e);
export const sair=()=>{parar();return A.signOut(auth)};
/* quem é: lê o acesso; no primeiro login, transforma o convite em acesso */
export async function acesso(u){
  const d=await F.getDoc(D('usuarios/'+u.uid));if(d.exists())return{uid:u.uid,...d.data()};
  if(!u.emailVerified)return{confirmar:true,email:u.email};
  const e=(u.email||'').toLowerCase(),c=await F.getDoc(D('convites/'+e)).catch(()=>null);
  if(!c?.exists())return null;
  const n={email:e,nome:c.data().nome||u.displayName||e,papel:c.data().papel,ativo:true};
  await F.setDoc(D('usuarios/'+u.uid),n);return{uid:u.uid,...n};
}
/* grava tudo junto ou nada; sem internet, fica na fila do aparelho */
export async function grava(ops,recusou){
  const b=F.writeBatch(db);
  for(const[t,c,id,y]of ops){const r=D(c+'/'+id),x=c==='clientes'&&t!=='del'?{...y,mod:F.serverTimestamp()}:y;
    if(t==='set')b.set(r,x);else if(t==='merge')b.set(r,x,{merge:true});else if(t==='del')b.delete(r);
    else if(t==='inc')b.set(r,Object.fromEntries(Object.entries(x).map(([k,n])=>[k,F.increment(n)])),{merge:true})}
  let fila=false;const p=b.commit().catch(e=>{if(fila)recusou(e);else throw e});
  await Promise.race([p,new Promise(f=>setTimeout(()=>{fila=true;f()},navigator.onLine?5000:300))]);
}
const dado=d=>{const{mod,...x}=d.data();return x},mapa=s=>{const o={};s.forEach(d=>o[d.id]=dado(d));return o};
export const ouvir=(c,f,e)=>c==='clientes'?ouvirClientes(f,e):paradas.push(F.onSnapshot(Col(c),s=>f(mapa(s)),e));
/* clientes: usa os que já estão no aparelho e busca só os mudados desde a última vez (campo mod, posto em toda gravação).
   Busca todos de novo na primeira vez, se faltar algum no aparelho e uma vez por semana, para pegar o que tiver escapado. */
const MARCA='clientes-'+C.firebase.projectId,SEMANA=6048e5;
async function ouvirClientes(f,e){
  let fim=false,sai=()=>{};paradas.push(()=>{fim=true;sai()});
  let m=null,base=null;
  try{m=JSON.parse(localStorage.getItem(MARCA));if(m&&Date.now()-m.em<SEMANA&&Date.now()>=m.em){const s=await F.getDocsFromCache(Col('clientes'));if(s.size>=m.n)base=mapa(s)}}catch{}
  if(fim)return;
  let s0=base?m.s:0,n0=base?m.ns:0;const em=base?m.em:Date.now();
  const guarda=(s,n)=>{s.forEach(d=>{const t=!d.metadata.hasPendingWrites&&d.data().mod;if(t?.seconds>s0||(t?.seconds===s0&&t.nanoseconds>n0)){s0=t.seconds;n0=t.nanoseconds}});try{localStorage.setItem(MARCA,JSON.stringify({s:s0,ns:n0,n,em}))}catch{}};
  if(!base){let ja=false;sai=F.onSnapshot(Col('clientes'),{includeMetadataChanges:true},s=>{const o=mapa(s);if(!s.metadata.fromCache)guarda(s,s.size);if(!ja||s.docChanges().length){ja=true;f(o)}},e);return}
  f({...base});
  sai=F.onSnapshot(F.query(Col('clientes'),F.where('mod','>',new F.Timestamp(s0,n0))),{includeMetadataChanges:true},s=>{
    const l=s.docChanges();
    for(const c of l)if(c.type!=='removed')base[c.doc.id]=dado(c.doc);
      else F.getDoc(c.doc.ref).then(d=>{if(fim)return;if(d.exists())base[d.id]=dado(d);else delete base[d.id];f({...base})}).catch(()=>{});
    if(!s.metadata.fromCache)guarda(s,Object.keys(base).length);
    if(l.length)f({...base});
  },e);
}
export const ouvirDoc=(p,f,e)=>paradas.push(F.onSnapshot(D(p),s=>f(s.exists()?s.data():null),e));
export const ouvirOs=(conds,f,e)=>paradas.push(F.onSnapshot(F.query(Col('os'),...conds.map(c=>F.where(...c))),s=>f(mapa(s)),e));
export const buscaPlaca=async p=>mapa(await F.getDocs(F.query(Col('os'),F.where('placa','==',p))));
/* um dia do caderno do funcionário: só as vendas dele */
export const meuDia=async(u,d)=>mapa(await F.getDocs(F.query(Col('os'),F.where('por','==',u),F.where('dia','==',d))));
export const canceladas=async()=>mapa(await F.getDocsFromServer(F.query(Col('os'),F.where('status','==','cancelada'))));
export const tudo=async cs=>{const r={};for(const c of cs)r[c]=mapa(await F.getDocs(Col(c)));return r};
/* foto do produto: usa a guardada no aparelho se for a mesma versão, sem gastar leitura */
export async function foto(id,em){const r=D('fotos/'+id);try{const d=await F.getDocFromCache(r);if(d.exists()&&d.data().em===em)return d.data()}catch{}const d=await F.getDoc(r);return d.exists()?d.data():null}
export const doc=async p=>{const d=await F.getDoc(D(p));return d.exists()?d.data():null};
/* notas com o XML, só quando alguém pede: não ficam baixando o tempo todo */
export const fiscal=async(a,z)=>Object.values(mapa(await F.getDocs(F.query(Col('fiscal'),F.where('dia','>=',a),F.where('dia','<=',z)))));
export async function nota(corpo){
  const tk=await auth.currentUser.getIdToken();let r;try{r=await fetch(C.servidorNotas.replace(/\/$/,'')+'/nota',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},body:JSON.stringify(corpo)})}catch{throw{code:'nota',msg:'Sem contato com o emissor agora. A nota continua na fila.'}}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw{code:'nota',msg:j.msg||'O servidor de notas não respondeu.'};return j;
}
/* avisos no celular */
export async function avisos(corpo){
  const u=C.servidorAvisos.replace(/\/$/,'')+'/avisos';let r;
  try{r=await fetch(u,corpo?{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+await auth.currentUser.getIdToken()},body:JSON.stringify(corpo)}:{})}catch{throw{code:'nota',msg:'Sem contato com o servidor de avisos agora.'}}
  const j=await r.json().catch(()=>({}));if(!r.ok||(!corpo&&!j.chave))throw{code:'nota',st:r.status,msg:r.status===404||r.ok?'O servidor de avisos ainda não foi atualizado.':j.msg||'O servidor de avisos não respondeu.'};return j;
}
