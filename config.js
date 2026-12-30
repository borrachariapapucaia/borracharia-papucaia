/* Preencha com os dados do seu projeto no Firebase (Configurações do projeto > Seus apps > Web).
   Estes valores podem ficar públicos: quem protege os dados são as regras em firestore.rules. */
window.PAPUCAIA = {
  firebase: {
    apiKey: "AIzaSyBPv1DTkk39h5tMRg8eXpHvXfIlhUaPvaM",
    authDomain: "borracharia-papucaia.firebaseapp.com",
    projectId: "borracharia-papucaia",
    appId: "1:753922455501:web:fa880e3a4d6b82fbc67684"
  },
  /* Endereço do servidor de notas (Cloudflare). Vazio = notas emitidas à mão. */
  servidorNotas: "",
  /* Avisos no celular, no mesmo servidor. Vazio = sem avisos. */
  servidorAvisos: "https://papucaia-notas.borracharia-papucaia.workers.dev",
  /* Resultado do robô de promoções, gravado todo dia pelo GitHub. */
  ofertas: "https://raw.githubusercontent.com/borrachariapapucaia/borracharia-papucaia/ofertas/ofertas.json"
};
