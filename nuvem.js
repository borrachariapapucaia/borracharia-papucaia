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
  for(const[t,c,id,x]of ops){const r=D(c+'/'+id);
    if(t==='set')b.set(r,x);else if(t==='merge')b.set(r,x,{merge:true});else if(t==='del')b.delete(r);
    else if(t==='inc')b.set(r,Object.fromEntries(Object.entries(x).map(([k,n])=>[k,F.increment(n)])),{merge:true})}
  let fila=false;const p=b.commit().catch(e=>{if(fila)recusou(e);else throw e});
  await Promise.race([p,new Promise(f=>setTimeout(()=>{fila=true;f()},navigator.onLine?5000:300))]);
}
const mapa=s=>{const o={};s.forEach(d=>o[d.id]=d.data());return o};
export const ouvir=(c,f,e)=>paradas.push(F.onSnapshot(Col(c),s=>f(mapa(s)),e));
export const ouvirDoc=(p,f,e)=>paradas.push(F.onSnapshot(D(p),s=>f(s.exists()?s.data():null),e));
export const ouvirOs=(conds,f,e)=>paradas.push(F.onSnapshot(F.query(Col('os'),...conds.map(c=>F.where(...c))),s=>f(mapa(s)),e));
export const buscaPlaca=async p=>mapa(await F.getDocs(F.query(Col('os'),F.where('placa','==',p))));
export const tudo=async cs=>{const r={};for(const c of cs)r[c]=mapa(await F.getDocs(Col(c)));return r};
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
