import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Campo, flash } from '../components/ui';
import { errMsg, fmtDate } from '../lib/format';
import { atualizar } from '../lib/store';
import { aprovaDespesa, configFin, type ConfigFin } from '../lib/financas';
import type { UsuarioEquipe } from '../lib/types';

const ITENS: [keyof ConfigFin, string, string][] = [
  ['secretaria_ver', 'Ver a gestão financeira', 'Receitas, despesas, Econsig e relatórios (só leitura).'],
  ['secretaria_lancar', 'Lançar despesas e pedidos de compra', 'Ficam aguardando a sua aprovação.'],
  ['secretaria_fornecedores', 'Cadastrar fornecedores e prestadores', ''],
  ['secretaria_relatorios', 'Enviar relatórios contábeis', 'Balancetes e documentos da contabilidade.'],
];

/** Painel do Diretor Financeiro: o que a Secretaria pode fazer e quando pedir o aval do Presidente. */
export function DelegacaoFin({ u }: { u: UsuarioEquipe }) {
  const atual = configFin();
  const [f, setF] = useState<ConfigFin>(atual);
  const [aberto, setAberto] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!aberto) setF(configFin()); }, [aberto, atual]);
  if (!aprovaDespesa(u)) return null;
  const regra = f.aval_acima == null ? 'manual' : Number(f.aval_acima) === 0 ? 'todas' : 'acima';
  const salvar = async () => {
    if (regra === 'acima' && !(Number(f.aval_acima) > 0)) return flash('Informe o valor a partir do qual o aval é obrigatório.', true);
    setBusy(true);
    try {
      await atualizar('financeiro_config', 1, { secretaria_ver: f.secretaria_ver, secretaria_lancar: f.secretaria_lancar, secretaria_fornecedores: f.secretaria_fornecedores, secretaria_relatorios: f.secretaria_relatorios, aval_acima: f.aval_acima });
      flash('Delegação salva.');
      setAberto(false);
    } catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  const resumo = [
    ITENS.filter(([k]) => atual[k]).length ? `Secretaria: ${ITENS.filter(([k]) => atual[k]).map(([, t]) => t.toLowerCase()).join(', ')}` : 'Secretaria sem acesso ao financeiro',
    atual.aval_acima == null ? 'aval do Presidente quando você pedir' : Number(atual.aval_acima) === 0 ? 'aval do Presidente em toda despesa' : `aval do Presidente acima de R$ ${Number(atual.aval_acima).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
  ].join(' · ');
  return (
    <div className="bloco fin-delegacao">
      <div className="linha" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center' }}><ShieldCheck size={18} /> Delegação e aval</h2>
          <small className="muted">{resumo}{atual.atualizado_em ? ` · alterado por ${atual.atualizado_por ?? '—'} em ${fmtDate(atual.atualizado_em)}` : ''}</small>
        </div>
        <button className="btn peq" onClick={() => setAberto(!aberto)}>{aberto ? 'Fechar' : 'Alterar'}</button>
      </div>
      {aberto && (
        <div className="grade" style={{ marginTop: 12 }}>
          <b className="peq-txt">O que a Secretaria pode fazer</b>
          {ITENS.map(([k, t, d]) => (
            <label key={k} className="check"><input type="checkbox" checked={!!f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked, ...(k !== 'secretaria_ver' && e.target.checked ? { secretaria_ver: true } : {}) })} /><span>{t}{d && <small className="muted"> · {d}</small>}</span></label>
          ))}
          <b className="peq-txt" style={{ marginTop: 6 }}>Aval do Presidente antes do pagamento</b>
          <div className="seg">
            <button type="button" className={regra === 'manual' ? 'ativo' : ''} onClick={() => setF({ ...f, aval_acima: null })}>Só quando eu pedir</button>
            <button type="button" className={regra === 'acima' ? 'ativo' : ''} onClick={() => setF({ ...f, aval_acima: Number(f.aval_acima) > 0 ? f.aval_acima : 1000 })}>Acima de um valor</button>
            <button type="button" className={regra === 'todas' ? 'ativo' : ''} onClick={() => setF({ ...f, aval_acima: 0 })}>Todas</button>
          </div>
          {regra === 'acima' && <Campo label="Exigir aval acima de (R$)"><input type="number" min={1} step="0.01" value={f.aval_acima ?? ''} onChange={(e) => setF({ ...f, aval_acima: e.target.value === '' ? 0.01 : Number(e.target.value) })} /></Campo>}
          <small className="muted">O Conselho Fiscal acompanha todos os registros lançados, em modo leitura. Presidência e Vice também acompanham.</small>
          <div className="linha" style={{ justifyContent: 'flex-end', gap: 8 }}><button className="btn" onClick={() => setAberto(false)}>Cancelar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button></div>
        </div>
      )}
    </div>
  );
}
