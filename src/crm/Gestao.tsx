import { useState } from 'react';
import { ImagePlus, Plus, Printer, Trash2 } from 'lucide-react';
import { Campo, flash, Modal, Situacao, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { BRASAO, ORG } from '../lib/config';
import { compressImage, errMsg, fmtDate, fmtDateLong } from '../lib/format';
import { remove, save, uploadImagem, useTable } from '../lib/store';
import { SETORES, type Oficio, type Parceiro, type UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

// ---------------- Ofícios ----------------
export function Oficios({ u }: { u: UsuarioEquipe }) {
  const { rows } = useTable<Oficio>('oficios');
  const [edit, setEdit] = useState<Partial<Oficio> | null>(null);
  const [ver, setVer] = useState<Oficio | null>(null);
  const pode = podeEditar(u, 'oficios');
  const ano = new Date().getFullYear();
  const proximo = Math.max(0, ...rows.filter((o) => o.ano === ano).map((o) => o.numero)) + 1;
  const lista = [...rows].sort((a, b) => b.ano - a.ano || b.numero - a.numero);
  const dias = (d?: string) => (d ? Math.ceil((new Date(d + 'T12:00:00').getTime() - Date.now()) / 864e5) : null);
  return (
    <>
      <Barra titulo="Ofícios" sub={`Numeração automática · próximo: ${proximo}/${ano}`}>
        {pode && (
          <button className="btn primario" onClick={() => setEdit({ ano, setor: u.setor, assinante: 'Presidente Ferreira', status: 'rascunho', corpo: 'Senhor(a),\n\nA Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul – ASPRA-MS vem, respeitosamente, …\n\nAtenciosamente,' })}>
            <Plus size={16} /> Novo ofício
          </button>
        )}
      </Barra>
      <div className="bloco">
        <div className="tabela-wrap">
          <table className="tabela">
            <thead><tr><th>Nº</th><th>Destinatário</th><th>Assunto</th><th>Setor</th><th>Data</th><th>Resposta</th><th>Situação</th></tr></thead>
            <tbody>
              {lista.map((o) => {
                const d = o.status === 'enviado' ? dias(o.prazo_resposta) : null;
                return (
                  <tr key={o.id} className="clicavel" onClick={() => setVer(o)}>
                    <td><b>{o.numero}/{o.ano}</b></td>
                    <td>{o.destinatario}</td>
                    <td>{o.assunto}</td>
                    <td>{SETORES.find((s) => s.id === o.setor)?.nome}</td>
                    <td>{fmtDate(o.criado_em)}</td>
                    <td>{d === null ? '—' : <span className={'tag ' + (d < 0 ? 'vermelho' : d <= 5 ? 'laranja' : '')}>{d < 0 ? `atrasada ${-d}d` : `em ${d}d`}</span>}</td>
                    <td><Situacao s={o.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!lista.length && <Vazio>Nenhum ofício.</Vazio>}
        </div>
      </div>
      {edit && <OficioForm o={edit} u={u} onClose={() => setEdit(null)} />}
      {ver && (
        <Modal
          titulo={`Ofício nº ${ver.numero}/${ver.ano}`}
          onClose={() => setVer(null)}
          largo
          base={
            <>
              {pode && <button className="btn" style={{ marginRight: 'auto' }} onClick={() => { setEdit(ver); setVer(null); }}>Editar</button>}
              {pode && ver.status === 'enviado' && <button className="btn" onClick={async () => { await save('oficios', { ...ver, status: 'respondido' }, u.nome); setVer(null); }}>Marcar respondido</button>}
              <button className="btn primario" onClick={() => window.print()}><Printer size={15} /> Imprimir / PDF</button>
            </>
          }
        >
          <FolhaOficio o={ver} />
        </Modal>
      )}
    </>
  );
}

function FolhaOficio({ o }: { o: Oficio }) {
  return (
    <div className="oficio-folha imprimir">
      <div className="timbre">
        <img src={BRASAO} alt="" />
        <div>
          <b>{ORG.nome.toUpperCase()}</b>
          <small>CNPJ {ORG.cnpj} · Utilidade pública – {ORG.utilidadePublica}</small>
        </div>
      </div>
      <p><b>Ofício nº {String(o.numero).padStart(3, '0')}/{o.ano} – ASPRA-MS</b></p>
      <p style={{ textAlign: 'right' }}>Campo Grande/MS, {fmtDateLong(o.criado_em)}.</p>
      <p>
        A Sua Senhoria o(a) Senhor(a)
        <br />
        <b>{o.destinatario}</b>
        {o.cargo_destinatario && <><br />{o.cargo_destinatario}</>}
      </p>
      <p><b>Assunto:</b> {o.assunto}</p>
      {o.corpo.split(/\n{2,}/).map((p, i) => <p key={i} style={{ whiteSpace: 'pre-wrap', textAlign: 'justify' }}>{p}</p>)}
      <p style={{ textAlign: 'center', marginTop: 50 }}>
        ______________________________________
        <br />
        <b>{o.assinante}</b>
        <br />
        ASPRA-MS
      </p>
      <div className="rodape-of">{ORG.endereco} · {ORG.telefone} · {ORG.email}</div>
    </div>
  );
}

function OficioForm({ o, u, onClose }: { o: Partial<Oficio>; u: UsuarioEquipe; onClose: () => void }) {
  const [f, setF] = useState(o);
  const [erro, setErro] = useState('');
  const up = (p: Partial<Oficio>) => setF((x) => ({ ...x, ...p }));
  const salvar = async () => {
    if (!f.destinatario?.trim() || !f.assunto?.trim()) return setErro('Preencha destinatário e assunto.');
    try {
      const s = await save('oficios', f, u.nome);
      flash(`Ofício ${s.numero ?? ''}/${s.ano} salvo.`);
      onClose();
    } catch (e) {
      setErro(errMsg(e));
    }
  };
  return (
    <Modal
      titulo={f.id ? `Ofício ${f.numero}/${f.ano}` : 'Novo ofício'}
      onClose={onClose}
      largo
      base={
        <>
          {f.id && <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={async () => { if (confirm('Excluir ofício? O número não será reaproveitado.')) { await remove('oficios', f.id!, u.nome); onClose(); } }}><Trash2 size={15} /> Excluir</button>}
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primario" onClick={salvar}>Salvar</button>
        </>
      }
    >
      <div className="grade g2">
        <Campo label="Destinatário"><input value={f.destinatario ?? ''} onChange={(e) => up({ destinatario: e.target.value })} placeholder="Nome ou órgão" /></Campo>
        <Campo label="Cargo / órgão"><input value={f.cargo_destinatario ?? ''} onChange={(e) => up({ cargo_destinatario: e.target.value })} /></Campo>
        <Campo label="Assunto" className="col2"><input value={f.assunto ?? ''} onChange={(e) => up({ assunto: e.target.value })} /></Campo>
        <Campo label="Texto" className="col2"><textarea style={{ minHeight: 220 }} value={f.corpo ?? ''} onChange={(e) => up({ corpo: e.target.value })} /></Campo>
        <Campo label="Setor"><select value={f.setor} onChange={(e) => up({ setor: e.target.value })}>{SETORES.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
        <Campo label="Assinatura"><input value={f.assinante ?? ''} onChange={(e) => up({ assinante: e.target.value })} /></Campo>
        <Campo label="Prazo de resposta" dica="Gera lembrete no painel"><input type="date" value={f.prazo_resposta ?? ''} onChange={(e) => up({ prazo_resposta: e.target.value || undefined })} /></Campo>
        <Campo label="Situação"><select value={f.status} onChange={(e) => up({ status: e.target.value as Oficio['status'] })}><option value="rascunho">Rascunho</option><option value="enviado">Enviado</option><option value="respondido">Respondido</option></select></Campo>
      </div>
      {erro && <div className="erro" style={{ marginTop: 10 }}>{erro}</div>}
    </Modal>
  );
}

// ---------------- Parceiros ----------------
export function ParceirosAdmin({ u }: { u: UsuarioEquipe }) {
  const { rows } = useTable<Parceiro>('parceiros');
  const [edit, setEdit] = useState<Partial<Parceiro> | null>(null);
  const pode = podeEditar(u, 'parceiros');
  const dias = (d?: string) => (d ? Math.ceil((new Date(d + 'T12:00:00').getTime() - Date.now()) / 864e5) : null);
  return (
    <>
      <Barra titulo="Parceiros e convênios" sub="Aviso 60, 30 e 15 dias antes de cada contrato vencer. Os ativos aparecem no site e na Área do Associado.">
        {pode && <button className="btn primario" onClick={() => setEdit({ ativo: true, categoria: 'Saúde e bem-estar' })}><Plus size={16} /> Novo parceiro</button>}
      </Barra>
      <div className="bloco">
        <div className="tabela-wrap">
          <table className="tabela">
            <thead><tr><th>Parceiro</th><th>Categoria</th><th>Desconto</th><th>Vigência</th><th>Vencimento</th><th>No site</th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const d = dias(p.contrato_fim);
                return (
                  <tr key={p.id} className="clicavel" onClick={() => setEdit(p)}>
                    <td><b>{p.nome}</b><br /><small className="muted">{p.cidade}</small></td>
                    <td>{p.categoria}</td>
                    <td>{p.desconto}</td>
                    <td>{fmtDate(p.contrato_inicio)} a {fmtDate(p.contrato_fim)}</td>
                    <td>{d === null ? '—' : <span className={'tag ' + (d < 0 ? 'vermelho' : d <= 15 ? 'vermelho' : d <= 30 ? 'laranja' : d <= 60 ? 'ouro' : 'verde')}>{d < 0 ? 'vencido' : `${d} dias`}</span>}</td>
                    <td>{p.ativo ? <span className="tag verde">Ativo</span> : <span className="tag">Oculto</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {edit && <ParceiroForm p={edit} u={u} pode={pode} onClose={() => setEdit(null)} />}
    </>
  );
}

function ParceiroForm({ p, u, pode, onClose }: { p: Partial<Parceiro>; u: UsuarioEquipe; pode: boolean; onClose: () => void }) {
  const [f, setF] = useState(p);
  const up = (x: Partial<Parceiro>) => setF((y) => ({ ...y, ...x }));
  const salvar = async () => {
    if (!f.nome?.trim()) return flash('Informe o nome.', true);
    try {
      const logo = f.logo ? await uploadImagem(f.logo, 'parceiros') : undefined;
      await save('parceiros', { ...f, logo, desconto: f.desconto ?? '' }, u.nome);
      flash('Parceiro salvo.');
      onClose();
    } catch (e) {
      flash(errMsg(e), true);
    }
  };
  return (
    <Modal
      titulo={f.id ? f.nome ?? 'Parceiro' : 'Novo parceiro'}
      onClose={onClose}
      base={pode && (
        <>
          {f.id && <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={async () => { if (confirm('Excluir parceiro?')) { await remove('parceiros', f.id!, u.nome); onClose(); } }}><Trash2 size={15} /> Excluir</button>}
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primario" onClick={salvar}>Salvar</button>
        </>
      )}
    >
      <fieldset disabled={!pode} style={{ border: 0, padding: 0, margin: 0 }} className="grade g2">
        <Campo label="Nome"><input value={f.nome ?? ''} onChange={(e) => up({ nome: e.target.value })} /></Campo>
        <Campo label="Categoria">
          <input list="cats-parceiro" value={f.categoria ?? ''} onChange={(e) => up({ categoria: e.target.value })} />
          <datalist id="cats-parceiro">{['Saúde e bem-estar', 'Lazer', 'Educação', 'Serviços', 'Alimentação', 'Automotivo', 'Comércio'].map((c) => <option key={c} value={c} />)}</datalist>
        </Campo>
        <Campo label="Desconto / benefício"><input value={f.desconto ?? ''} onChange={(e) => up({ desconto: e.target.value })} placeholder="Ex.: até 50% na matrícula" /></Campo>
        <Campo label="Cidade"><input value={f.cidade ?? ''} onChange={(e) => up({ cidade: e.target.value })} /></Campo>
        <Campo label="Descrição" className="col2"><input value={f.descricao ?? ''} onChange={(e) => up({ descricao: e.target.value })} /></Campo>
        <Campo label="Telefone"><input value={f.telefone ?? ''} onChange={(e) => up({ telefone: e.target.value })} /></Campo>
        <Campo label="Site / Instagram"><input value={f.site ?? ''} onChange={(e) => up({ site: e.target.value })} /></Campo>
        <Campo label="Início do contrato"><input type="date" value={f.contrato_inicio ?? ''} onChange={(e) => up({ contrato_inicio: e.target.value })} /></Campo>
        <Campo label="Fim do contrato"><input type="date" value={f.contrato_fim ?? ''} onChange={(e) => up({ contrato_fim: e.target.value })} /></Campo>
        <label className="btn" style={{ justifySelf: 'start' }}>
          <ImagePlus size={16} /> {f.logo ? 'Trocar logo' : 'Logo'}
          <input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; if (file) up({ logo: await compressImage(file, 500) }); }} />
        </label>
        <label className="check" style={{ alignSelf: 'center' }}><input type="checkbox" checked={!!f.ativo} onChange={(e) => up({ ativo: e.target.checked })} /> Mostrar no site e no app</label>
      </fieldset>
    </Modal>
  );
}
