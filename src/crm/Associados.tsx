import { LerFicha } from './LerFicha';
import { abrirTramite } from '../lib/tramites';
import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileText, IdCard, MessageCircle, Plus, Search, Trash2, UserMinus } from 'lucide-react';
import { Campo, flash, Modal, Situacao, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { errMsg, fmtDate, maskCpf, maskPhone, normalizarCelularAssociado, normName, nowIso, onlyDigits, validCpf, waLink, uid } from '../lib/format';
import { DEMO, linkDocumento, remove, save, supabase, uploadFicha, useDiretores, useTable } from '../lib/store';
import type { Associado, Dependente, EnvioMensagem, Situacao as Sit, UsuarioEquipe } from '../lib/types';
import { ultimoEnvio } from './Comunicacao';
import { CartaoVirtual } from '../components/CartaoSocio';
import { GRADUACOES } from '../site/Filiacao';
import { Barra } from './Layout';
import { MENSALIDADE_PADRAO, regraMensalidade } from '../lib/mensalidade';

const statusCpf = (a: Associado) => !String(a.cpf ?? '').trim() ? 'sem' : validCpf(onlyDigits(a.cpf)) ? 'valido' : 'invalido';
const mantenedor = (a: Partial<Associado>) => a.categoria_associativa === 'mantenedor' || ['MANTENEDOR','SOCIO MANTENEDOR'].includes(normName(a.matricula ?? ''));
const SITUACOES: Sit[] = ['ativo', 'pendente', 'inadimplente', 'licenciado', 'desligado', 'falecido'];

export function Associados({ u, filtroInicial }: { u: UsuarioEquipe; filtroInicial?: string }) {
  const { rows, loading, error } = useTable<Associado>('associados');
  const { rows: envios } = useTable<EnvioMensagem>('mensagens_envios', rows.some((a) => a.situacao === 'inadimplente'));
  const [q, setQ] = useState('');
  const [sit, setSit] = useState(filtroInicial ?? '');
  const [corp, setCorp] = useState('');
  const [cpfFiltro, setCpfFiltro] = useState('');
  const semCpf = rows.filter(a => statusCpf(a)==='sem').length;
  const invalidos = rows.filter(a => statusCpf(a)==='invalido').length;
  const mantenedores = rows.filter(mantenedor).length;
  const [edit, setEdit] = useState<Partial<Associado> | null>(null);
  const [cart, setCart] = useState<Associado | null>(null);
  const pode = podeEditar(u, 'associados');

  const lista = useMemo(() => {
    const nq = normName(q);
    const dq = onlyDigits(q);
    return rows
      .filter((a) => !sit || a.situacao === sit)
      .filter((a) => !corp || (corp==='mantenedor' ? mantenedor(a) : corp==='sem_corporacao' ? !a.corporacao&&!mantenedor(a) : a.corporacao===corp))
      .filter((a) => !cpfFiltro || statusCpf(a)===cpfFiltro)
      .filter(
        (a) =>
          !q ||
          normName(a.nome).includes(nq) ||
          normName(a.nome_guerra ?? '').includes(nq) ||
          normName(a.unidade ?? '').includes(nq) ||
          (dq.length >= 3 && (onlyDigits(a.cpf).includes(dq) || (a.matricula ?? '').includes(dq))),
      )
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [rows, q, sit, corp, cpfFiltro]);

  const exportar = () => {
    const data = lista.map((a) => ({
      Nome: a.nome,
      'Nome de guerra': a.nome_guerra,
      CPF: maskCpf(a.cpf),
      'Categoria associativa': mantenedor(a)?'Sócio mantenedor':'Não classificada',
      'Situação do CPF': statusCpf(a)==='sem'?'Sem CPF':statusCpf(a)==='invalido'?'CPF inválido':'CPF válido (dígitos)',
      Matrícula: mantenedor(a)&&['MANTENEDOR','SOCIO MANTENEDOR'].includes(normName(a.matricula??''))?'':a.matricula,
      Graduação: a.graduacao,
      Corporação: a.corporacao,
      Unidade: a.unidade,
      Situação: a.situacao,
      Pagamento: a.forma_pagamento,
      Mensalidade: a.mensalidade,
      Telefone: a.telefone,
      'E-mail': a.email,
      Cidade: a.cidade,
      Nascimento: fmtDate(a.nascimento),
      'Filiado em': fmtDate(a.filiado_em),
      Carteirinha: a.numero_carteirinha,
      Dependentes: (a.dependentes ?? []).map((d) => `${d.nome} (${d.parentesco})`).join('; '),
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Associados');
    XLSX.writeFile(wb, `associados-aspra-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <>
      <Barra titulo="Associados" sub={`Cadastro único · ${rows.length} pessoas · ${rows.filter((a) => a.situacao === 'ativo').length} ativas`}>
        <button className="btn" onClick={exportar}>
          <Download size={16} /> Excel
        </button>
        {pode && <LerFicha onPronto={(d) => setEdit({ situacao: 'ativo', corporacao: 'PMMS', graduacao: 'Sd', forma_pagamento: 'econsig', mensalidade: MENSALIDADE_PADRAO, dependentes: [], ...d })} />}
        {pode && (
          <button className="btn primario" onClick={() => setEdit({ situacao: 'ativo', corporacao: 'PMMS', graduacao: 'Sd', forma_pagamento: 'econsig', mensalidade: MENSALIDADE_PADRAO, dependentes: [] })}>
            <Plus size={16} /> Novo associado
          </button>
        )}
      </Barra>
      <div className="grade associados-indicadores" aria-label="Indicadores cadastrais">
        <button type="button" className="kpi pasta-kpi" aria-pressed={!cpfFiltro&&!corp&&!sit&&!q} onClick={()=>{setCpfFiltro('');setCorp('');setSit('');setQ('');}}><small>Total de cadastros</small><b>{loading||error?'—':rows.length}</b></button>
        <button type="button" className="kpi pasta-kpi" aria-pressed={cpfFiltro==='sem'} onClick={()=>{setCpfFiltro(cpfFiltro==='sem'?'':'sem');setCorp('');setSit('');setQ('');}}><small>Sem CPF</small><b>{loading||error?'—':semCpf}</b><small>{loading||error?'':rows.filter(a=>a.situacao==='ativo'&&statusCpf(a)==='sem').length+' ativos'}</small></button>
        <button type="button" className="kpi pasta-kpi" aria-pressed={cpfFiltro==='invalido'} onClick={()=>{setCpfFiltro(cpfFiltro==='invalido'?'':'invalido');setCorp('');setSit('');setQ('');}}><small>CPF inválido</small><b>{loading||error?'—':invalidos}</b></button>
        <button type="button" className="kpi pasta-kpi" aria-pressed={corp==='mantenedor'} onClick={()=>{setCorp(corp==='mantenedor'?'':'mantenedor');setCpfFiltro('');setSit('');setQ('');}}><small>Sócios mantenedores</small><b>{loading||error?'—':mantenedores}</b></button>
      </div>
      <div className="bloco associados-listagem">
        <div className="linha associados-filtros" style={{ marginBottom: 14 }}>
          <div className="busca" style={{ flex: 1 }}>
            <Search size={16} className="muted" />
            <input placeholder="Buscar por nome, CPF, matrícula ou batalhão" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input" style={{ width: 170 }} value={sit} onChange={(e) => setSit(e.target.value)}>
            <option value="">Todas as situações</option>
            {SITUACOES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="input" style={{ width: 140 }} value={corp} onChange={(e) => setCorp(e.target.value)}>
            <option value="">Todos os associados</option>
            <option value="PMMS">PMMS</option>
            <option value="CBMMS">CBMMS</option>
            <option value="mantenedor">Sócio mantenedor</option>
            <option value="sem_corporacao">Sem corporação informada</option>
          </select>
          <select className="input" aria-label="Filtrar por CPF" value={cpfFiltro} onChange={e=>setCpfFiltro(e.target.value)}><option value="">Todos os CPFs</option><option value="sem">Sem CPF</option><option value="invalido">CPF inválido</option><option value="valido">CPF válido</option></select>
        </div>
        <p className="muted peq-txt" aria-live="polite">{loading||error?'':lista.length+' cadastro(s) no filtro'}</p>
        {error?<p className="erro" role="alert">{error}</p>:loading ? <Vazio>Carregando…</Vazio> : (
          <div className="tabela-wrap">
            <table className="tabela tabela-assoc">
              <thead>
                <tr><th>Nome</th><th>CPF</th><th>Matrícula</th><th>Unidade</th><th>Pagamento</th><th>Situação</th><th></th></tr>
              </thead>
              <tbody>
                {lista.map((a) => (
                  <tr key={a.id} className="clicavel" onClick={() => setEdit(a)}>
                    <td><b>{a.graduacao} {a.nome}</b>{mantenedor(a)?<><br/><span className="tag verde">Sócio mantenedor</span></>:a.nome_guerra||a.corporacao?<><br/><small className="muted">{[a.nome_guerra,a.corporacao].filter(Boolean).join(' · ')}</small></>:null}</td>
                    <td>{statusCpf(a)==='sem'?<span className="tag vermelho">Sem CPF</span>:statusCpf(a)==='invalido'?<span className="tag laranja">CPF inválido</span>:maskCpf(a.cpf)}</td>
                    <td>{mantenedor(a)&&['MANTENEDOR','SOCIO MANTENEDOR'].includes(normName(a.matricula??''))?'—':a.matricula||'—'}</td>
                    <td>{a.unidade}</td>
                    <td>{a.forma_pagamento === 'econsig' ? 'Econsig' : a.forma_pagamento?.toUpperCase()}</td>
                    <td><Situacao s={a.situacao} />{a.situacao === 'inadimplente' && (() => { const e = ultimoEnvio(envios, a.id, 'cobranca'); return <small className={'cobranca-marca ' + (e ? 'ok' : 'pendente')}>{e ? 'Cobrado ' + fmtDate(e.enviado_em) : 'Não cobrado'}</small>; })()}</td>
                    <td onClick={(e) => e.stopPropagation()} style={{ whiteSpace: 'nowrap' }}>
                      <button className="icone-btn" title="Carteirinha" onClick={() => setCart(a)}><IdCard size={17} /></button>
                      {a.telefone && <a className="icone-btn" style={{ display: 'inline-grid' }} title="WhatsApp" target="_blank" rel="noreferrer" href={waLink(a.telefone, `Olá, ${a.nome_guerra || a.nome.split(' ')[0]}! Aqui é a ASPRA-MS.`)}><MessageCircle size={17} /></a>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!lista.length && <Vazio>Nenhum associado encontrado.</Vazio>}
          </div>
        )}
      </div>
      {edit && <AssociadoForm a={edit} pode={pode} u={u} todos={rows} onClose={() => setEdit(null)} />}
      {cart && (
        <Modal
          titulo={`Cartão de sócio · ${cart.nome}`}
          onClose={() => setCart(null)}
          base={pode && (
            <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={async () => {
              if (!confirm('Gerar um QR Code novo? O cartão antigo (impresso ou salvo no celular) deixa de valer.')) return;
              const novo = { ...cart, token_carteirinha: uid() };
              await save('associados', novo, u.nome);
              setCart(novo);
              flash('QR Code novo gerado. Envie o cartão atualizado ao associado.');
            }}>Reemitir QR Code</button>
          )}
        >
          <div style={{ display: 'grid', placeItems: 'center', gap: 10 }}>
            <CartaoVirtual key={cart.token_carteirinha} a={cart} porEquipe={pode ? u.nome : null} compacto />
            <p className="muted peq-txt" style={{ margin: 0, textAlign: 'center' }}>
              Situação atual: <Situacao s={cart.situacao} /> · o QR Code mostra “sócio ativo” só enquanto a situação for <b>ativo</b>.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}

export function AssociadoForm({ a, pode, u, todos, onClose, conferencia = false, onSaved }: { a: Partial<Associado>; pode: boolean; u: UsuarioEquipe; todos: Associado[]; onClose: () => void; conferencia?: boolean; onSaved?: () => void }) {
  const [f, setF] = useState<Partial<Associado>>(a);
  const [aba, setAba] = useState<'dados' | 'dep'>('dados');
  const [erro, setErro] = useState('');
  const [senhaApp, setSenhaApp] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [desfiliar, setDesfiliar] = useState(false);
  const diretores = useDiretores();
  const up = (p: Partial<Associado>) => setF((x) => ({ ...x, ...p }));
  const deps = f.dependentes ?? [];
  const historico=f.situacao==='desligado'||f.situacao==='falecido';
  const financeiro=regraMensalidade(f);
  const mensalidadeAtual=financeiro.mensalidade??f.mensalidade;
  const pagamentoAtual=financeiro.forma_pagamento??f.forma_pagamento;
  const setDep = (i: number, p: Partial<Dependente>) => up({ dependentes: deps.map((d, j) => (j === i ? { ...d, ...p } : d)) });

  const salvar = async () => {
    if (salvando || !pode) return;
    const cpf = onlyDigits(f.cpf);
    if (!f.nome?.trim()) return setErro('Informe o nome.');
    const semCpfPermitido = !!a.id && !cpf && !onlyDigits(a.cpf) && !senhaApp;
    if (!semCpfPermitido && !validCpf(cpf)) return setErro('CPF inválido.');
    if (conferencia && (a as Partial<Associado> & {auth_user_id?: string}).auth_user_id && cpf !== onlyDigits(a.cpf)) return setErro('Este cadastro já tem acesso vinculado. Altere o CPF pelo procedimento administrativo de correção de acesso.');
    const dup = cpf ? todos.find((x) => onlyDigits(x.cpf) === cpf && x.id !== f.id) : undefined;
    if (dup) return setErro(`Já existe um cadastro com este CPF: ${dup.nome}.`);
    setSalvando(true); setErro('');
    try {
      const prox = String(Math.max(2026000, ...todos.map((x) => Number(x.numero_carteirinha) || 0)) + 1);
      const dados = { ...f, ...regraMensalidade(f), cpf, telefone: normalizarCelularAssociado(f.telefone), numero_carteirinha: f.numero_carteirinha || prox, token_carteirinha: f.token_carteirinha || uid(), atualizado_em: nowIso() };
      if (conferencia && a.id && !DEMO) {
        // Envia apenas os campos alterados, sem recriar o registro nem regravar dados de acesso.
        const alteracoes = Object.fromEntries(Object.entries(dados).filter(([k,v]) => k !== 'id' && k !== 'auth_user_id' && k !== 'criado_em' && k !== 'token_carteirinha' && k !== 'numero_carteirinha' && JSON.stringify(v) !== JSON.stringify((a as Record<string, unknown>)[k])));
        for (const k of ['nascimento','filiado_em']) if (alteracoes[k] === '') alteracoes[k] = null;
        const { error } = await supabase!.from('associados').update(alteracoes).eq('id', a.id).select('id').single();
        if (error) throw error;
        flash('Associado salvo.'); onClose(); onSaved?.(); return;
      }
      const salvo = await save<Partial<Associado>>('associados', dados, u.nome);
      if (!a.id && salvo.id) await abrirTramite('inclusao', { id: salvo.id, nome: salvo.nome ?? '', indicado_por: salvo.indicado_por }, u.nome).catch((e) => flash('Sócio salvo, mas não foi possível enviar ao Presidente/Financeiro: ' + errMsg(e), true));
      if (!DEMO && senhaApp) {
        const { error } = await supabase!.functions.invoke('gerenciar-acesso', { body: { acao: 'definir_senha', cpf, senha: senhaApp, associado_id: salvo.id } });
        if (error) throw error;
      }
      flash(a.id ? 'Associado salvo.' : 'Sócio incluído. Enviado para assinatura do Presidente e inclusão no Econsig pelo Financeiro.');
      onClose(); onSaved?.();
    } catch (e) {
      setErro(errMsg(e));
    } finally { setSalvando(false); }
  };
  const excluir = async () => {
    if (!f.id || !confirm(`Excluir ${f.nome} do cadastro? Prefira marcar como "desligado" para manter o histórico.`)) return;
    await remove('associados', f.id, u.nome);
    flash('Cadastro excluído.');
    onClose();
  };

  return (
    <Modal
      titulo={f.id ? f.nome ?? 'Associado' : 'Novo associado'}
      onClose={() => { if (!salvando) onClose(); }}
      largo
      base={
        <>
          {f.id && pode && !conferencia && f.situacao !== 'desligado' && <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={() => setDesfiliar(true)}><UserMinus size={15} /> Desfiliar</button>}
          {f.id && u.admin && !conferencia && f.situacao === 'desligado' && <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={excluir}><Trash2 size={15} /> Excluir cadastro</button>}
          <button className="btn" disabled={salvando} onClick={onClose}>Cancelar</button>
          {pode && <button className="btn primario" disabled={salvando} onClick={salvar}>{salvando?'Salvando…':'Salvar'}</button>}
        </>
      }
    >
      <div className="seg" style={{ marginBottom: 18 }}>
        <button className={aba === 'dados' ? 'ativo' : ''} onClick={() => setAba('dados')}>Dados</button>
        <button className={aba === 'dep' ? 'ativo' : ''} onClick={() => setAba('dep')}>Dependentes ({deps.length})</button>
      </div>
      <fieldset disabled={!pode || salvando} style={{ border: 0, padding: 0, margin: 0 }}>
        {aba === 'dados' ? (
          <div className="grade g3">
            <Campo label="Nome completo" className="col2"><input value={f.nome ?? ''} onChange={(e) => up({ nome: e.target.value.toUpperCase() })} /></Campo>
            <Campo label="Gênero (opcional)" dica="Informação declarada pela pessoa."><select value={f.genero??''} onChange={e=>up({genero:(e.target.value||null) as Associado['genero']})}><option value="">Não cadastrado</option><option value="mulher">Mulher</option><option value="homem">Homem</option><option value="outro">Outro</option><option value="nao_informado">Prefiro não informar</option></select></Campo>
            <Campo label="Nome de guerra"><input value={f.nome_guerra ?? ''} onChange={(e) => up({ nome_guerra: e.target.value })} /></Campo>
            <Campo label="Categoria associativa"><select value={f.categoria_associativa??(mantenedor(f)?'mantenedor':'')} onChange={e=>up({categoria_associativa:e.target.value==='mantenedor'?'mantenedor':null,...(['MANTENEDOR','SOCIO MANTENEDOR'].includes(normName(f.matricula??''))?{matricula:''}:{})})}><option value="">Não classificada</option><option value="mantenedor">Sócio mantenedor</option></select></Campo>
            <Campo label="CPF"><input value={maskCpf(f.cpf ?? '')} onChange={(e) => up({ cpf: e.target.value })} /></Campo>
            <Campo label="Matrícula"><input value={f.matricula ?? ''} onChange={(e) => up({ matricula: e.target.value })} /></Campo>
            <Campo label="Nascimento"><input type="date" value={f.nascimento ?? ''} onChange={(e) => up({ nascimento: e.target.value })} /></Campo>
            <Campo label="Corporação">
              <select value={f.corporacao??''} onChange={(e) => up({ corporacao: (e.target.value||null) as Associado['corporacao'] })}><option value="">Não informada / não se aplica</option><option>PMMS</option><option>CBMMS</option></select>
            </Campo>
            <Campo label="Graduação">
              <select value={f.graduacao??''} onChange={(e) => up({ graduacao: e.target.value })}><option value="">Não se aplica / não informada</option>{GRADUACOES.map((g) => <option key={g}>{g}</option>)}</select>
            </Campo>
            <Campo label="Unidade / batalhão"><input value={f.unidade ?? ''} onChange={(e) => up({ unidade: e.target.value })} /></Campo>
            <Campo label="Situação funcional">
              <select value={f.situacao_funcional ?? 'ativa'} onChange={(e) => up({ situacao_funcional: e.target.value as Associado['situacao_funcional'] })}>
                <option value="ativa">Ativa</option><option value="reserva">Reserva</option><option value="reformado">Reformado</option><option value="pensionista">Pensionista</option>
              </select>
            </Campo>
            <Campo label="WhatsApp" dica="DDD 67 e nono dígito serão acrescentados quando faltarem."><input inputMode="tel" value={maskPhone(f.telefone ?? '')} onChange={(e) => up({ telefone: e.target.value })} onBlur={() => up({telefone: normalizarCelularAssociado(f.telefone)})} /></Campo>
            <Campo label="E-mail"><input type="email" value={f.email ?? ''} onChange={(e) => up({ email: e.target.value })} /></Campo>
            <Campo label="Cidade"><input value={f.cidade ?? ''} onChange={(e) => up({ cidade: e.target.value })} /></Campo>
            <Campo label="Endereço" className="col2"><input value={f.endereco ?? ''} onChange={(e) => up({ endereco: e.target.value })} /></Campo>
            <Campo label="Situação na associação">
              <select value={f.situacao} onChange={(e) => up({ situacao: e.target.value as Sit })}>{SITUACOES.map((s) => <option key={s}>{s}</option>)}</select>
            </Campo>
            <Campo label="Forma de pagamento">
              <select value={pagamentoAtual??''} disabled={!historico&&mantenedor(f)} onChange={(e) => up({ forma_pagamento: e.target.value as Associado['forma_pagamento'] })}>
                {historico&&<option value="">Não informado</option>}<option value="econsig">Econsig (folha)</option><option value="pix">Pix</option>{historico&&<option value="boleto">Boleto (histórico)</option>}
              </select>
            </Campo>
            <Campo label="Mensalidade (R$)" dica={historico?'Valor histórico':mantenedor(f)?'Sócio mantenedor · Pix':'Valor padrão vigente'}><input type="number" step="0.01" value={mensalidadeAtual ?? ''} readOnly={!historico} onChange={(e) => up({ mensalidade: Number(e.target.value) })} /></Campo>
            <Campo label="Filiado em"><input type="date" value={f.filiado_em ?? ''} onChange={(e) => up({ filiado_em: e.target.value })} /></Campo>
            <Campo label="Indicado por" dica="Diretor que trouxe o associado"><select value={f.indicado_por ?? ''} onChange={(e) => up({ indicado_por: e.target.value || null })}><option value="">Ninguém / não informado</option>{f.indicado_por && !diretores.some((d) => d.nome === f.indicado_por) && <option>{f.indicado_por}</option>}{diretores.map((d) => <option key={d.id}>{d.nome}</option>)}</select></Campo>
            <Campo label="Ficha de filiação (PDF)" dica="Ficha em papel assinada e escaneada"><FichaPdf valor={f.ficha_filiacao} onChange={(v) => up({ ficha_filiacao: v })} /></Campo>
            {f.situacao === 'desligado' && f.desfiliado_em && <Campo label="Desfiliação" className="col2"><div className="peq-txt">{fmtDate(f.desfiliado_em)}{f.motivo_desfiliacao ? ' · ' + f.motivo_desfiliacao : ''} {f.ficha_desfiliacao && <AbrirFicha valor={f.ficha_desfiliacao} rotulo="Abrir ficha de desfiliação" />}</div></Campo>}
            <Campo label="Observações" className="col2"><input value={f.observacoes ?? ''} onChange={(e) => up({ observacoes: e.target.value })} /></Campo>
            {!DEMO && !conferencia && (
              <Campo label="Senha do app (acesso do associado)" dica="Defina para o primeiro acesso; o associado entra com CPF e esta senha">
                <input type="password" value={senhaApp} onChange={(e) => setSenhaApp(e.target.value)} autoComplete="new-password" />
              </Campo>
            )}
            <Campo label="Nº carteirinha" dica="Gerado ao salvar"><input readOnly={conferencia} value={f.numero_carteirinha ?? ''} onChange={(e) => up({ numero_carteirinha: e.target.value })} /></Campo>
          </div>
        ) : (
          <div className="grade">
            {deps.map((d, i) => (
              <div className="grade g4" key={i} style={{ alignItems: 'end' }}>
                <Campo label="Nome"><input value={d.nome} onChange={(e) => setDep(i, { nome: e.target.value })} /></Campo>
                <Campo label="Parentesco">
                  <select value={d.parentesco} onChange={(e) => setDep(i, { parentesco: e.target.value })}>
                    {['Cônjuge', 'Companheiro(a)', 'Filho(a)', 'Enteado(a)', 'Pai/Mãe', 'Outro'].map((p) => <option key={p}>{p}</option>)}
                  </select>
                </Campo>
                <Campo label="Nascimento"><input type="date" value={d.nascimento ?? ''} onChange={(e) => setDep(i, { nascimento: e.target.value })} /></Campo>
                <button className="btn perigo" type="button" onClick={() => up({ dependentes: deps.filter((_, j) => j !== i) })}><Trash2 size={15} /> Remover</button>
              </div>
            ))}
            {!deps.length && <p className="muted">Nenhum dependente cadastrado.</p>}
            <button className="btn" type="button" style={{ justifySelf: 'start' }} onClick={() => up({ dependentes: [...deps, { nome: '', parentesco: 'Filho(a)' }] })}><Plus size={15} /> Adicionar dependente</button>
          </div>
        )}
      </fieldset>
      {f.criado_em && <p className="muted peq-txt" style={{ marginTop: 16, marginBottom: 0 }}>Cadastrado em {fmtDate(f.criado_em)}{f.atualizado_em ? ` · atualizado em ${fmtDate(f.atualizado_em)}` : ''}</p>}
      {erro && <div className="erro" style={{ marginTop: 12 }}>{erro}</div>}
      {desfiliar && <DesfiliarModal a={f} u={u} onClose={() => setDesfiliar(false)} onFeito={() => { setDesfiliar(false); onClose(); onSaved?.(); }} />}
    </Modal>
  );
}

function AbrirFicha({ valor, rotulo = 'Abrir ficha' }: { valor: string; rotulo?: string }) {
  return <button type="button" className="btn peq" onClick={async () => { try { window.open(await linkDocumento(valor), '_blank', 'noopener'); } catch (e) { flash(errMsg(e)); } }}><FileText size={14} /> {rotulo}</button>;
}

function FichaPdf({ valor, onChange }: { valor?: string | null; onChange: (v: string | null) => void }) {
  const [enviando, setEnviando] = useState(false);
  return (
    <div className="linha" style={{ gap: 6, flexWrap: 'wrap' }}>
      <label className="btn peq">{enviando ? 'Enviando…' : valor ? 'Trocar PDF' : 'Anexar PDF'}<input type="file" accept="application/pdf" hidden disabled={enviando} onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setEnviando(true); try { onChange(await uploadFicha(file)); flash('Ficha anexada. Clique em Salvar.'); } catch (err) { flash(errMsg(err)); } finally { setEnviando(false); } }} /></label>
      {valor && <AbrirFicha valor={valor} />}
    </div>
  );
}

function DesfiliarModal({ a, u, onClose, onFeito }: { a: Partial<Associado>; u: UsuarioEquipe; onClose: () => void; onFeito: () => void }) {
  const [data, setData] = useState(new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Campo_Grande' }));
  const [motivo, setMotivo] = useState('');
  const [ficha, setFicha] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const confirmar = async () => {
    if (!motivo.trim()) return setErro('Informe o motivo.');
    if (!ficha && !confirm('Desfiliar sem anexar a ficha de desfiliação?')) return;
    setBusy(true); setErro('');
    try {
      await abrirTramite('desfiliacao', { id: a.id!, nome: a.nome ?? '' }, u.nome, { data, motivo: motivo.trim(), ficha });
      flash('Pedido de desfiliação aberto. Segue para conferência do Jurídico, assinatura do Presidente e exclusão do Econsig.');
      onFeito();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo={`Desfiliar ${a.nome ?? ''}`} onClose={onClose} base={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn perigo" disabled={busy} onClick={confirmar}>{busy ? 'Enviando…' : 'Abrir desfiliação'}</button></>}>
      <div className="grade">
        <p className="muted peq-txt" style={{ margin: 0 }}>O pedido segue para o Jurídico (conferir demandas em andamento), depois para assinatura do Presidente. Com a assinatura, o sócio passa a "desligado" e o Financeiro o exclui do Econsig. O histórico fica guardado.</p>
        <Campo label="Data da desfiliação"><input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
        <Campo label="Motivo"><select value={motivo} onChange={(e) => setMotivo(e.target.value)}><option value="">Selecione</option>{['A pedido do associado', 'Falecimento', 'Exclusão por inadimplência', 'Exclusão disciplinar (estatuto)', 'Outro'].map((m) => <option key={m}>{m}</option>)}</select></Campo>
        <Campo label="Ficha de desfiliação (PDF)" dica="Pedido assinado pelo associado"><FichaPdf valor={ficha} onChange={setFicha} /></Campo>
        {erro && <div className="erro">{erro}</div>}
      </div>
    </Modal>
  );
}
