import { useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { nivel, PADRAO_SETOR, podeEditar } from '../lib/auth';
import { errMsg, fmtDate, fmtTime, maskCpf, onlyDigits, validCpf } from '../lib/format';
import { DEMO, save, supabase, useTable } from '../lib/store';
import { MODULOS, SETORES, type Nivel, type RegistroAuditoria, type UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

export function Usuarios({ u }: { u: UsuarioEquipe }) {
  const { rows } = useTable<UsuarioEquipe>('usuarios_equipe');
  const { rows: log } = useTable<RegistroAuditoria>('auditoria');
  const [aba, setAba] = useState<'equipe' | 'log'>('equipe');
  const [edit, setEdit] = useState<Partial<UsuarioEquipe> | null>(null);
  const pode = u.admin || podeEditar(u, 'usuarios');
  return (
    <>
      <Barra titulo="Usuários e acessos" sub="Pastas e órgãos da ASPRA. Permissões dos módulos existentes e acesso à pasta de trabalho. Até 12 usuários da equipe no plano.">
        {pode && <button className="btn primario" onClick={() => setEdit({ setor: 'secretaria', ativo: true, admin: false, permissoes: {} })}><Plus size={16} /> Novo usuário</button>}
      </Barra>
      <div className="seg" style={{ marginBottom: 16 }}>
        <button className={aba === 'equipe' ? 'ativo' : ''} onClick={() => setAba('equipe')}>Equipe ({rows.length}/12)</button>
        <button className={aba === 'log' ? 'ativo' : ''} onClick={() => setAba('log')}>Quem fez o quê</button>
      </div>
      {aba === 'equipe' ? (
        <div className="bloco">
          <div className="tabela-wrap">
            <table className="tabela">
              <thead><tr><th>Nome</th><th>CPF</th><th>Cargo</th><th>Setor</th><th>Acesso</th><th>Situação</th></tr></thead>
              <tbody>
                {rows.map((x) => {
                  const s = SETORES.find((y) => y.id === x.setor);
                  return (
                    <tr key={x.id} className={pode ? 'clicavel' : ''} onClick={() => pode && setEdit(x)}>
                      <td><b>{x.nome}</b></td>
                      <td>{maskCpf(x.cpf)}</td>
                      <td>{x.cargo}</td>
                      <td><span className="tag" style={{ background: s?.cor + '1a', color: s?.cor }}>{s?.nome}</span></td>
                      <td>{x.admin ? <span className="tag ouro"><ShieldCheck size={12} /> Administrador</span> : `${MODULOS.filter((m) => nivel(x, m.id) === 'editar').length} módulos editáveis`}</td>
                      <td>{x.ativo ? <span className="tag verde">Ativo</span> : <span className="tag">Bloqueado</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bloco">
          <div className="lista-simples">
            {log.slice(0, 200).map((l) => (
              <div key={l.id}>
                <span className="data" style={{ minWidth: 120 }}>{fmtDate(l.criado_em)} {fmtTime(l.criado_em)}</span>
                <span><b>{l.quem}</b> {l.acao} em <span className="tag">{l.tabela}</span></span>
              </div>
            ))}
            {!log.length && <Vazio>Nenhuma alteração registrada ainda.</Vazio>}
          </div>
        </div>
      )}
      {edit && <UsuarioForm x={edit} u={u} todos={rows} onClose={() => setEdit(null)} />}
    </>
  );
}

function UsuarioForm({ x, u, todos, onClose }: { x: Partial<UsuarioEquipe>; u: UsuarioEquipe; todos: UsuarioEquipe[]; onClose: () => void }) {
  const [f, setF] = useState(x);
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const up = (p: Partial<UsuarioEquipe>) => setF((y) => ({ ...y, ...p }));
  const perm = (m: (typeof MODULOS)[number]['id']): Nivel | '' => f.permissoes?.[m] ?? '';
  const salvar = async () => {
    const cpf = onlyDigits(f.cpf);
    if (!f.nome?.trim() || !f.cargo?.trim()) return setErro('Preencha nome e cargo.');
    if (!validCpf(cpf)) return setErro('CPF inválido.');
    if (todos.some((t) => t.cpf === cpf && t.id !== f.id)) return setErro('Já existe usuário com este CPF.');
    if (!f.id && todos.length >= 12) return setErro('Limite de 12 usuários da equipe atingido.');
    try {
      const salvo = await save('usuarios_equipe', { ...f, cpf }, u.nome);
      if (!DEMO && senha) {
        const { error } = await supabase!.functions.invoke('gerenciar-acesso', { body: { acao: 'definir_senha', cpf, senha, usuario_equipe_id: salvo.id } });
        if (error) throw error;
      }
      flash('Usuário salvo.');
      onClose();
    } catch (e) {
      setErro(errMsg(e));
    }
  };
  const padrao = f.setor ? PADRAO_SETOR[f.setor] : {};
  return (
    <Modal titulo={f.id ? f.nome ?? 'Usuário' : 'Novo usuário'} onClose={onClose} largo base={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primario" onClick={salvar}>Salvar</button></>}>
      <div className="grade g3">
        <Campo label="Nome"><input value={f.nome ?? ''} onChange={(e) => up({ nome: e.target.value })} /></Campo>
        <Campo label="CPF (login)"><input value={maskCpf(f.cpf ?? '')} onChange={(e) => up({ cpf: e.target.value })} /></Campo>
        <Campo label="Cargo"><input value={f.cargo ?? ''} onChange={(e) => up({ cargo: e.target.value })} placeholder="Ex.: Secretária, Diretor Financeiro" /></Campo>
        <Campo label="Setor">
          <select value={f.setor} onChange={(e) => up({ setor: e.target.value as UsuarioEquipe['setor'] })}>{SETORES.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
        </Campo>
        {!DEMO && <Campo label={f.id ? 'Nova senha (opcional)' : 'Senha inicial'} dica="Mínimo 8 caracteres"><input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>}
        <div className="grade" style={{ gap: 8, alignContent: 'end' }}>
          <label className="check"><input type="checkbox" checked={!!f.admin} onChange={(e) => up({ admin: e.target.checked })} /> Administrador (acesso total)</label>
          <label className="check"><input type="checkbox" checked={!!f.ativo} onChange={(e) => up({ ativo: e.target.checked })} /> Acesso liberado</label>
        </div>
      </div>
      {!f.admin && (
        <>
          <h3 style={{ margin: '22px 0 8px' }}>Permissões por módulo</h3>
          <p className="muted peq-txt" style={{ marginTop: 0 }}>“Padrão do setor” segue o perfil de {SETORES.find((s) => s.id === f.setor)?.nome}. Mude só o que for exceção.</p>
          <div className="grade g3" style={{ gap: 8 }}>
            {MODULOS.map((m) => (
              <label key={m.id} className="peq-txt" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ flex: 1 }}>{m.nome}</span>
                <select className="input" style={{ width: 150, padding: '5px 8px' }} value={perm(m.id)} onChange={(e) => up({ permissoes: { ...(f.permissoes ?? {}), [m.id]: (e.target.value || undefined) as Nivel | undefined } })}>
                  <option value="">Padrão ({padrao?.[m.id] ?? 'nenhum'})</option>
                  <option value="editar">Edita</option>
                  <option value="ver">Só consulta</option>
                  <option value="nenhum">Sem acesso</option>
                </select>
              </label>
            ))}
          </div>
        </>
      )}
      {erro && <div className="erro" style={{ marginTop: 12 }}>{erro}</div>}
    </Modal>
  );
}
