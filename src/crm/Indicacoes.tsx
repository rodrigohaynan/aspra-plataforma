import { useState } from 'react';
import { Award, Check, Undo2 } from 'lucide-react';
import { flash } from '../components/ui';
import { errMsg, fmtDate, fmtMoney, todayIso } from '../lib/format';
import { atualizar, useTable } from '../lib/store';
import { pagaBonificacao, veTramites, type Tramite } from '../lib/tramites';
import type { UsuarioEquipe } from '../lib/types';

/** Inclusões com "indicado por": o Financeiro acompanha e registra a bonificação de cada diretor. */
export function Indicacoes({ u }: { u: UsuarioEquipe }) {
  const { rows } = useTable<Tramite>('tramites', veTramites(u));
  const [mes, setMes] = useState(todayIso().slice(0, 7));
  const [aberto, setAberto] = useState(false);
  const pode = pagaBonificacao(u);
  if (!veTramites(u)) return null;
  const doMes = rows.filter((t) => t.tipo === 'inclusao' && t.indicado_por && t.etapa !== 'cancelado' && t.criado_em.slice(0, 7) === mes);
  const pendentesTotal = rows.filter((t) => t.tipo === 'inclusao' && t.indicado_por && t.etapa !== 'cancelado' && !t.bonificacao_paga_em).length;
  const grupos = new Map<string, Tramite[]>();
  for (const t of doMes) grupos.set(t.indicado_por!, [...(grupos.get(t.indicado_por!) ?? []), t]);
  const marcar = async (t: Tramite, pagar: boolean) => {
    let valor: number | null = t.bonificacao_valor ?? null;
    if (pagar) {
      const v = prompt(`Valor da bonificação para ${t.indicado_por} (indicação de ${t.associado_nome}). Deixe em branco se não quiser registrar valor.`, valor ? String(valor) : '');
      if (v === null) return;
      valor = v.trim() ? Number(v.replace(/\./g, '').replace(',', '.')) : null;
      if (valor !== null && !(valor >= 0)) return flash('Valor inválido.', true);
    } else if (!confirm('Desfazer o registro de bonificação paga?')) return;
    try {
      await atualizar('tramites', t.id, pagar ? { bonificacao_paga_em: new Date().toISOString(), bonificacao_valor: valor, bonificacao_por: u.nome } : { bonificacao_paga_em: null, bonificacao_valor: null, bonificacao_por: null });
      flash(pagar ? 'Bonificação registrada.' : 'Registro desfeito.');
    } catch (e) { flash(errMsg(e), true); }
  };
  return (
    <div className="bloco">
      <div className="linha" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center' }}><Award size={18} /> Indicações (bonificação)</h2>
          <small className="muted">{pendentesTotal ? `${pendentesTotal} indicação(ões) com bonificação a registrar` : 'Nenhuma bonificação pendente'}</small>
        </div>
        <button className="btn peq" onClick={() => setAberto(!aberto)}>{aberto ? 'Fechar' : 'Ver'}</button>
      </div>
      {aberto && (
        <div className="grade" style={{ marginTop: 12 }}>
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} style={{ maxWidth: 200 }} />
          {!grupos.size ? <p className="muted peq-txt">Nenhum sócio indicado por diretor neste mês.</p> : [...grupos].sort((a, b) => b[1].length - a[1].length).map(([dir, lista]) => (
            <div key={dir} className="bloco" style={{ padding: 12 }}>
              <b>{dir}</b> <small className="muted">· {lista.length} indicação(ões){lista.some((t) => t.bonificacao_valor) ? ' · pago ' + fmtMoney(lista.reduce((s, t) => s + Number(t.bonificacao_valor || 0), 0)) : ''}</small>
              <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                {lista.map((t) => (
                  <li key={t.id} style={{ marginBottom: 6 }}>
                    {t.associado_nome} <small className="muted">· incluído em {fmtDate(t.criado_em)}{t.financeiro_em ? ' · no Econsig' : ' · Econsig pendente'}</small>
                    <div className="linha" style={{ gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                      {t.bonificacao_paga_em ? <><span className="tag verde">Bonificação paga {fmtDate(t.bonificacao_paga_em)}{t.bonificacao_valor ? ' · ' + fmtMoney(Number(t.bonificacao_valor)) : ''}</span>{pode && <button className="btn peq" onClick={() => marcar(t, false)}><Undo2 size={13} /> Desfazer</button>}</>
                        : pode ? <button className="btn peq primario" onClick={() => marcar(t, true)}><Check size={13} /> Registrar bonificação paga</button> : <span className="tag laranja">Bonificação pendente</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
