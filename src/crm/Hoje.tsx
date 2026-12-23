import { minhaVez, veTramites, type Tramite } from '../lib/tramites';
import { cuidaAlojamento, type Reserva } from '../lib/alojamento';
import { Accessibility, BedDouble, HandCoins, Lightbulb, Gavel, AlertCircle, Cake, CalendarDays, Inbox, Receipt, ShieldCheck, UserPlus, Wallet, UserCheck, CalendarClock } from 'lucide-react';
import type { ReactNode } from 'react';
import { diaLocal, fmtTime, isBirthdayToday, todayIso, waLink } from '../lib/format';
import { podeEditar, podeVer } from '../lib/auth';
import { aprovaDespesa, daAval, lancaDespesa, veFinancas, type Despesa } from '../lib/financas';
import { href } from '../lib/router';
import { faltaLancar, type DespesaMensal } from '../lib/caixa';
import { useTable } from '../lib/store';
import { atendeJuridico, noticiasParaAprovar, situacaoContato, type PedidoJuridico } from '../lib/atendimento';
import { cautelaVencida, cuidaFass, cuidaSugestoesMidia, eDiretor, type Cautela, type SugestaoMidia } from '../lib/pedidos';
import type { Associado, ContatoSite, EnvioMensagem, Evento, Filiacao, Noticia, UsuarioEquipe } from '../lib/types';
import { ultimoEnvio } from './Comunicacao';

type Comp = { id: string; autor_id: string; titulo: string; inicio: string; local?: string; visibilidade: string; destinatarios: string[]; cancelado: boolean };

/** Tela "Hoje": pendências e agenda do dia de quem está logado. Só busca o que a pessoa pode ver. */
export function Hoje({ u }: { u: UsuarioEquipe }) {
  const verAssoc = podeVer(u, 'associados') || podeVer(u, 'mensagens');
  const { rows: assoc } = useTable<Associado>('associados', verAssoc);
  const { rows: tramites } = useTable<Tramite>('tramites', veTramites(u));
  const { rows: filiacoes } = useTable<Filiacao>('filiacoes', podeVer(u, 'filiacoes'));
  const { rows: contatos } = useTable<ContatoSite>('contatos_site');
  const { rows: despesas, loading: lendoDesp } = useTable<Despesa>('despesas', veFinancas(u) || eDiretor(u));
  const { rows: sugMidia } = useTable<SugestaoMidia>('sugestoes_midia', cuidaSugestoesMidia(u));
  const { rows: cautelas } = useTable<Cautela>('fass_cautelas', cuidaFass(u));
  const { rows: reservas } = useTable<Reserva>('alojamento_reservas', cuidaAlojamento(u));
  const aprovaMidia = u.admin || ['presidencia', 'secretaria'].includes(u.setor);
  const { rows: midias } = useTable<{ status: string }>('aprovacoes_midia', aprovaMidia);
  const { rows: eventos } = useTable<Evento>('eventos', podeVer(u, 'agenda'));
  const { rows: minhas } = useTable<Comp>('agenda_setorial');
  const hoje = todayIso();
  const niver = assoc.filter((a) => isBirthdayToday(a.nascimento) && a.situacao !== 'falecido');
  const { rows: envios } = useTable<EnvioMensagem>('mensagens_envios', podeVer(u, 'mensagens'));
  const atrasados = assoc.filter((a) => a.situacao === 'inadimplente' && !ultimoEnvio(envios, a.id, 'cobranca'));
  const filPend = filiacoes.filter((f) => f.status === 'recebida');
  const { rows: noticias } = useTable<Noticia>('noticias', podeEditar(u, 'noticias'));
  const { rows: pedidosJur } = useTable<PedidoJuridico>('juridico_pedidos', atendeJuridico(u));
  const naoLidas = contatos.filter((c) => situacaoContato(c) === 'nova');
  const despAprovar = aprovaDespesa(u) ? despesas.filter((d) => d.status === 'aguardando') : [];
  const despCorrigir = lancaDespesa(u) && !aprovaDespesa(u) ? despesas.filter((d) => d.status === 'recusada') : [];
  const despVencidas = aprovaDespesa(u) ? despesas.filter((d) => d.status === 'aprovada' && d.vencimento && d.vencimento <= hoje) : [];
  const { rows: mensais } = useTable<DespesaMensal>('despesas_mensais', lancaDespesa(u));
  const mensaisFaltam = lancaDespesa(u) && !lendoDesp ? faltaLancar(mensais, hoje.slice(0, 7), despesas).length : 0;
  const agenda = [
    ...eventos.filter((e) => diaLocal(e.inicio) === hoje).map((e) => ({ id: 'e' + e.id, titulo: e.titulo, inicio: e.inicio, local: e.local })),
    ...minhas.filter((c) => !c.cancelado && diaLocal(c.inicio) === hoje && (c.autor_id === u.id || c.visibilidade === 'diretoria' || c.destinatarios?.includes(u.id))).map((c) => ({ id: 'c' + c.id, titulo: c.titulo, inicio: c.inicio, local: c.local })),
  ].sort((a, b) => a.inicio.localeCompare(b.inicio));

  const cards: { ic: ReactNode; n: number; titulo: string; link: string; alerta?: boolean }[] = [];
  if (veTramites(u)) { const n = tramites.filter((t) => minhaVez(t, u)).length; cards.push({ ic: <UserCheck size={20} />, n, titulo: 'Inclusões e desfiliações para você', link: '/painel/tramites', alerta: n > 0 }); }
  if (podeVer(u, 'filiacoes')) cards.push({ ic: <UserPlus size={20} />, n: filPend.length, titulo: 'Filiações para aprovar', link: '/painel/filiacoes', alerta: filPend.length > 0 });
  if (podeVer(u, 'mensagens')) cards.push({ ic: <Wallet size={20} />, n: atrasados.length, titulo: 'Mensalidades para cobrar', link: '/painel/mensagens', alerta: atrasados.length > 0 });
  if (podeVer(u, 'contatos')) cards.push({ ic: <Inbox size={20} />, n: naoLidas.length, titulo: 'Fale conosco sem resposta', link: '/painel/contatos', alerta: naoLidas.length > 0 });
  { const n = contatos.filter((c) => c.encaminhada_para === u.id && situacaoContato(c) === 'encaminhada').length; if (n) cards.push({ ic: <Inbox size={20} />, n, titulo: 'Mensagens encaminhadas a você', link: '/painel/contatos', alerta: true }); }
  { const n = noticiasParaAprovar(u, noticias).length; if (n) cards.push({ ic: <ShieldCheck size={20} />, n, titulo: 'Notícias para aprovar', link: '/painel/noticias', alerta: true }); }
  if (atendeJuridico(u)) { const n = pedidosJur.filter((p) => p.status === 'solicitado').length; cards.push({ ic: <Gavel size={20} />, n, titulo: 'Pedidos de atendimento jurídico', link: '/painel/atendimentos', alerta: n > 0 }); }
  if (aprovaMidia) { const n = midias.filter((m) => m.status === 'aguardando').length; cards.push({ ic: <ShieldCheck size={20} />, n, titulo: 'Mídias para aprovar', link: '/painel/aprovacoes', alerta: n > 0 }); }
  if (daAval(u) && !aprovaDespesa(u)) cards.push({ ic: <Receipt size={20} />, n: despesas.filter((d) => d.aval_status === 'pendente').length, titulo: 'Despesas aguardando seu aval', link: '/painel/despesas', alerta: despesas.some((d) => d.aval_status === 'pendente') });
  if (aprovaDespesa(u)) cards.push({ ic: <Receipt size={20} />, n: despAprovar.length, titulo: 'Despesas para aprovar', link: '/painel/despesas', alerta: despAprovar.length > 0 });
  if (aprovaDespesa(u)) cards.push({ ic: <AlertCircle size={20} />, n: despVencidas.length, titulo: 'Contas vencendo ou vencidas', link: '/painel/despesas', alerta: despVencidas.length > 0 });
  if (mensaisFaltam) cards.push({ ic: <CalendarClock size={20} />, n: mensaisFaltam, titulo: 'Despesas mensais para lançar', link: '/painel/despesas-mensais', alerta: true });
  if (despCorrigir.length) cards.push({ ic: <Receipt size={20} />, n: despCorrigir.length, titulo: 'Despesas recusadas para corrigir', link: '/painel/despesas', alerta: true });
  { const n = despesas.filter((d) => d.solicitante_id === u.id && d.status === 'recusada').length; if (n) cards.push({ ic: <HandCoins size={20} />, n, titulo: 'Pedidos seus recusados para corrigir', link: '/painel/meus-pedidos', alerta: true }); }
  { const n = sugMidia.filter((s) => s.status === 'nova').length; if (n) cards.push({ ic: <Lightbulb size={20} />, n, titulo: 'Sugestões de mídia novas', link: '/painel/sugestoes-midia', alerta: true }); }
  if (cuidaFass(u)) { const n = cautelas.filter(cautelaVencida).length; cards.push({ ic: <Accessibility size={20} />, n, titulo: 'Materiais com devolução vencida', link: '/painel/materiais-fass', alerta: n > 0 }); }
  { const n = reservas.filter((r) => r.status === 'solicitada').length; if (n) cards.push({ ic: <BedDouble size={20} />, n, titulo: 'Pedidos de alojamento', link: '/painel/alojamento', alerta: true }); }

  const dataExtenso = new Date(hoje + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  if (!cards.length && !agenda.length && !niver.length) return null;
  return (
    <section className="hoje" aria-label="Hoje">
      <div className="hoje-topo"><h2>Hoje</h2><span className="muted">{dataExtenso[0].toUpperCase() + dataExtenso.slice(1)}</span></div>
      {cards.length > 0 && (
        <div className="hoje-cards">
          {cards.map((c) => (
            <a key={c.titulo} href={href(c.link)} className={'hoje-card' + (c.alerta ? ' alerta' : '')}>
              <span className="hoje-ic">{c.ic}</span>
              <b>{c.n}</b>
              <small>{c.titulo}</small>
            </a>
          ))}
        </div>
      )}
      <div className="hoje-listas">
        <div className="bloco hoje-bloco">
          <h3><CalendarDays size={16} /> Agenda do dia</h3>
          {agenda.length ? agenda.map((a) => <div key={a.id} className="hoje-item"><b className="hoje-hora">{fmtTime(a.inicio)}</b><span>{a.titulo}{a.local ? <small className="muted"> · {a.local}</small> : null}</span></div>) : <p className="muted peq-txt">Nada marcado para hoje.</p>}
        </div>
        {verAssoc && podeVer(u, 'mensagens') && (
          <div className="bloco hoje-bloco">
            <h3><Cake size={16} /> Aniversariantes ({niver.length})</h3>
            {niver.length ? niver.slice(0, 6).map((a) => (
              <div key={a.id} className="hoje-item">
                <span>{a.graduacao} {a.nome_guerra || a.nome.split(' ')[0]}</span>
                {a.telefone ? <a className="btn peq" href={waLink(a.telefone, `Olá, ${a.nome_guerra || a.nome.split(' ')[0]}! 🎉 A ASPRA-MS deseja a você um feliz aniversário!`)} target="_blank" rel="noreferrer">Parabéns</a> : <small className="muted">sem celular</small>}
              </div>
            )) : <p className="muted peq-txt">Nenhum aniversariante hoje.</p>}
            {niver.length > 6 && <a className="btn link peq" href={href('/painel/mensagens')}>Ver todos</a>}
          </div>
        )}
      </div>
    </section>
  );
}
