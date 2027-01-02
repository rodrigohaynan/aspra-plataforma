import { useEffect, useState } from 'react';
import { FileUp, Plus, RotateCcw } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { PLANO_DESPESAS, STATUS_DESPESA, grupoDaCategoria, type Despesa } from '../lib/financas';
import { errMsg, fmtDate, fmtMoney, todayIso } from '../lib/format';
import { enviarPedido, produtosJaLancados, type ProdutoLancado } from '../lib/pedidos';
import { atualizar, uploadComprovante, useTable } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';
import { VerComprovante } from './Comprovante';
import { Barra } from './Layout';

const NOVO: Partial<Despesa> = { tipo: 'compra', categoria: 'Material de escritório' };
const copia = (d: Despesa): Partial<Despesa> => ({ tipo: 'compra', descricao: d.descricao, categoria: d.categoria, valor: d.valor, justificativa: d.justificativa });

/** Pedidos de despesa e reembolso do próprio diretor. Caem na fila de despesas do Financeiro. */
export function MeusPedidos({ u }: { u: UsuarioEquipe }) {
  const { rows, loading, error } = useTable<Despesa>('despesas');
  const [edit, setEdit] = useState<Partial<Despesa> | null>(null);
  const lista = rows.filter((d) => d.solicitante_id === u.id).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  const cancelar = async (d: Despesa) => {
    if (!confirm(`Cancelar o pedido "${d.descricao}"?`)) return;
    try { await atualizar('despesas', d.id, { status: 'cancelada' }); flash('Pedido cancelado.'); } catch (e) { flash(errMsg(e), true); }
  };
  const ultimoPix = lista.find((d) => d.chave_pix)?.chave_pix ?? '';
  return (
    <>
      <Barra titulo="Meus pedidos ao Financeiro" sub="Peça uma despesa ou um reembolso e acompanhe a resposta do Financeiro.">
        <button className="btn primario" onClick={() => setEdit({ ...NOVO })}><Plus size={16} /> Pedir despesa</button>
        <button className="btn" onClick={() => setEdit({ ...NOVO, tipo: 'reembolso', gasto_em: todayIso(), chave_pix: ultimoPix })}><RotateCcw size={16} /> Pedir reembolso</button>
      </Barra>
      <div className="bloco">
        {error ? <p className="erro">{error}</p> : loading ? <Vazio>Carregando…</Vazio> : !lista.length ? <Vazio>Você ainda não fez nenhum pedido.</Vazio> : (
          <ul className="aa-lista">
            {lista.map((d) => {
              const aberto = d.status === 'aguardando' || d.status === 'recusada';
              return (
                <li key={d.id}>
                  <span><b>{d.descricao}</b><small className="muted">{d.tipo === 'reembolso' ? 'Reembolso' : 'Despesa'} · {fmtMoney(Number(d.valor))} · pedido em {fmtDate(d.criado_em)}{d.status === 'paga' ? ` · pago em ${fmtDate(d.pago_em ?? undefined)}` : ''}</small></span>
                  <span className="aa-lista-lado">
                    {d.aval_status === 'pendente' && <span className="tag laranja">Aguardando aval do Presidente</span>}
                    <span className={'tag ' + STATUS_DESPESA[d.status].cor}>{STATUS_DESPESA[d.status].nome}</span>
                  </span>
                  {d.status === 'recusada' && d.motivo_recusa && <p className="erro">Motivo: {d.motivo_recusa}</p>}
                  <span className="linha">
                    {aberto && <button className="btn peq" onClick={() => setEdit(d)}>{d.status === 'recusada' ? 'Corrigir e reenviar' : 'Editar'}</button>}
                    {d.tipo !== 'reembolso' && <button className="btn peq" onClick={() => setEdit(copia(d))}>Repetir pedido</button>}
                    {d.comprovante && <VerComprovante arquivo={d.comprovante} />}
                    {aberto && <button className="btn peq" onClick={() => cancelar(d)}>Cancelar pedido</button>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {edit && <PedidoForm u={u} inicial={edit} meus={lista} onClose={() => setEdit(null)} />}
    </>
  );
}

function PedidoForm({ u, inicial, meus, onClose }: { u: UsuarioEquipe; inicial: Partial<Despesa>; meus: Despesa[]; onClose: () => void }) {
  const [f, setF] = useState(inicial);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [produtos, setProdutos] = useState<ProdutoLancado[]>([]);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const reembolso = f.tipo === 'reembolso';
  const up = (v: Partial<Despesa>) => setF((x) => ({ ...x, ...v }));
  // a busca é um auxílio: sem ela o pedido continua funcionando
  useEffect(() => { if (!reembolso) produtosJaLancados().then(setProdutos).catch(() => undefined); }, [reembolso]);
  const anteriores = meus.filter((d) => d.tipo !== 'reembolso');
  const digitar = (descricao: string) => {
    const igual = produtos.find((p) => p.descricao.toLowerCase() === descricao.trim().toLowerCase());
    up({ descricao, ...(igual ? { categoria: igual.categoria } : {}) });
  };
  const salvar = async () => {
    if (busy) return;
    const valor = Math.round(Number(f.valor) * 100) / 100;
    if ((f.descricao ?? '').trim().length < 3) return setErro(reembolso ? 'Descreva o gasto.' : 'Diga o que você precisa.');
    if (!Number.isFinite(valor) || valor <= 0) return setErro('Informe um valor maior que zero.');
    if (!f.justificativa?.trim()) return setErro('Explique para que é.');
    if (reembolso && (!f.gasto_em || f.gasto_em > todayIso())) return setErro('Informe a data do gasto (não pode ser futura).');
    if (reembolso && !f.chave_pix?.trim()) return setErro('Informe a chave Pix para receber.');
    if (reembolso && !arquivo && !f.comprovante) return setErro('Anexe a nota ou o recibo.');
    setBusy(true); setErro('');
    try {
      const dados: Partial<Despesa> = {
        tipo: f.tipo, descricao: f.descricao!.trim(), categoria: f.categoria, grupo: grupoDaCategoria(f.categoria ?? 'Outros'), valor, justificativa: f.justificativa.trim(),
        competencia: (reembolso ? f.gasto_em! : todayIso()).slice(0, 7) + '-01', vencimento: reembolso ? null : f.vencimento || null,
        comprovante: arquivo ? await uploadComprovante(arquivo, u.id) : f.comprovante ?? null,
        ...(reembolso ? { gasto_em: f.gasto_em, chave_pix: f.chave_pix!.trim(), forma_pagamento: 'Pix' } : {}),
      };
      if (f.id) await atualizar('despesas', f.id, { ...dados, status: 'aguardando', motivo_recusa: null });
      else await enviarPedido(u, dados);
      flash(f.id ? 'Pedido atualizado.' : 'Pedido enviado ao Financeiro.');
      onClose();
    } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo={(f.id ? 'Editar ' : 'Pedir ') + (reembolso ? 'reembolso' : 'despesa')} onClose={() => !busy && onClose()} base={<>
      <button className="btn" disabled={busy} onClick={onClose}>Voltar</button>
      <button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Enviando…' : f.id ? 'Salvar e enviar' : 'Enviar ao Financeiro'}</button></>}>
      <div className="grade g2">
        {!f.id && !reembolso && anteriores.length > 0 && (
          <Campo label="Repetir um pedido anterior" className="col2">
            <select value="" onChange={(e) => { const d = anteriores.find((x) => x.id === e.target.value); if (d) setF(copia(d)); }}>
              <option value="">Escolher…</option>
              {anteriores.slice(0, 50).map((d) => <option key={d.id} value={d.id}>{d.descricao} · {fmtMoney(Number(d.valor))} · {fmtDate(d.criado_em)}</option>)}
            </select>
          </Campo>
        )}
        <Campo label={reembolso ? 'O que você pagou *' : 'Produto ou serviço *'} className="col2" dica={reembolso ? undefined : 'Ao digitar, aparecem os produtos que a associação já comprou.'}>
          <input maxLength={240} list={reembolso ? undefined : 'produtos-lancados'} placeholder={reembolso ? 'Ex.: Combustível da viagem a Dourados' : 'Ex.: 10 resmas de papel A4'} value={f.descricao ?? ''} onChange={(e) => digitar(e.target.value)} />
        </Campo>
        <datalist id="produtos-lancados">{produtos.map((p) => <option key={p.descricao} value={p.descricao}>{p.categoria}</option>)}</datalist>
        <Campo label={reembolso ? 'Valor pago (R$) *' : 'Valor estimado (R$) *'}><input type="number" inputMode="decimal" min="0.01" step="0.01" value={f.valor ?? ''} onChange={(e) => up({ valor: e.target.value === '' ? undefined : Number(e.target.value) })} /></Campo>
        {reembolso
          ? <Campo label="Data do gasto *"><input type="date" max={todayIso()} value={f.gasto_em ?? ''} onChange={(e) => up({ gasto_em: e.target.value })} /></Campo>
          : <Campo label="Preciso até"><input type="date" value={f.vencimento ?? ''} onChange={(e) => up({ vencimento: e.target.value })} /></Campo>}
        <Campo label="Categoria" className="col2">
          <select value={f.categoria} onChange={(e) => up({ categoria: e.target.value })}>
            {PLANO_DESPESAS.filter((g) => g.grupo !== 'Diretoria' && (g.grupo !== 'Pessoal' || reembolso)).map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.categorias.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>)}
          </select>
        </Campo>
        <Campo label="Para que é *" className="col2"><textarea rows={3} maxLength={1000} value={f.justificativa ?? ''} onChange={(e) => up({ justificativa: e.target.value })} /></Campo>
        {reembolso && <Campo label="Chave Pix para receber *" className="col2" dica="Só o Financeiro e quem acompanha as finanças veem."><input maxLength={120} value={f.chave_pix ?? ''} onChange={(e) => up({ chave_pix: e.target.value })} /></Campo>}
        <div className="col2 linha">
          <label className="btn peq"><FileUp size={14} /> {arquivo || f.comprovante ? 'Trocar arquivo' : reembolso ? 'Anexar nota ou recibo *' : 'Anexar orçamento'}<input type="file" accept="application/pdf,image/*" hidden disabled={busy} onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) setArquivo(x); }} /></label>
          <small className="muted">{arquivo?.name ?? (f.comprovante ? 'Arquivo já anexado' : 'PDF ou foto, até 5 MB')}</small>
        </div>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}
