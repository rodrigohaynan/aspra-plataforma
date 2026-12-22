import type { Associado } from './types';
export const MENSALIDADE_PADRAO=89.18;
export const MENSALIDADE_MANTENEDOR=40;
export const regraMensalidade=(a:Partial<Associado>)=>{
 if(a.situacao==='desligado'||a.situacao==='falecido')return {};
 const manter=a.categoria_associativa==='mantenedor'||['MANTENEDOR','SOCIO MANTENEDOR'].includes(String(a.matricula??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase());
 return {mensalidade:manter?MENSALIDADE_MANTENEDOR:MENSALIDADE_PADRAO,forma_pagamento:(a.forma_pagamento==='boleto'?'boleto':manter||a.forma_pagamento==='pix'?'pix':'econsig') as Associado['forma_pagamento']};
};
