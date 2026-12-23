import type { Despesa } from './financas';

/** Conta que se repete todo mês (água, luz, internet, salários…). O valor é a previsão; cada mês vira um lançamento em "despesas". */
export interface DespesaMensal {
  id: string;
  descricao: string;
  categoria: string;
  grupo: string;
  fornecedor_id?: string | null;
  valor: number;
  /** true: o valor muda a cada mês (luz, água) e precisa ser informado ao lançar. */
  variavel: boolean;
  dia_vencimento: number;
  /** true: a conta de um mês vence no mês seguinte (ex.: salário pago até o 5º dia útil). */
  vence_mes_seguinte: boolean;
  forma_pagamento?: string | null;
  inicio: string;
  fim?: string | null;
  ativo: boolean;
  observacao?: string | null;
  criado_por?: string | null;
  criado_em: string;
}
/** Dados que só o Financeiro informa para a previsão. Nada é presumido: vazio aparece como "não informado". */
export interface CaixaConfig {
  id: number;
  saldo: number | null;
  saldo_em: string | null;
  receita_mensal: number | null;
  receita_dia: number | null;
  reserva: number | null;
  atualizado_por?: string | null;
  atualizado_em?: string | null;
}
export interface LancamentoFin { id: string; tipo: 'receita' | 'despesa'; titulo: string; valor: number; vencimento: string; realizado_em?: string | null; status: 'previsto' | 'realizado' | 'cancelado' }

export const mesMais = (m: string, n: number) => {
  const [a, b] = m.split('-').map(Number);
  const t = a * 12 + b - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};
/** Dia do mês, limitado ao último dia (31 em fevereiro vira 28 ou 29). */
export const dataNoMes = (m: string, dia: number) => {
  const [a, b] = m.split('-').map(Number);
  return `${m}-${String(Math.min(dia, new Date(a, b, 0).getDate())).padStart(2, '0')}`;
};
export const valeNoMes = (c: DespesaMensal, m: string) => c.ativo && c.inicio.slice(0, 7) <= m && (!c.fim || c.fim.slice(0, 7) >= m);
export const vencimentoMensal = (c: DespesaMensal, m: string) => dataNoMes(c.vence_mes_seguinte ? mesMais(m, 1) : m, c.dia_vencimento);

const igual = (s: string) => s.trim().toLowerCase();
/** Lançamento da conta naquele mês. Também reconhece o que foi lançado à mão com a mesma descrição, para não contar duas vezes. */
export function lancamentoDoMes(c: DespesaMensal, m: string, despesas: Despesa[]): Despesa | undefined {
  const doMes = despesas.filter((d) => d.competencia?.startsWith(m) && (d.mensal_id === c.id || (!d.mensal_id && !d.solicitante_id && igual(d.descricao) === igual(c.descricao))));
  return doMes.find((d) => d.status !== 'cancelada') ?? doMes[0];
}
export const faltaLancar = (mensais: DespesaMensal[], m: string, despesas: Despesa[]) => mensais.filter((c) => valeNoMes(c, m) && !lancamentoDoMes(c, m, despesas));

export interface Movimento { data: string; valor: number; titulo: string; origem: string }
export interface MesCaixa { mes: string; entradas: number; saidas: number; saldo: number | null; movimentos: Movimento[] }
export interface Previsao { saldoHoje: number | null; meses: MesCaixa[]; menor: { data: string; saldo: number } | null; receitasAtrasadas: number }

/**
 * Previsão do caixa, mês a mês, a partir de hoje.
 * - Saldo de hoje = saldo informado + receitas recebidas − despesas pagas depois daquela data.
 * - Receitas do mês = o maior valor entre a receita mensal prevista e as receitas lançadas (nunca a soma, para não contar em dobro).
 * - Contas vencidas e ainda abertas entram hoje; receitas de meses anteriores não recebidas ficam de fora.
 */
export function preverCaixa(p: { hoje: string; quantos: number; cfg?: CaixaConfig; mensais: DespesaMensal[]; despesas: Despesa[]; lancamentos: LancamentoFin[] }): Previsao {
  const { hoje, quantos, cfg, mensais, despesas, lancamentos } = p;
  const atual = hoje.slice(0, 7);
  const ultimo = mesMais(atual, quantos - 1);
  const c2 = (v: number) => Math.round(v * 100) / 100;
  const total = (l: { valor: number }[]) => l.reduce((a, x) => a + Number(x.valor || 0), 0);

  const movs: Movimento[] = [];
  const poe = (data: string, valor: number, titulo: string, origem: string) => {
    const dia = data < hoje ? hoje : data;
    if (dia.slice(0, 7) <= ultimo && valor) movs.push({ data: dia, valor: c2(valor), titulo, origem });
  };

  for (const d of despesas) if (d.status === 'aguardando' || d.status === 'aprovada') {
    const data = d.vencimento || dataNoMes(d.competencia.slice(0, 7), 31);
    poe(data, -Number(d.valor), d.descricao, (d.status === 'aprovada' ? 'Aprovada, a pagar' : 'Aguardando aprovação') + (data < hoje ? ' · vencida' : ''));
  }
  for (const l of lancamentos) if (l.status === 'previsto' && l.tipo === 'despesa') poe(l.vencimento, -Number(l.valor), l.titulo, 'Conta prevista' + (l.vencimento < hoje ? ' · vencida' : ''));
  // começa um mês antes por causa das contas que vencem no mês seguinte
  for (let m = mesMais(atual, -1); m <= ultimo; m = mesMais(m, 1)) for (const c of mensais) {
    if (!valeNoMes(c, m)) continue;
    const venc = vencimentoMensal(c, m);
    if (venc.slice(0, 7) < atual) continue;
    const l = lancamentoDoMes(c, m, despesas);
    if (!l) poe(venc, -Number(c.valor), c.descricao, 'Despesa mensal, ainda não lançada');
    else if (l.status === 'recusada') poe(venc, -Number(l.valor), c.descricao, 'Recusada, falta corrigir');
  }

  const receitas = lancamentos.filter((l) => l.tipo === 'receita');
  for (let i = 0; i < quantos; i++) {
    const m = mesMais(atual, i);
    const abertas = receitas.filter((l) => l.status === 'previsto' && l.vencimento.startsWith(m));
    for (const l of abertas) poe(l.vencimento, Number(l.valor), l.titulo, 'Receita lançada');
    const recebido = total(receitas.filter((l) => l.status === 'realizado' && l.realizado_em?.startsWith(m)));
    const resto = Number(cfg?.receita_mensal || 0) - recebido - total(abertas);
    if (resto > 0) poe(dataNoMes(m, cfg?.receita_dia || 31), resto, recebido + total(abertas) > 0 ? 'Restante da receita mensal' : 'Receita mensal prevista', 'Previsão do Financeiro');
  }

  let saldoHoje: number | null = null;
  if (cfg?.saldo != null && cfg.saldo_em) {
    const depois = (data?: string | null) => !!data && data > cfg.saldo_em! && data <= hoje;
    saldoHoje = c2(Number(cfg.saldo)
      + total(receitas.filter((l) => l.status === 'realizado' && depois(l.realizado_em)))
      - total(lancamentos.filter((l) => l.tipo === 'despesa' && l.status === 'realizado' && depois(l.realizado_em)))
      - total(despesas.filter((d) => d.status === 'paga' && depois(d.pago_em))));
  }

  // no mesmo dia, as saídas contam antes das entradas: mostra o pior momento
  movs.sort((a, b) => a.data.localeCompare(b.data) || a.valor - b.valor);
  let corre = saldoHoje;
  let menor = saldoHoje == null ? null : { data: hoje, saldo: saldoHoje };
  const meses = Array.from({ length: quantos }, (_, i): MesCaixa => {
    const mes = mesMais(atual, i);
    const movimentos = movs.filter((x) => x.data.startsWith(mes));
    for (const x of movimentos) if (corre != null) {
      corre = c2(corre + x.valor);
      if (menor && corre < menor.saldo) menor = { data: x.data, saldo: corre };
    }
    return { mes, movimentos, entradas: c2(total(movimentos.filter((x) => x.valor > 0))), saidas: c2(-total(movimentos.filter((x) => x.valor < 0))), saldo: corre };
  });
  return { saldoHoje, meses, menor, receitasAtrasadas: c2(total(receitas.filter((l) => l.status === 'previsto' && l.vencimento.slice(0, 7) < atual))) };
}
