import { useState } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { compressImage, errMsg } from '../lib/format';
import { ADVOGADOS_NO_SITE, ordenarAdvogados, type Advogado } from '../lib/atendimento';
import { miniatura, remove, save, uploadImagem, useTable } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';
import { FotoAdvogado } from '../site/EquipeJuridica';
import { Barra } from './Layout';

/** Advogados que aparecem na seção Diretoria Jurídica da página inicial. */
export function TimeJuridico({ u }: { u: UsuarioEquipe }) {
  const { rows, loading, error } = useTable<Advogado>('advogados');
  const [edit, setEdit] = useState<Partial<Advogado> | null>(null);
  const lista = ordenarAdvogados(rows);
  return (
    <>
      <Barra titulo="Time jurídico no site" sub={`Os ${ADVOGADOS_NO_SITE} primeiros marcados para aparecer, com foto, ficam na seção Diretoria Jurídica da página inicial.`}>
        <button className="btn primario" onClick={() => setEdit({ ordem: lista.length + 1, ativo: true })}><Plus size={16} /> Novo advogado</button>
      </Barra>
      <div className="bloco">
        {error ? <p className="erro">{error}</p> : loading ? <Vazio>Carregando…</Vazio> : !lista.length ? <Vazio>Nenhum advogado cadastrado. Inclua a foto, o nome e a OAB de cada um.</Vazio> : (
          <ul className="aa-lista">
            {lista.map((a) => (
              <li key={a.id} className="adv-linha">
                <span className="adv-mini"><FotoAdvogado src={miniatura(a.foto ?? undefined)} /></span>
                <span><b>{a.nome}</b><small className="muted">{[a.oab, a.area].filter(Boolean).join(' · ') || 'Sem OAB informada'}</small></span>
                <span className="aa-lista-lado"><span className={'tag ' + (a.ativo ? 'verde' : '')}>{a.ativo ? 'No site' : 'Oculto'}</span><button className="btn peq" onClick={() => setEdit(a)}>Editar</button></span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {edit && <Ficha a={edit} u={u} onClose={() => setEdit(null)} />}
    </>
  );
}

function Ficha({ a, u, onClose }: { a: Partial<Advogado>; u: UsuarioEquipe; onClose: () => void }) {
  const [f, setF] = useState(a);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const up = (x: Partial<Advogado>) => setF((y) => ({ ...y, ...x }));
  const salvar = async () => {
    if (busy) return;
    if ((f.nome ?? '').trim().length < 3) return setErro('Informe o nome do advogado.');
    setBusy(true); setErro('');
    try {
      const foto = f.foto ? await uploadImagem(f.foto, 'advogados') : null;
      await save('advogados', { ...f, nome: f.nome!.trim(), oab: (f.oab ?? '').trim(), area: (f.area ?? '').trim(), ordem: Math.min(99, Math.max(1, Math.trunc(Number(f.ordem)) || 1)), foto }, u.nome);
      flash('Advogado salvo.');
      onClose();
    } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  const excluir = async () => {
    if (busy || !confirm('Excluir este advogado do site?')) return;
    setBusy(true);
    try { await remove('advogados', f.id!, u.nome); onClose(); } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo={a.id ? 'Editar advogado' : 'Novo advogado'} onClose={() => !busy && onClose()} base={<>
      {a.id && <button className="btn perigo" style={{ marginRight: 'auto' }} disabled={busy} onClick={excluir}><Trash2 size={15} /> Excluir</button>}
      <button className="btn" disabled={busy} onClick={onClose}>Cancelar</button>
      <button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button></>}>
      <div className="adv-foto-campo">
        <span className="adv-previa"><FotoAdvogado src={f.foto ?? undefined} /></span>
        <div>
          <b>Foto</b>
          <p className="muted peq-txt">Use uma foto em pé, do peito para cima, com o rosto no alto e fundo liso. O site corta as sobras.</p>
          <span className="linha">
            <label className="btn peq"><ImagePlus size={14} /> {f.foto ? 'Trocar foto' : 'Escolher foto'}<input type="file" accept="image/*" hidden disabled={busy} onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; try { up({ foto: await compressImage(file, 1000, 0.86) }); } catch (er) { flash(errMsg(er), true); } }} /></label>
            {f.foto && <button type="button" className="btn peq" onClick={() => up({ foto: undefined })}>Remover</button>}
          </span>
        </div>
      </div>
      <div className="grade g2">
        <Campo label="Nome" className="col2"><input maxLength={80} value={f.nome ?? ''} onChange={(e) => up({ nome: e.target.value })} /></Campo>
        <Campo label="OAB"><input maxLength={30} placeholder="OAB/MS 00000" value={f.oab ?? ''} onChange={(e) => up({ oab: e.target.value })} /></Campo>
        <Campo label="Área de atuação"><input maxLength={60} value={f.area ?? ''} onChange={(e) => up({ area: e.target.value })} /></Campo>
        <Campo label="Ordem no site"><input type="number" min={1} max={99} value={f.ordem ?? 1} onChange={(e) => up({ ordem: Number(e.target.value) })} /></Campo>
        <Campo label="Situação"><select value={f.ativo ? '1' : '0'} onChange={(e) => up({ ativo: e.target.value === '1' })}><option value="1">Aparece no site</option><option value="0">Oculto</option></select></Campo>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}
