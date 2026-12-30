# Borracharia Papucaia

Sistema de gestão para ME no Simples Nacional: atendimento, estoque, caixa, notas fiscais, folha e relatórios.
Três acessos: **dono** (tudo), **funcionário** (balcão) e **contador** (relatórios e notas, sem alterar nada).

## 1. Firebase (gratuito, plano Spark)

1. Em console.firebase.google.com, crie o projeto `borracharia-papucaia`.
2. **Authentication > Método de login**: ative **Google** e **E-mail/senha**.
3. **Firestore Database**: crie no modo de produção, região `southamerica-east1` (São Paulo).
4. **Firestore > Regras**: cole o conteúdo de `firestore.rules` e publique. Sem isso, nada funciona.
5. **Firestore > Dados**: crie a coleção `convites`. O ID do documento é o e-mail do dono, em letras minúsculas. Campos (texto): `nome` e `papel` com o valor `dono`.
   Só este convite é feito à mão. Os outros o dono libera em Equipe.
6. **Configurações do projeto > Seus apps > Web**: registre o aplicativo e copie `apiKey`, `authDomain`, `projectId` e `appId` para o `config.js`.
7. **Authentication > Configurações > Domínios autorizados**: inclua `borrachariapapucaia.github.io`.

## 2. GitHub Pages

Em **Settings > Pages**, escolha a branch `main` e a pasta raiz. No celular, abra o endereço e use **Adicionar à tela inicial**.

## 3. Emissão das notas, direto com o governo

Não há intermediário nem mensalidade de emissor. A nota de serviço vai para o Ambiente Nacional da NFS-e. A de produto vai para a SVRS, que autoriza a NFC-e do Rio de Janeiro. O custo que existe é o do certificado digital.

### O que a empresa precisa ter

- CNPJ já como ME no Simples Nacional.
- Certificado digital **e-CNPJ A1** (arquivo `.pfx` com senha). O A3, de cartão ou token, não serve.
- Para produtos: inscrição estadual e credenciamento na Sefaz RJ para NFC-e e para NF-e (a NF-e é usada nas devoluções). O CSC não é usado, porque o cupom sai com o QR Code versão 3.

### Preparar o certificado

Num computador com OpenSSL, dentro da pasta `servidor`:

```
openssl pkcs12 -legacy -in certificado.pfx -clcerts -nokeys -out cert.pem
openssl pkcs12 -legacy -in certificado.pfx -nocerts -nodes -out chave.pem
```

`chave.pem` permite assinar em nome da empresa. Não envie por mensagem e não coloque no GitHub. O arquivo `.gitignore` já impede o envio por comando, mas não impede o envio manual pelo site.

### Caminho A: Cloudflare (funciona do celular, sem computador ligado)

1. Crie a conta gratuita e preencha `PROJETO` e `ORIGEM` no `wrangler.toml`.
2. `npx wrangler mtls-certificate upload --cert cert.pem --key chave.pem --name papucaia`. Copie o código que aparecer para `certificate_id`.
3. `npx wrangler deploy`
4. Guarde os dois segredos. No Windows, pelo Prompt de Comando: `npx wrangler secret put CHAVE < chave.pem` e `npx wrangler secret put CERTIFICADO < cert.pem`
5. Copie o endereço que aparecer para `servidorNotas`, no `config.js`.

A documentação da Cloudflare não diz se o plano gratuito aceita o passo 2. O pacote `verificacao-cloudflare.zip`, entregue à parte, testa isso com um certificado sem valor, antes da compra do A1. Com o A1 verdadeiro, use o botão **Testar conexão com o governo**, em Notas. Se algo falhar, use o caminho B ou C.

### Caminho B: computador da loja

1. Instale o Node.js 20 ou mais novo. Deixe a pasta `servidor` no computador com `cert.pem` e `chave.pem`.
2. Copie `loja.exemplo.json` para `loja.json` e preencha `PROJETO` e `ORIGEM`.
3. Rode `node loja.mjs` e deixe a janela aberta.
4. Em `config.js`, use `servidorNotas: "http://localhost:8787"`.

O celular vende normalmente e deixa a nota na fila. Com a emissão automática ligada em Ajustes, o aplicativo aberto pelo dono no computador emite tudo, inclusive o que veio do celular.

### Caminho C: Netlify (reserva, também funciona do celular)

Testado só com um governo simulado. Falta testar numa conta real.

1. Crie a conta gratuita. Na pasta `servidor`, com `cert.pem` e `chave.pem`, rode `node netlify/prepara.mjs`. Ele cria `cofre.json`, com o certificado cifrado, e mostra a `SENHA`.
2. `npx netlify-cli login` e `npx netlify-cli sites:create`
3. No painel do site, crie as variáveis `SENHA`, `PROJETO`, `AMBIENTE` (`homologacao`) e `ORIGEM`.
4. `npx netlify-cli deploy --prod`
5. Em `config.js`, use em `servidorNotas` o endereço do site, sem barra no fim.

Repita os passos 1, 3 (só a `SENHA`) e 4 quando renovar o certificado.

### Testar e ligar

1. Em Ajustes, preencha razão social, CNPJ, inscrição estadual e endereço.
2. Com `AMBIENTE = "homologacao"`, teste serviço, produto com e sem ICMS retido, nota com CPF, fiado, cancelamento e as duas devoluções. Mostre os XMLs ao contador.
3. Apague os atendimentos de teste, mude `AMBIENTE` para `producao` e publique de novo.

### Conferir com o contador

- Código do serviço (14.01.01 como padrão) e NBS (1.2001.31.10). NCM, CEST e ICMS retido de cada produto.
- **IBS e CBS.** Para o Simples com tudo no DAS, entram nas notas em 01/03/2027 (Ato Conjunto RFB/CGIBS 27/2026). O sistema muda sozinho nessa data. Na NFS-e, o esquema oficial de 08/12/2026 ainda não tinha os campos próprios do Simples: baixe o esquema novo e atualize `emissor.js` antes de março.

### Devoluções (NF-e modelo 55)

- **Cliente devolveu:** abra o atendimento e toque em **Cliente devolveu**. Sai uma NF-e de entrada, CFOP 1202 ou 1411, que cita a nota da venda (Resolução SEFAZ 720/2014, Anexo XIII, art. 36). O valor abate a receita do Simples no mês da devolução. Se o cliente for empresa com inscrição estadual, quem emite é ele.
- **Devolver ao fornecedor:** abra a compra em Estoque e toque em **Devolver ao fornecedor**. Sai uma NF-e de saída, CFOP 5202, 5411, 6202 ou 6411, CSOSN 900, com ICMS, ICMS-ST e IPI copiados do XML da compra, na proporção devolvida. Por isso a compra precisa ter sido importada pelo XML.
- Só o dono registra e emite. A nota pode ser cancelada em até 24 horas, se a mercadoria não saiu. Depois de cancelar, dá para desfazer a devolução.
- Confira com o contador na homologação: ICMS e ST da devolução ao fornecedor e, a partir de 01/03/2027, os campos de IBS e CBS nessa mesma nota. Hoje ela sai sem eles.

### O que o emissor não faz

- Contingência sem internet: a venda é registrada e a nota espera na fila.
- NF-e de venda para outros estados.
- Cancelar NFC-e depois de 30 minutos.

`servidor/reserva/focus.js` é uma versão antiga que usa um emissor pago. Está desligada.

## Corrigir lançamentos

Só o dono corrige. Estoque, caixa, custo, lucro e imposto são refeitos na hora, e a venda guarda quem corrigiu, quando e os valores de antes e depois.

- **Venda:** abra o atendimento e toque em **Corrigir**. Muda itens, preços, desconto, data e recebimentos.
- **Recebimento, retirada, vale ou conta paga:** Dinheiro, Movimento do mês, **Corrigir**.
- **Conta a pagar:** toque em **Pagar** e depois em **Corrigir conta**.
- **Compra lançada à mão:** Estoque, abra a compra, **Corrigir**.
- **Contagem e custo médio:** Estoque, abra o produto.
- **Folha:** desfaça o pagamento, se houver, e use **Reabrir**.

O que fica travado:

- Itens, preços, desconto e data da venda com nota autorizada ou em envio. Cancele a nota, corrija e emita de novo. Se a venda tem nota só de um tipo e não tem desconto, os itens do outro tipo continuam livres.
- Quantidades e custos de compra importada por XML.
- Itens de venda ou compra com devolução, até desfazer a devolução.
- Vale de um mês com a folha fechada, até reabrir a folha.

Se a mudança for de um mês já declarado, avise o contador.

## Segurança

- O código pode ficar público. Os dados não ficam no GitHub: ficam no Firebase, protegidos por `firestore.rules`.
- O certificado fica só na Cloudflare, como segredo, no computador da loja ou, cifrado, na Netlify.
- Os servidores da SVRS usam certificado da ICP-Brasil. A raiz pública está em `servidor/icp-brasil.js` e vale até 01/07/2032.
- Baixe a cópia de segurança toda semana, em Ajustes, e os XMLs todo mês, em Notas. A cópia semanal não inclui os XMLs.

## Limites

- O Firebase gratuito tem cota diária de leituras e gravações. Por isso o dono carrega os atendimentos mês a mês.
- Folha de pagamento é para conferência: eSocial, férias e rescisão ficam com o contador.
- As tabelas do Simples valem até 2028. Até fevereiro de 2027 seguem as regras de 2026 (Resolução CGSN 200/2026). A do INSS é atualizada em Equipe.

## Relatórios do contador

Em Relatórios há dois arquivos em Excel. O **Pacote completo** tem todas as vendas, com a forma de pagamento, uma linha por item e o resumo por forma: é a base da declaração. O **Pacote completo (apenas Cartão)** traz somente os recebimentos no cartão e serve para conferir com o extrato da maquininha. A linha no alto de cada aba, com o total de todas as vendas, deve ser mantida.

A aba **Imposto por item** divide o DAS estimado entre produtos e serviços, conforme anexo, ICMS retido e PIS e Cofins. Traz também a sobra e o preço mínimo que cobre custo e imposto.

Venda paga de dois jeitos é dividida entre os itens na proporção do valor. As taxas usam os percentuais de Ajustes.

## Código de barras e fotos

O botão **Ler código** aparece em Atender e em Estoque, e **Ler com a câmera** no cadastro do produto. No Android usa o leitor do próprio navegador; nos outros aparelhos, o da pasta `leitor`, baixado no primeiro uso.

A foto é opcional, reduzida para até uns 30 KB e guardada em `fotos` no Firestore. Só carrega ao abrir o produto. Exige as regras com o bloco `fotos` publicadas no Firebase. A cópia de segurança inclui as fotos.

## Avisos no celular

O servidor da Cloudflare envia, às 8h30, um resumo do que está pendente: contas, estoque, fiado, notas, retornos e férias. Cada aparelho recebe no máximo um a cada 3 dias, e só se houver pendência. O servidor guarda tipos e datas, sem nomes nem valores.

O instalador (`1 PUBLICAR`) cria o armazenamento `papucaia-avisos`, a chave de envio e o horário. Depois, cada pessoa liga em **Ajustes** ou **Mais**, em "Avisos neste aparelho". O intervalo é a constante `CADA`, em `servidor/avisos.js`. O endereço é `servidorAvisos`, em `config.js`.

## Robô de promoções

O funcionário também vê as promoções, com o custo, e toca em **Avisar o dono**. A indicação aparece no Início do dono e sai com **Já vi**. Só o dono muda lojas e buscas. O custo exige as regras com o bloco `prodcusto`; sem elas, ele vê só os preços das lojas.

`robo/robo.mjs` roda no GitHub Actions (`.github/workflows/promocoes.yml`), às 4h17. Ao meio-dia, só repete se o dono mudou alguma coisa. Ele consulta as lojas de `robo/lojas.json` e as incluídas pelo dono, calcula o frete para o CEP quando a loja informa e grava `ofertas.json` no ramo `ofertas`. Não usa o Firebase: o aplicativo lê o arquivo e compara com o custo no próprio aparelho.

- O robô se identifica, respeita o `robots.txt`, espera 1,5 segundo entre os pedidos e para se a loja recusar.
- A lista do que procurar fica na Cloudflare, no KV `promos`. É pública e só tem nomes de produtos e lojas, sem custo nem estoque.
- Tipos de loja: `vtex`, `tray`, `woo`, `shopify` e `pagina`. Em `pagina`, o endereço pode ter `{largura}`, `{perfil}`, `{aro}`, `{medida}` ou `{busca}`.
- Para rodar na hora: Actions, Promoções, Run workflow. O GitHub pode desligar o agendamento se o repositório ficar 60 dias sem atividade; religue no mesmo lugar.
- `confianca.mjs` guarda a confiança de cada loja, com o motivo e a data da checagem. O robô confere o CNPJ uma vez por mês na BrasilAPI. As notas do Reclame Aqui são atualizadas à mão, porque ele recusa leitura automática. Lojas com Atenção ou Cautela não geram aviso no Início nem no celular.
- Lojas que não aceitam robô (`SEM_ROBO`, ou as que o robô descobre) ficam em **Conferir à mão**. Em **Anotar preço**, o dono lança o preço visto ou recebido, que aparece por 30 dias e avisa por 7. Fica em `promo.notas`, na configuração: uma anotação gasta duas gravações.
