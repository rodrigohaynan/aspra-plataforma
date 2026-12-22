import { useEffect, useState } from 'react';
import { PackagePlus, Plus, Printer } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { errMsg, fmtDate, maskPhone, onlyDigits, todayIso } from '../lib/format';
import { ESTADO_DEVOLUCAO, buscarAssociadoFass, cautelaVencida, registrarCautela, unidadesFora, type AssociadoFass, type Cautela, type MaterialFass } from '../lib/pedidos';
import { atualizar, save, useTable } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

const maisDias = (n: number) => { const d = new Date(todayIso() + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
type Aba = 'fora' | 'materiais' | 'historico';

/** Empréstimo de materiais ortopédicos do FASS: estoque, retirada e devolução. */
export function Cautelas({ u }: { u: UsuarioEquipe }) {
  const { rows: materiais, loading, error } = useTable<MaterialFass>('fass_materiais');
  const { rows: cautelas, error: erroC } = useTable<Cautela>('fass_cautelas');
  const [aba, setAba] = useState<Aba>('fora');
  const [retirar, setRetirar] = useState(false);
  const [devolver, setDevolver] = useState<Cautela | null>(null);
  const [material, setMaterial] = useState<Partial<MaterialFass> | null>(null);
  const nomeMat = (id: string) => materiais.find((m) => m.id === id)?.nome ?? 'Material';
  const fora = cautelas.filter((c) => !c.devolvido_em).sort((a, b) => a.devolver_ate.localeCompare(b.devolver_ate));
  const vencidas = fora.filter(cautelaVencida).length;
  const encerradas = cautelas.filter((c) => c.devolvido_em).sort((a, b) => b.devolvido_em!.localeCompare(a.devolvido_em!));
  const lista = aba === 'historico' ? encerradas : fora;
  return (
    <>
      <Barra titulo="Materiais ortopédicos (FASS)" sub="Retirada e devolução dos materiais emprestados aos associados.">
        <button className="btn primario" disabled={!materiais.some((m) => m.ativo)} onClick={() => setRetirar(true)}><Plus size={16} /> Registrar retirada</button>
        <button className="btn" onClick={() => setMaterial({ nome: '', codigo: '', quantidade: 1, observacao: '', ativo: true })}><PackagePlus size={16} /> Cadastrar material</button>
      </Barra>
      <div className="seg desp-filtro">
        <button className={aba === 'fora' ? 'ativo' : ''} onClick={() => setAba('fora')}>Com associados ({fora.length})</button>
        <button className={aba === 'materiais' ? 'ativo' : ''} onClick={() => setAba('materiais')}>Materiais</button>
        <button className={aba === 'historico' ? 'ativo' : ''} onClick={() => setAba('historico')}>Devolvidos</button>
      </div>
      {vencidas > 0 && aba === 'fora' && <p className="erro" style={{ marginTop: 0 }}>{vencidas} material(is) com a devolução vencida.</p>}
      <div className="bloco">
        {error || erroC ? <p className="erro">{error ?? erroC}</p> : loading ? <Vazio>Carregando…</Vazio> : aba === 'materiais' ? (
          !materiais.length ? <Vazio>Nenhum material cadastrado. Comece por Cadastrar material.</Vazio> : (
            <ul className="aa-lista">
              {[...materiais].sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome)).map((m) => {
                const livres = m.quantidade - unidadesFora(m.id, cautelas);
                return (
                  <li key={m.id}>
                    <span><b>{m.nome}</b><small className="muted">{[m.codigo, m.observacao].filter(Boolean).join(' · ') || 'Sem observação'}</small></span>
                    <span className="aa-lista-lado"><span className={'tag ' + (!m.ativo ? '' : livres > 0 ? 'verde' : 'ouro')}>{m.ativo ? `${livres} de ${m.quantidade} disponível(is)` : 'Fora de uso'}</span><button className="btn peq" onClick={() => setMaterial(m)}>Editar</button></span>
                  </li>
                );
              })}
            </ul>
          )
        ) : !lista.length ? <Vazio>{aba === 'fora' ? 'Nenhum material com associados.' : 'Nenhuma devolução registrada.'}</Vazio> : (
          <ul className="aa-lista">
            {lista.map((c) => (
              <li key={c.id}>
                <span>
                  <b>{c.quantidade > 1 ? c.quantidade + 'x ' : ''}{nomeMat(c.material_id)}</b>
                  <small className="muted">{c.associado_nome}{c.telefone ? ' · ' + maskPhone(c.telefone) : ''}</small>
                  <small className="muted">Retirado em {fmtDate(c.retirado_em)}{c.retirado_por ? ' por ' + c.retirado_por : ''}{c.devolvido_em ? ` · devolvido em ${fmtDate(c.devolvido_em)}` : ` · devolver até ${fmtDate(c.devolver_ate)}`}</small>
                </span>
                <span className="aa-lista-lado">
                  {c.devolvido_em ? <span className={'tag ' + (c.devolucao_estado === 'bom' ? 'verde' : 'vermelho')}>{ESTADO_DEVOLUCAO[c.devolucao_estado ?? 'bom']}</span> : <span className={'tag ' + (cautelaVencida(c) ? 'vermelho' : 'azul')}>{cautelaVencida(c) ? 'Vencida' : 'No prazo'}</span>}
                  <button className="btn peq" onClick={() => imprimir(c, nomeMat(c.material_id))}><Printer size={14} /> Recibo</button>
                  {!c.devolvido_em && <button className="btn peq primario" onClick={() => setDevolver(c)}>Devolução ou prazo</button>}
                </span>
                {(c.observacao || c.devolucao_obs) && <p className="muted">{[c.observacao, c.devolucao_obs].filter(Boolean).join(' · ')}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="muted peq-txt">Só o FASS vê esta tela. Não registre diagnóstico nem dados de saúde nas observações.</p>
      {retirar && <Retirada u={u} materiais={materiais} cautelas={cautelas} onClose={() => setRetirar(false)} />}
      {devolver && <Devolucao u={u} c={devolver} nome={nomeMat(devolver.material_id)} onClose={() => setDevolver(null)} />}
      {material && <MaterialForm u={u} m={material} onClose={() => setMaterial(null)} />}
    </>
  );
}

function Retirada({ u, materiais, cautelas, onClose }: { u: UsuarioEquipe; materiais: MaterialFass[]; cautelas: Cautela[]; onClose: () => void }) {
  const [f, setF] = useState({ material_id: '', quantidade: 1, telefone: '', retirado_por: '', retirado_em: todayIso(), devolver_ate: maisDias(30), observacao: '' });
  const [termo, setTermo] = useState('');
  const [achados, setAchados] = useState<AssociadoFass[] | null>(null);
  const [socio, setSocio] = useState<AssociadoFass | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const livres = (id: string) => (materiais.find((m) => m.id === id)?.quantidade ?? 0) - unidadesFora(id, cautelas);
  useEffect(() => {
    if (termo.trim().length < 3) { setAchados(null); return; }
    let vale = true;
    const t = setTimeout(() => buscarAssociadoFass(termo).then((r) => vale && setAchados(r)).catch((e) => vale && setErro(errMsg(e))), 400);
    return () => { vale = false; clearTimeout(t); };
  }, [termo]);
  const salvar = async () => {
    if (busy) return;
    if (!socio) return setErro('Escolha o associado.');
    if (!f.material_id) return setErro('Escolha o material.');
    if (!Number.isInteger(f.quantidade) || f.quantidade < 1) return setErro('Informe a quantidade.');
    if (!f.retirado_em || f.retirado_em > todayIso()) return setErro('A data da retirada não pode ser futura.');
    if (!f.devolver_ate || f.devolver_ate < f.retirado_em) return setErro('A devolução deve ser depois da retirada.');
    setBusy(true); setErro('');
    try {
      await registrarCautela(u, socio, { ...f, telefone: onlyDigits(f.telefone), retirado_por: f.retirado_por.trim(), observacao: f.observacao.trim() }, livres(f.material_id));
      flash('Retirada registrada. O recibo está na lista.');
      onClose();
    } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo="Registrar retirada" onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Registrar retirada'}</button></>}>
      <div className="grade g2">
        {socio ? (
          <div className="col2 linha entre"><span><b>{socio.nome}</b><br /><small className="muted">{[socio.graduacao, socio.unidade].filter(Boolean).join(' · ')}</small></span><button type="button" className="btn peq" onClick={() => setSocio(null)}>Trocar</button></div>
        ) : (
          <div className="col2">
            <Campo label="Associado *" dica="Digite pelo menos 3 letras do nome ou a matrícula completa."><input value={termo} onChange={(e) => setTermo(e.target.value)} /></Campo>
            {achados && (achados.length ? <div className="fass-achados">{achados.map((a) => <button type="button" key={a.id} onClick={() => { setSocio(a); setF((x) => ({ ...x, telefone: a.telefone ? maskPhone(a.telefone) : '' })); }}><b>{a.nome}</b><small className="muted">{[a.graduacao, a.unidade].filter(Boolean).join(' · ')}</small></button>)}</div> : <p className="muted peq-txt">Nenhum associado encontrado.</p>)}
          </div>
        )}
        <Campo label="Material *"><select value={f.material_id} onChange={(e) => setF({ ...f, material_id: e.target.value })}><option value="">Escolher…</option>{materiais.filter((m) => m.ativo).sort((a, b) => a.nome.localeCompare(b.nome)).map((m) => <option key={m.id} value={m.id} disabled={livres(m.id) < 1}>{m.nome}{m.codigo ? ` (${m.codigo})` : ''} · {livres(m.id)} disponível(is)</option>)}</select></Campo>
        <Campo label="Quantidade *"><input type="number" min={1} max={99} value={f.quantidade} onChange={(e) => setF({ ...f, quantidade: Number(e.target.value) })} /></Campo>
        <Campo label="Data da retirada *"><input type="date" max={todayIso()} value={f.retirado_em} onChange={(e) => setF({ ...f, retirado_em: e.target.value })} /></Campo>
        <Campo label="Devolver até *"><input type="date" min={f.retirado_em} value={f.devolver_ate} onChange={(e) => setF({ ...f, devolver_ate: e.target.value })} /></Campo>
        <Campo label="Celular"><input inputMode="tel" value={f.telefone} onChange={(e) => setF({ ...f, telefone: maskPhone(e.target.value) })} /></Campo>
        <Campo label="Quem retirou" dica="Só se não for o próprio associado."><input maxLength={120} value={f.retirado_por} onChange={(e) => setF({ ...f, retirado_por: e.target.value })} /></Campo>
        <Campo label="Observação sobre o material" className="col2"><input maxLength={500} placeholder="Ex.: entregue com as ponteiras novas" value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></Campo>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function Devolucao({ u, c, nome, onClose }: { u: UsuarioEquipe; c: Cautela; nome: string; onClose: () => void }) {
  const [acao, setAcao] = useState<'devolver' | 'prazo'>('devolver');
  const [f, setF] = useState({ devolvido_em: todayIso(), estado: 'bom' as keyof typeof ESTADO_DEVOLUCAO, obs: '', ate: c.devolver_ate < todayIso() ? maisDias(30) : c.devolver_ate });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (busy) return;
    if (acao === 'devolver' && (!f.devolvido_em || f.devolvido_em > todayIso() || f.devolvido_em < c.retirado_em)) return setErro('Confira a data da devolução.');
    if (acao === 'prazo' && (!f.ate || f.ate < todayIso())) return setErro('O novo prazo não pode estar no passado.');
    setBusy(true); setErro('');
    try {
      await atualizar('fass_cautelas', c.id, acao === 'prazo' ? { devolver_ate: f.ate } : { devolvido_em: f.devolvido_em, devolucao_estado: f.estado, devolucao_obs: f.obs.trim(), recebido_por: u.nome });
      flash(acao === 'prazo' ? 'Prazo renovado.' : 'Devolução registrada.');
      onClose();
    } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo={nome} onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : acao === 'prazo' ? 'Renovar prazo' : 'Registrar devolução'}</button></>}>
      <p style={{ marginTop: 0 }}>{c.associado_nome} · retirado em {fmtDate(c.retirado_em)}</p>
      <div className="seg" style={{ marginBottom: 12 }}><button className={acao === 'devolver' ? 'ativo' : ''} onClick={() => setAcao('devolver')}>Devolução</button><button className={acao === 'prazo' ? 'ativo' : ''} onClick={() => setAcao('prazo')}>Renovar prazo</button></div>
      {acao === 'prazo' ? <Campo label="Devolver até"><input type="date" min={todayIso()} value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></Campo> : (
        <div className="grade g2">
          <Campo label="Data"><input type="date" min={c.retirado_em} max={todayIso()} value={f.devolvido_em} onChange={(e) => setF({ ...f, devolvido_em: e.target.value })} /></Campo>
          <Campo label="Como voltou"><select value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value as typeof f.estado })}>{Object.entries(ESTADO_DEVOLUCAO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
          <Campo label="Observação" className="col2" dica={f.estado === 'bom' ? undefined : 'Se o material não puder mais ser usado, diminua a quantidade em Materiais.'}><input maxLength={500} value={f.obs} onChange={(e) => setF({ ...f, obs: e.target.value })} /></Campo>
        </div>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function MaterialForm({ u, m, onClose }: { u: UsuarioEquipe; m: Partial<MaterialFass>; onClose: () => void }) {
  const [f, setF] = useState(m);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (busy) return;
    if ((f.nome ?? '').trim().length < 2) return setErro('Informe o nome do material.');
    if (!Number.isInteger(f.quantidade) || f.quantidade! < 0) return setErro('Informe a quantidade.');
    setBusy(true); setErro('');
    try { await save('fass_materiais', { ...f, nome: f.nome!.trim(), codigo: (f.codigo ?? '').trim(), observacao: (f.observacao ?? '').trim() }, u.nome); flash('Material salvo.'); onClose(); }
    catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo={m.id ? 'Editar material' : 'Cadastrar material'} onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button></>}>
      <div className="grade g2">
        <Campo label="Material *" className="col2"><input maxLength={120} placeholder="Ex.: Cadeira de rodas" value={f.nome ?? ''} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
        <Campo label="Quantidade total *"><input type="number" min={0} max={999} value={f.quantidade ?? ''} onChange={(e) => setF({ ...f, quantidade: e.target.value === '' ? undefined : Number(e.target.value) })} /></Campo>
        <Campo label="Código ou patrimônio"><input maxLength={40} value={f.codigo ?? ''} onChange={(e) => setF({ ...f, codigo: e.target.value })} /></Campo>
        <Campo label="Observação" className="col2"><input maxLength={500} value={f.observacao ?? ''} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></Campo>
        <Campo label="Situação"><select value={f.ativo ? '1' : '0'} onChange={(e) => setF({ ...f, ativo: e.target.value === '1' })}><option value="1">Em uso</option><option value="0">Fora de uso</option></select></Campo>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Recibo para assinar: só os fatos da retirada e da devolução, sem cláusulas. */
function imprimir(c: Cautela, material: string) {
  const linhas: [string, string][] = [
    ['Material', material], ['Quantidade', String(c.quantidade)], ['Associado', c.associado_nome], ['Celular', c.telefone ? maskPhone(c.telefone) : ''], ['Retirado por', c.retirado_por || c.associado_nome],
    ['Data da retirada', fmtDate(c.retirado_em)], ['Devolver até', fmtDate(c.devolver_ate)], ['Observação', c.observacao], ['Entregue por', c.entregue_por ?? ''],
    ...(c.devolvido_em ? [['Data da devolução', fmtDate(c.devolvido_em)], ['Como voltou', ESTADO_DEVOLUCAO[c.devolucao_estado ?? 'bom']], ['Observação da devolução', c.devolucao_obs], ['Recebido por', c.recebido_por ?? '']] as [string, string][] : []),
  ];
  const w = window.open('', '_blank');
  if (!w) { flash('Libere a abertura de janelas para ver o recibo.', true); return; }
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Cautela de material · ASPRA-MS</title><style>
body{font-family:Montserrat,Arial,sans-serif;color:#1a1a1a;max-width:720px;margin:24px auto;padding:0 20px;font-size:14px}
header{display:flex;gap:14px;align-items:center;border-bottom:3px solid #06401f;padding-bottom:10px;margin-bottom:18px}header img{width:64px}
h1{font-size:18px;margin:0;color:#06401f}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #e3e3e3;padding:8px 4px;text-align:left}th{width:38%}
.ass{display:flex;gap:40px;margin-top:80px}.ass div{flex:1;border-top:1px solid #333;text-align:center;padding-top:4px}@media print{.np{display:none}}</style></head><body>
<p class="np"><button onclick="print()">Imprimir / salvar em PDF</button></p>
<header><img src="${location.origin}/brand/brasao-contorno-256.png" alt=""><div><h1>Cautela de material ortopédico</h1><small>Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul · FASS</small></div></header>
<table>${linhas.filter(([, v]) => v).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
<div class="ass"><div>Quem retirou</div><div>FASS</div></div></body></html>`);
  w.document.close();
}
