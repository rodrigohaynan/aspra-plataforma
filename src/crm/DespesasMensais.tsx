import { useState } from 'react';
import { CalendarClock, Pencil, Plus, Send } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { errMsg, fmtDate, fmtMoney, todayIso } from '../lib/format';
import { atualizar, inserirVarios, save, useTable } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';
import { FORMAS_PAGAMENTO, PLANO_DESPESAS, STATUS_DESPESA, aprovaDespesa, grupoDaCategoria, lancaDespesa, type Despesa, type Fornecedor } from '../lib/financas';
import { faltaLancar, lancamentoDoMes, valeNoMes, vencimentoMensal, type DespesaMensal } from '../lib/caixa';

const mesLabel = (m: string) => new Date(m + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
/** Atalhos com as contas mais comuns: só nome e categoria, nunca valores. */
const COMUNS: [string, string, boolean][] = [
  ['Água e esgoto da sede', 'Água e esgoto', true], ['Energia elétrica da sede', 'Energia elétrica', true], ['Internet e telefone', 'Telefone e internet', false],
  ['Salários', 'Salários', false], ['Encargos sobre a folha', 'Encargos (INSS, FGTS, IRRF)', true], ['Insumos de limpeza e copa', 'Limpeza e copa', true],
  ['Material de escritório', 'Material de escritório', true], ['Aluguel', 'Aluguel', false], ['Honorários contábeis', 'Contabilidade', false],
];

export function DespesasMensais({ u, despesas, carregando, fornecedores }: { u: UsuarioEquipe; despesas: Despesa[]; carregando: boolean; fornecedores: Fornecedor[] }) {
  const { rows: mensais, loading: lendo, error } = useTable<DespesaMensal>('despesas_mensais');
  const loading = lendo || carregando;
  const [mes, setMes] = useState(todayIso().slice(0, 7));
  const [edit, setEdit] = useState<Partial<DespesaMensal> | null>(null);
  const [lancar, setLancar] = useState<DespesaMensal[] | null>(null);
  const [encerradas, setEncerradas] = useState(false);
  const pode = lancaDespesa(u);
  const doMes = mensais.filter((c) => valeNoMes(c, mes));
  const faltam = faltaLancar(mensais, mes, despesas);
  const valorDe = (c: DespesaMensal) => Number(lancamentoDoMes(c, mes, despesas)?.valor ?? c.valor);
  const total = (l: DespesaMensal[]) => l.reduce((a, c) => a + valorDe(c), 0);
  const lancadas = doMes.filter((c) => { const d = lancamentoDoMes(c, mes, despesas); return d && d.status !== 'cancelada'; });
  const pagas = lancadas.filter((c) => lancamentoDoMes(c, mes, despesas)!.status === 'paga');
  const lista = (encerradas ? mensais.filter((c) => !valeNoMes(c, mes)) : doMes).sort((a, b) => vencimentoMensal(a, mes).localeCompare(vencimentoMensal(b, mes)) || a.descricao.localeCompare(b.descricao));
  const nova = (v: Partial<DespesaMensal> = {}) => setEdit({ descricao: '', categoria: 'Outros', variavel: false, vence_mes_seguinte: false, inicio: mes, ativo: true, ...v });
  const usadas = new Set(mensais.map((c) => c.categoria));
  const sugestoes = COMUNS.filter(([, cat]) => !usadas.has(cat));
  return (
    <>
      <div className="desp-topo">
        <Campo label="Mês"><input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} /></Campo>
        <span style={{ flex: 1 }} />
        {pode && <button className="btn" onClick={() => nova()}><Plus size={16} /> Cadastrar conta mensal</button>}
        {pode && !loading && faltam.length > 0 && <button className="btn primario" onClick={() => setLancar(faltam)}><Send size={16} /> Lançar o mês ({faltam.length})</button>}
      </div>
      {error && <p className="erro" role="alert">Não foi possível carregar as despesas mensais. {error}</p>}
      <div className="grade desp-kpis">
        {([['Previsto no mês', total(doMes), `${doMes.length} conta(s)`], ['Já lançadas', total(lancadas), `${lancadas.length} conta(s)`], ['Falta lançar', total(faltam), `${faltam.length} conta(s)`], ['Pagas', total(pagas), `${pagas.length} conta(s)`]] as const).map(([t, v, s]) => (
          <div className="kpi desp-kpi sem-clique" key={t}><small>{t}</small><b>{loading ? '—' : fmtMoney(v)}</b><span>{s}</span></div>
        ))}
      </div>
      {pode && !loading && !error && !encerradas && sugestoes.length > 0 && (
        <div className="bloco mensal-comuns">
          <small className="muted">Contas comuns para cadastrar. Você informa o valor e o vencimento.</small>
          <div>{sugestoes.map(([descricao, categoria, variavel]) => <button key={descricao} type="button" className="btn peq" onClick={() => nova({ descricao, categoria, variavel })}><Plus size={13} /> {descricao}</button>)}</div>
        </div>
      )}
      <div className="bloco desp-bloco">
        {loading ? <p className="muted">Carregando…</p> : !lista.length ? <p className="muted">{encerradas ? 'Nenhuma conta fora deste mês.' : `Nenhuma conta mensal em ${mesLabel(mes)}.`}</p> : (
          <div className="desp-lista">
            {lista.map((c) => {
              const d = encerradas ? undefined : lancamentoDoMes(c, mes, despesas);
              const aberta = !encerradas && (!d || d.status === 'cancelada');
              const forn = fornecedores.find((f) => f.id === c.fornecedor_id);
              return (
                <article key={c.id} className="desp-item">
                  <button type="button" className="desp-info" onClick={() => setEdit(c)}>
                    <span className="desp-linha1"><b>{c.descricao}</b><span className="desp-valor">{fmtMoney(Number(d?.valor ?? c.valor))}</span></span>
                    <span className="desp-linha2">
                      {encerradas ? <span className="tag">{c.ativo ? 'Fora deste mês' : 'Encerrada'}</span> : d ? <span className={'tag ' + STATUS_DESPESA[d.status].cor}>{STATUS_DESPESA[d.status].nome}</span> : <span className="tag laranja">Falta lançar</span>}
                      <span>{c.categoria}</span>{forn && <span>· {forn.nome}</span>}
                    </span>
                    <small className="muted desp-linha3">Vence em {fmtDate(d?.vencimento || vencimentoMensal(c, mes))}{c.variavel ? ' · valor muda todo mês' : ' · valor fixo'}{c.fim ? ` · até ${mesLabel(c.fim.slice(0, 7))}` : ''}</small>
                  </button>
                  {pode && <div className="desp-acoes">
                    {aberta && <button className="btn peq primario" onClick={() => setLancar([c])}><Send size={14} /> Lançar</button>}
                    <button className="btn peq" onClick={() => setEdit(c)}><Pencil size={14} /> Editar</button>
                  </div>}
                </article>
              );
            })}
          </div>
        )}
      </div>
      <label className="check peq-txt" style={{ marginTop: 12 }}><input type="checkbox" checked={encerradas} onChange={(e) => setEncerradas(e.target.checked)} /> Ver contas encerradas ou fora deste mês</label>
      <p className="muted peq-txt">Cada conta lançada vai para a aprovação do Financeiro na aba Despesas. As que ainda não foram lançadas já entram no Caixa futuro.</p>
      {edit && <MensalForm key={edit.id || 'nova'} u={u} inicial={edit} fornecedores={fornecedores} onClose={() => setEdit(null)} />}
      {lancar && <LancarMes u={u} mes={mes} contas={lancar} onClose={() => setLancar(null)} />}
    </>
  );
}

function LancarMes({ u, mes, contas, onClose }: { u: UsuarioEquipe; mes: string; contas: DespesaMensal[]; onClose: () => void }) {
  const [linhas, setLinhas] = useState(() => contas.map((c) => ({ c, valor: c.variavel ? '' : String(c.valor), venc: vencimentoMensal(c, mes), doc: '' })));
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const up = (i: number, v: Partial<(typeof linhas)[number]>) => setLinhas((l) => l.map((x, k) => (k === i ? { ...x, ...v } : x)));
  const prontas = linhas.filter((l) => l.valor.trim() !== '');
  const total = prontas.reduce((a, l) => a + (Number(l.valor) || 0), 0);
  const salvar = async () => {
    if (busy) return;
    setErro('');
    const ruim = prontas.find((l) => !(Number(l.valor) > 0) || !l.venc);
    if (ruim) return setErro(`Confira o valor e o vencimento de "${ruim.c.descricao}".`);
    setBusy(true);
    try {
      await inserirVarios('despesas', prontas.map(({ c, valor, venc, doc }) => ({
        mensal_id: c.id, tipo: 'despesa', descricao: c.descricao, categoria: c.categoria, grupo: c.grupo, fornecedor_id: c.fornecedor_id || null,
        valor: Math.round(Number(valor) * 100) / 100, competencia: mes + '-01', vencimento: venc, forma_pagamento: c.forma_pagamento || null, documento_ref: doc.trim() || null,
        setor_solicitante: u.setor, status: 'aguardando', solicitado_por: u.nome, solicitado_em: new Date().toISOString(),
      })), u.nome);
      flash(aprovaDespesa(u) ? `${prontas.length} despesa(s) lançada(s). Falta aprovar na aba Despesas.` : `${prontas.length} despesa(s) enviada(s) ao Financeiro para aprovação.`);
      onClose();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo={`Lançar despesas de ${mesLabel(mes)}`} largo onClose={() => !busy && onClose()} base={<>
      <b style={{ marginRight: 'auto' }}>{fmtMoney(total)}</b>
      <button className="btn" onClick={onClose} disabled={busy}>Voltar</button>
      <button className="btn primario" onClick={salvar} disabled={busy || !prontas.length}>{busy ? 'Lançando…' : `Lançar ${prontas.length} de ${linhas.length}`}</button>
    </>}>
      <p className="muted peq-txt" style={{ marginTop: 0 }}>Confira com a conta em mãos. O que ficar sem valor não é lançado agora.</p>
      <div className="mensal-lancar">
        {linhas.map((l, i) => (
          <fieldset key={l.c.id} disabled={busy}>
            <legend>{l.c.descricao}</legend>
            <Campo label="Valor (R$)"><input type="number" inputMode="decimal" min="0.01" step="0.01" value={l.valor} placeholder={`prev. ${Number(l.c.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} onChange={(e) => up(i, { valor: e.target.value })} /></Campo>
            <Campo label="Vencimento"><input type="date" value={l.venc} onChange={(e) => up(i, { venc: e.target.value })} /></Campo>
            <Campo label="Nota / boleto"><input maxLength={120} value={l.doc} onChange={(e) => up(i, { doc: e.target.value })} /></Campo>
          </fieldset>
        ))}
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function MensalForm({ u, inicial, fornecedores, onClose }: { u: UsuarioEquipe; inicial: Partial<DespesaMensal>; fornecedores: Fornecedor[]; onClose: () => void }) {
  const [f, setF] = useState<Partial<DespesaMensal>>({ ...inicial, inicio: (inicial.inicio || todayIso()).slice(0, 7), fim: inicial.fim?.slice(0, 7) ?? '' });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const pode = lancaDespesa(u);
  const up = (v: Partial<DespesaMensal>) => setF((x) => ({ ...x, ...v }));
  const salvar = async (ativo = f.ativo !== false) => {
    if (busy || !pode) return;
    setErro('');
    const valor = Number(f.valor); const dia = Number(f.dia_vencimento);
    if ((f.descricao ?? '').trim().length < 3) return setErro('Descreva a conta.');
    if (!(valor > 0)) return setErro('Informe o valor previsto por mês.');
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return setErro('Informe o dia do vencimento, de 1 a 31.');
    if (!f.inicio) return setErro('Informe a partir de qual mês a conta vale.');
    if (f.fim && f.fim < f.inicio) return setErro('O último mês não pode ser antes do primeiro.');
    setBusy(true);
    const dados = {
      descricao: f.descricao!.trim(), categoria: f.categoria || 'Outros', grupo: grupoDaCategoria(f.categoria || 'Outros'), fornecedor_id: f.fornecedor_id || null,
      valor: Math.round(valor * 100) / 100, variavel: !!f.variavel, dia_vencimento: dia, vence_mes_seguinte: !!f.vence_mes_seguinte, forma_pagamento: f.forma_pagamento || null,
      inicio: f.inicio + '-01', fim: f.fim ? f.fim + '-01' : null, ativo, observacao: f.observacao?.trim() || null,
    };
    try {
      if (f.id) await atualizar('despesas_mensais', f.id, dados); else await save('despesas_mensais', dados, u.nome);
      flash(!ativo && f.ativo !== false ? 'Conta encerrada. O que já foi lançado continua no histórico.' : 'Conta mensal salva.');
      onClose();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo={f.id ? 'Conta mensal' : 'Cadastrar conta mensal'} largo onClose={() => !busy && onClose()} base={<>
      {pode && f.id && (f.ativo !== false
        ? <button className="btn perigo" style={{ marginRight: 'auto' }} disabled={busy} onClick={() => confirm('Encerrar esta conta mensal? Ela sai dos próximos meses e da previsão.') && salvar(false)}>Encerrar conta</button>
        : <button className="btn" style={{ marginRight: 'auto' }} disabled={busy} onClick={() => salvar(true)}>Reativar</button>)}
      <button className="btn" onClick={onClose} disabled={busy}>Fechar</button>
      {pode && <button className="btn primario" disabled={busy} onClick={() => salvar()}>{busy ? 'Salvando…' : 'Salvar'}</button>}
    </>}>
      <fieldset className="grade" disabled={!pode || busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <Campo label="Descrição *"><input maxLength={240} value={f.descricao || ''} placeholder="Ex.: Energia elétrica da sede" onChange={(e) => up({ descricao: e.target.value })} /></Campo>
        <div className="grade g2">
          <Campo label="Categoria"><select value={f.categoria} onChange={(e) => up({ categoria: e.target.value })}>{PLANO_DESPESAS.map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.categorias.map((c) => <option key={c}>{c}</option>)}</optgroup>)}</select></Campo>
          <Campo label="Fornecedor, prestador ou funcionário"><select value={f.fornecedor_id || ''} onChange={(e) => up({ fornecedor_id: e.target.value || null })}><option value="">Não informado</option>{fornecedores.filter((x) => x.ativo || x.id === f.fornecedor_id).sort((a, b) => a.nome.localeCompare(b.nome)).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
        </div>
        <div className="grade g3 desp-g3">
          <Campo label="Valor previsto (R$) *"><input type="number" inputMode="decimal" min="0.01" step="0.01" value={f.valor ?? ''} onChange={(e) => up({ valor: e.target.value === '' ? undefined : Number(e.target.value) })} /></Campo>
          <Campo label="Dia do vencimento *"><input type="number" inputMode="numeric" min="1" max="31" value={f.dia_vencimento ?? ''} onChange={(e) => up({ dia_vencimento: e.target.value === '' ? undefined : Number(e.target.value) })} /></Campo>
          <Campo label="Forma de pagamento"><select value={f.forma_pagamento || ''} onChange={(e) => up({ forma_pagamento: e.target.value })}><option value="">—</option>{FORMAS_PAGAMENTO.map((x) => <option key={x}>{x}</option>)}</select></Campo>
        </div>
        <label className="check"><input type="checkbox" checked={!!f.variavel} onChange={(e) => up({ variavel: e.target.checked })} /> O valor muda todo mês, como água e luz</label>
        <label className="check"><input type="checkbox" checked={!!f.vence_mes_seguinte} onChange={(e) => up({ vence_mes_seguinte: e.target.checked })} /> Vence no mês seguinte, como salário pago no começo do outro mês</label>
        <div className="grade g2">
          <Campo label="Primeiro mês *"><input type="month" value={f.inicio || ''} onChange={(e) => up({ inicio: e.target.value })} /></Campo>
          <Campo label="Último mês" dica="Deixe vazio se não tem data para acabar."><input type="month" value={f.fim || ''} onChange={(e) => up({ fim: e.target.value })} /></Campo>
        </div>
        <Campo label="Observação"><textarea rows={2} maxLength={1000} value={f.observacao || ''} onChange={(e) => up({ observacao: e.target.value })} /></Campo>
      </fieldset>
      {f.id && pode && <p className="muted peq-txt"><CalendarClock size={13} /> Mudar o valor aqui vale para os meses que ainda não foram lançados.</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}
