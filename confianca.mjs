/* Confiança das lojas. O CNPJ é conferido todo mês pelo robô; o resto é checado à mão, porque o
   Reclame Aqui não aceita leitura automática. Ao atualizar, mude também a data.
   k: boa, poucos (poucos dados), vend (depende do vendedor), atencao, cautela. As duas últimas não geram aviso. */
export const CHECADO='2026-12-30';
export const NIVEL={boa:'Confiança boa',poucos:'Poucos dados',vend:'Depende do vendedor',atencao:'Atenção',cautela:'Cautela',sem:'Sem checagem'};
export const LOJAS={
  'PitStop':{k:'boa',c:'61490561000100',t:'Empresa de 1966. Reclame Aqui: Bom, 7,4, no primeiro semestre de 2026.'},
  'DPaschoal':{k:'atencao',c:'45987005000198',t:'Empresa de 1966. Reclame Aqui: Regular, 6,0, no primeiro semestre de 2026.'},
  'KD Pneus':{k:'atencao',c:'11763081000106',t:'Empresa de 2010. Sem nota no Reclame Aqui e com resposta lenta, de uns 87 dias.'},
  'Pneus Online':{k:'cautela',c:'51451505000103',t:'CNPJ de 2023, embora o site fale em mais de 17 anos. Sem nota no Reclame Aqui. Comece com um pedido pequeno.'},
  'PneuDrive':{k:'poucos',c:'19749908000120',t:'Empresa de 2014. No Reclame Aqui, 7 reclamações de maio a outubro de 2026, sem nota.'},
  'Pneubest':{k:'atencao',c:'36996649000151',t:'Empresa de 2020. No Reclame Aqui, 115 reclamações e média 5,59 dos consumidores. Há queixas de atraso na entrega.'},
  'Lotus Tudo para Borracharia':{k:'poucos',c:'08729173000157',t:'Empresa de 2007. Não encontramos a loja no Reclame Aqui.'},
  'Bormais':{k:'poucos',c:'15129848000192',t:'Empresa de 2012. Não encontramos a loja no Reclame Aqui.'},
  'Randi Ferramentas':{k:'poucos',c:'81119745000176',t:'Empresa de 1989. Não encontramos a loja no Reclame Aqui.'},
  'Rede Manaus':{k:'poucos',c:'31427925000147',t:'Atacadista do Rio, de 1987. Verificada no Reclame Aqui, mas sem nota.'},
  'PneuStore':{k:'atencao',c:'10158356000101',t:'Empresa de 2008. Reclame Aqui: Boa, mas os consumidores deram média 5,01 e muitos reclamam de atraso na entrega.'},
  'Mercado Livre':{k:'vend',t:'Confira a reputação do vendedor no anúncio antes de comprar.'},
  'Amazon':{k:'vend',t:'Confira no anúncio quem vende e quem entrega.'}
};
/* lojas que não aceitam robô: entram para conferir à mão */
export const MAO=[['Rede Manaus','https://www.redemanaus.com.br/'],['PneuStore','https://www.pneustore.com.br/'],['Mercado Livre','https://www.mercadolivre.com.br/'],['Amazon','https://www.amazon.com.br/']];
export const SEM_ROBO=/(^|\.)(amazon\.[a-z.]+|amzn\.[a-z]+|a\.co|mercadoli[vb]re\.[a-z.]+|meli\.la|magazineluiza\.com\.br|magalu\.com|magazinevoce\.com\.br|americanas\.com\.br|submarino\.com\.br|shoptime\.com\.br|casasbahia\.com\.br|pontofrio\.com\.br|extra\.com\.br|shopee\.com\.br|shp\.ee|aliexpress\.com|pneustore\.com\.br|redemanaus\.com\.br|speedmax\.com\.br|jocar\.com\.br|hipervarejo\.com\.br)$/;
