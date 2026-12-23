// Sininho de avisos: o que espera uma ação da pessoa (pendências) e o que ela ainda não viu (novidades).
// Tudo sai das tabelas que as telas já leem; o que foi visto fica guardado só no aparelho.
import { useEffect, useState } from 'react';
import { atendeJuridico, noticiasParaAprovar, situacaoContato, veSugestoes, type Mensalidade, type PedidoJuridico, type Sugestao } from './atendimento';
import { podeEditar } from './auth';
import { aprovaDespesa, daAval, lancaDespesa, veFinancas, type Despesa } from './financas';
import { diaLocal, fmtDate, fmtMoney, fmtTime, nowIso, todayIso } from './format';
import { cautelaVencida, cuidaFass, cuidaSugestoesMidia, eDiretor, type Cautela, type SugestaoMidia } from './pedidos';
import { SIMULACAO } from './preview';
import { emit, useFiltrado, useTable, type Tabela } from './store';
import { minhaVez, veTramites, type Tramite } from './tramites';
import type { Associado, Aviso, ContatoSite, Filiacao, Noticia, UsuarioEquipe } from './types';
import { verComoAtivo } from './verComo';

export interface ItemSino {
  /** Muda quando há algo novo no mesmo assunto (ex.: pedido que passou de aprovado a pago). */
  id: string;
  titulo: string;
  texto?: string;
  quando?: string;
  /** Pendência: conta até ser resolvida. Sem n, é novidade: conta até a pessoa abrir o sininho. */
  n?: number;
  /** Tela do sistema, ou id de um bloco da própria página. */
  link?: string;
  ancora?: string;
}

const DIAS = 30;
const recente = (iso?: string | null) => !!iso && Date.now() - new Date(iso).getTime() < DIAS * 864e5;
const doAviso = (v: Aviso): ItemSino => ({ id: 'aviso:' + v.id, titulo: v.titulo, texto: v.texto, quando: v.criado_em });
const porData = (l: ItemSino[]) => l.sort((a, b) => (b.quando ?? '').localeCompare(a.quando ?? ''));

type Compromisso = { id: string; autor_id: string; titulo: string; inicio: string; local?: string; visibilidade: string; destinatarios?: string[]; cancelado: boolean; criado_em: string };

/** Avisos de quem é da equipe. Cada pessoa só conta o que é da função dela; null = não é da equipe. */
export function useAvisosEquipe(u: UsuarioEquipe | null): ItemSino[] {
  const se = (f: (x: UsuarioEquipe) => boolean) => !!u && f(u);
  const verMidia = se((x) => x.admin || ['presidencia', 'secretaria'].includes(x.setor));
  const { rows: tramites } = useTable<Tramite>('tramites', se(veTramites));
  const { rows: filiacoes } = useTable<Filiacao>('filiacoes', se((x) => podeEditar(x, 'filiacoes')));
  const { rows: contatos } = useTable<ContatoSite>('contatos_site', !!u);
  const { rows: noticias } = useTable<Noticia>('noticias', se((x) => podeEditar(x, 'noticias')));
  const { rows: juridico } = useTable<PedidoJuridico>('juridico_pedidos', se(atendeJuridico));
  const { rows: sugestoes } = useTable<Sugestao>('sugestoes', se(veSugestoes));
  const { rows: midias } = useTable<{ status: string }>('aprovacoes_midia', verMidia);
  const { rows: despesas } = useTable<Despesa>('despesas', se((x) => veFinancas(x) || eDiretor(x)));
  const { rows: sugMidia } = useTable<SugestaoMidia>('sugestoes_midia', se(cuidaSugestoesMidia));
  const { rows: cautelas } = useTable<Cautela>('fass_cautelas', se(cuidaFass));
  const { rows: avisos } = useTable<Aviso>('avisos', !!u);
  const { rows: agenda } = useTable<Compromisso>('agenda_setorial', !!u);
  if (!u) return [];

  const hoje = todayIso();
  const pend: ItemSino[] = [];
  const poe = (id: string, n: number, titulo: string, link: string) => { if (n) pend.push({ id, n, titulo, link }); };
  poe('tramites', tramites.filter((t) => minhaVez(t, u)).length, 'Inclusões e desfiliações para você', '/painel/tramites');
  if (aprovaDespesa(u)) {
    poe('desp-aprovar', despesas.filter((d) => d.status === 'aguardando').length, 'Despesas para aprovar', '/painel/despesas');
    poe('desp-vencidas', despesas.filter((d) => d.status === 'aprovada' && d.vencimento && d.vencimento <= hoje).length, 'Contas vencendo ou vencidas', '/painel/despesas');
  } else {
    if (daAval(u)) poe('desp-aval', despesas.filter((d) => d.aval_status === 'pendente').length, 'Despesas aguardando seu aval', '/painel/despesas');
    if (lancaDespesa(u)) poe('desp-corrigir', despesas.filter((d) => d.status === 'recusada' && d.solicitante_id !== u.id).length, 'Despesas recusadas para corrigir', '/painel/despesas');
  }
  const meus = eDiretor(u) ? despesas.filter((d) => d.solicitante_id === u.id) : [];
  poe('meus-recusados', meus.filter((d) => d.status === 'recusada').length, 'Pedidos seus recusados para corrigir', '/painel/meus-pedidos');
  poe('filiacoes', filiacoes.filter((f) => f.status === 'recebida').length, 'Filiações para aprovar', '/painel/filiacoes');
  if (podeEditar(u, 'contatos')) poe('contatos', contatos.filter((c) => situacaoContato(c) === 'nova').length, 'Fale conosco sem resposta', '/painel/contatos');
  poe('encaminhadas', contatos.filter((c) => c.encaminhada_para === u.id && situacaoContato(c) === 'encaminhada').length, 'Mensagens encaminhadas a você', '/painel/contatos');
  poe('noticias', noticiasParaAprovar(u, noticias).length, 'Notícias para aprovar', '/painel/noticias');
  poe('midias', midias.filter((m) => m.status === 'aguardando').length, 'Mídias para aprovar', '/painel/aprovacoes');
  poe('sug-midia', sugMidia.filter((s) => s.status === 'nova').length, 'Sugestões de mídia novas', '/painel/sugestoes-midia');
  poe('juridico', juridico.filter((p) => p.status === 'solicitado').length, 'Pedidos de atendimento jurídico', '/painel/atendimentos');
  poe('sugestoes', sugestoes.filter((s) => !s.lida).length, 'Sugestões e elogios não lidos', '/painel/sugestoes');
  poe('fass', cautelas.filter(cautelaVencida).length, 'Materiais com devolução vencida', '/painel/materiais-fass');

  const agora = nowIso();
  return [...pend, ...porData([
    ...avisos.filter((v) => v.publico === 'equipe' && recente(v.criado_em)).map(doAviso),
    ...agenda.filter((c) => !c.cancelado && c.autor_id !== u.id && c.inicio >= agora && (c.visibilidade === 'diretoria' || c.destinatarios?.includes(u.id)))
      .map((c) => ({ id: `agenda:${c.id}:${c.inicio}`, titulo: 'Compromisso: ' + c.titulo, texto: `${fmtDate(c.inicio)} às ${fmtTime(c.inicio)}${c.local ? ' · ' + c.local : ''}`, quando: c.criado_em, link: '/painel/minha-agenda' })),
    ...meus.filter((d) => (d.status === 'aprovada' || d.status === 'paga') && recente(d.pago_em ?? d.aprovado_em))
      .map((d) => ({ id: `pedido:${d.id}:${d.status}`, titulo: d.status === 'paga' ? 'Seu pedido foi pago' : 'Seu pedido foi aprovado', texto: d.descricao, quando: d.pago_em ?? d.aprovado_em ?? undefined, link: '/painel/meus-pedidos' })),
  ])];
}

/** Avisos do associado: comunicados, respostas e mensalidade a pagar (Pix ou boleto) vencida ou que vence em até 5 dias. */
export function useAvisosAssociado(a: Associado): ItemSino[] {
  const { rows: avisos } = useTable<Aviso>('avisos');
  const { rows: mens } = useFiltrado<Mensalidade>('mensalidades', 'associado_id', a.id);
  const { rows: juridico } = useFiltrado<PedidoJuridico>('juridico_pedidos', 'associado_id', a.id);
  const { rows: sugestoes } = useFiltrado<Sugestao>('sugestoes', 'associado_id', a.id);
  const hoje = todayIso();
  const limite = diaLocal(new Date(Date.now() + 5 * 864e5).toISOString());
  const pagar = mens.filter((m) => m.situacao === 'em_aberto' && m.forma !== 'econsig' && m.vencimento && m.vencimento <= limite);
  const vencidas = pagar.filter((m) => m.vencimento! < hoje).length;
  const agora = nowIso();
  return [
    ...(pagar.length ? [{ id: 'mensalidades', n: pagar.length, titulo: vencidas ? 'Mensalidade vencida' : 'Mensalidade perto do vencimento', texto: `Total de ${fmtMoney(pagar.reduce((s, m) => s + Number(m.valor), 0))}`, ancora: 'aa-mensalidades' }] : []),
    ...porData([
      ...avisos.filter((v) => v.publico === 'associados' && recente(v.criado_em)).slice(0, 5).map((v) => ({ ...doAviso(v), ancora: 'aa-avisos' })),
      ...juridico.filter((p) => (p.status === 'agendado' && (!p.agendado_para || p.agendado_para >= agora)) || (p.status === 'realizado' && !!p.resposta && recente(p.criado_em)))
        .map((p) => ({ id: `jur:${p.id}:${p.status}:${p.agendado_para ?? ''}:${p.resposta ?? ''}`, titulo: p.status === 'agendado' ? 'Atendimento jurídico agendado' : 'O Jurídico respondeu', texto: p.status === 'agendado' && p.agendado_para ? `${p.assunto} · ${fmtDate(p.agendado_para)} às ${fmtTime(p.agendado_para)}` : p.assunto, quando: p.criado_em, ancora: 'aa-juridico' })),
      ...sugestoes.filter((s) => s.resposta && recente(s.respondido_em ?? s.criado_em))
        .map((s) => ({ id: 'sug:' + s.id, titulo: 'A diretoria respondeu sua mensagem', texto: s.resposta!, quando: s.respondido_em ?? s.criado_em, ancora: 'aa-sugestoes' })),
    ]),
  ];
}

const CHAVE = 'aspra-avisos-vistos:';
const memoria = new Map<string, string[]>(); // simulação e navegador sem armazenamento
function lerVistos(dono: string): string[] {
  if (memoria.has(dono)) return memoria.get(dono)!;
  if (SIMULACAO) return [];
  try { const l = JSON.parse(localStorage.getItem(CHAVE + dono) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; }
}
function gravarVistos(dono: string, ids: string[]) {
  const l = ids.slice(-200);
  memoria.set(dono, l);
  if (!SIMULACAO) try { localStorage.setItem(CHAVE + dono, JSON.stringify(l)); } catch { /* fica só na memória */ }
}

const TABELAS: Tabela[] = ['tramites', 'filiacoes', 'contatos_site', 'noticias', 'juridico_pedidos', 'sugestoes', 'aprovacoes_midia', 'despesas', 'sugestoes_midia', 'fass_cautelas', 'avisos', 'agenda_setorial', 'mensalidades'];
const INTERVALO = 5 * 60 * 1000;

export interface Sino { itens: ItemSino[]; total: number; ehNovo: (i: ItemSino) => boolean; marcarVistos: () => void }
export function useSino(dono: string, itens: ItemSino[]): Sino {
  const [, redesenhar] = useState(0);
  const vistos = new Set(lerVistos(dono));
  const ehNovo = (i: ItemSino) => i.n == null && !vistos.has(i.id);
  const total = itens.reduce((s, i) => s + (i.n ?? (ehNovo(i) ? 1 : 0)), 0);
  // Número no ícone do app, onde o aparelho permitir.
  useEffect(() => {
    if (!SIMULACAO && !verComoAtivo()) mostrarNoIcone(total);
  }, [total]);
  // Ao voltar para o app depois de um tempo, confere se chegou algo.
  useEffect(() => {
    let ultima = Date.now();
    const fn = () => {
      if (document.visibilityState !== 'visible' || Date.now() - ultima < INTERVALO) return;
      ultima = Date.now();
      TABELAS.forEach(emit);
    };
    document.addEventListener('visibilitychange', fn);
    return () => document.removeEventListener('visibilitychange', fn);
  }, []);
  const marcarVistos = () => {
    const novos = itens.filter(ehNovo).map((i) => i.id);
    if (!novos.length || verComoAtivo()) return;
    gravarVistos(dono, [...vistos, ...novos]);
    redesenhar((n) => n + 1);
  };
  return { itens, total, ehNovo, marcarVistos };
}

export function mostrarNoIcone(n: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  void (n ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => undefined);
}
