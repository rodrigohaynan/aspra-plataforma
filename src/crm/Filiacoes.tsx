import { abrirTramite } from '../lib/tramites';
import { useEffect, useState } from 'react';
import { Check, FileText, MessageCircle, X } from 'lucide-react';
import { flash, Modal, Situacao, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { errMsg, fmtDate, fmtTime, maskCpf, maskPhone, onlyDigits, todayIso, waLink, uid } from '../lib/format';
import { decidirFiliacao, linkDocumento, save, useTable, useDiretores } from '../lib/store';
import type { Associado, Filiacao, Modelo, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

export function Filiacoes({ u }: { u: UsuarioEquipe }) {
  const { rows } = useTable<Filiacao>('filiacoes');
  const { rows: assoc, loading: carregandoAssoc, error: erroAssoc } = useTable<Associado>('associados');
  const { rows: modelos } = useTable<Modelo>('modelos');
  const [aba, setAba] = useState<'recebida' | 'aprovada' | 'recusada'>('recebida');
  const [sel, setSel] = useState<Filiacao | null>(null);
  const [conferida, setConferida] = useState(false);
  const [busy, setBusy] = useState(false);
  const [indicado, setIndicado] = useState('');
  const diretores = useDiretores();
  useEffect(() => { setConferida(false); setIndicado(sel?.indicado_por ?? ''); }, [sel?.id]);
  const pode = podeEditar(u, 'filiacoes');
  const lista = rows.filter((f) => f.status === aba);

  const aprovar = async (f: Filiacao) => {
    if (busy || !conferida || carregandoAssoc || erroAssoc) return;
    const cpf = onlyDigits(f.cpf);
    const ja = assoc.find((a) => onlyDigits(a.cpf) === cpf);
    if (ja) return flash('Já existe associado com este CPF. Confira o cadastro existente; não será sobrescrito automaticamente.', true);
    setBusy(true);
    try {
      const prox = String(Math.max(2026000, ...assoc.map((x) => Number(x.numero_carteirinha) || 0)) + 1);
      const novoSocio = await save<Partial<Associado>>(
        'associados',
        {
          nome: f.nome,
          nome_guerra: f.nome_guerra,
          genero: f.genero ?? null,
          cpf,
          matricula: f.matricula,
          graduacao: f.graduacao,
          corporacao: f.corporacao,
          unidade: f.unidade,
          situacao_funcional: f.situacao_funcional as Associado['situacao_funcional'],
          nascimento: f.nascimento,
          telefone: f.telefone,
          email: f.email,
          cidade: f.cidade,
          endereco: [f.endereco, f.numero_endereco, f.complemento, f.bairro, f.uf, f.cep ? 'CEP '+f.cep : ''].filter(Boolean).join(', '),
          forma_pagamento: 'econsig',
          mensalidade: 89.18,
          situacao: 'ativo',
          filiado_em: todayIso(),
          numero_carteirinha: prox,
          token_carteirinha: uid(),
          dependentes: f.dependentes ?? [],
          ...(indicado ? { indicado_por: indicado } : {}),
        },
        u.nome,
      );
      await decidirFiliacao(f.id, 'aprovada', u.nome);
      if (novoSocio.id) await abrirTramite('inclusao', { id: novoSocio.id, nome: novoSocio.nome ?? f.nome, indicado_por: novoSocio.indicado_por }, u.nome, { obs: 'Filiação online' }).catch(() => undefined);
      flash('Filiação aprovada. Sócio incluído e enviado para assinatura do Presidente e inclusão no Econsig.');
      const texto = (modelos.find((m) => m.tipo === 'boas_vindas')?.texto ?? 'Bem-vindo(a) à ASPRA-MS, {nome}!').replace('{nome}', f.nome.split(' ')[0]);
      window.open(waLink(f.telefone, texto), '_blank');
      setSel(null);
    } catch (e) {
      flash(errMsg(e), true);
    } finally { setBusy(false); }
  };
  const recusar = async (f: Filiacao) => {
    const motivo = prompt('Motivo da recusa (fica registrado):');
    if (motivo === null) return;
    if (busy) return;
    setBusy(true);
    try { await decidirFiliacao(f.id, 'recusada', u.nome, motivo); flash('Filiação recusada.'); setSel(null); }
    catch(e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };

  return (
    <>
      <Barra titulo="Filiações pelo site" sub="Pedidos feitos no formulário online. Ao aprovar, o associado entra no cadastro único." />
      <div className="seg" style={{ marginBottom: 16 }}>
        {(['recebida', 'aprovada', 'recusada'] as const).map((s) => (
          <button key={s} className={aba === s ? 'ativo' : ''} onClick={() => setAba(s)}>
            {s === 'recebida' ? 'Aguardando' : s === 'aprovada' ? 'Aprovadas' : 'Recusadas'} ({rows.filter((f) => f.status === s).length})
          </button>
        ))}
      </div>
      <div className="bloco">
        <div className="tabela-wrap">
          <table className="tabela">
            <thead><tr><th>Nome</th><th>CPF</th><th>Unidade</th><th>Assinatura</th><th>Recebida</th><th>Documento</th></tr></thead>
            <tbody>
              {lista.map((f) => (
                <tr key={f.id} className="clicavel" onClick={() => setSel(f)}>
                  <td><b>{f.graduacao} {f.nome}</b><br /><small className="muted">{f.corporacao} · {f.cidade}</small></td>
                  <td>{maskCpf(f.cpf)}</td>
                  <td>{f.unidade}</td>
                  <td>{f.assinatura_foto ? <span className="tag verde">Enviada</span> : <span className="tag laranja">Pendente</span>}</td>
                  <td>{fmtDate(f.criado_em)} {fmtTime(f.criado_em)}</td>
                  <td>{f.documento_foto ? <span className="tag verde">{ehPdf(f.documento_foto) ? "PDF" : f.documento_verso ? "Frente e verso" : "Imagem"}</span> : <span className="muted">Não anexado</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!lista.length && <Vazio>Nada por aqui.</Vazio>}
        </div>
      </div>
      {sel && (
        <Modal
          titulo={sel.nome}
          onClose={() => setSel(null)}
          base={
            <>
              <a className="btn" style={{ marginRight: 'auto' }} href={waLink(sel.telefone, `Olá, ${sel.nome.split(' ')[0]}! Aqui é a secretaria da ASPRA-MS, sobre o seu pedido de filiação.`)} target="_blank" rel="noreferrer">
                <MessageCircle size={15} /> WhatsApp
              </a>
              {pode && sel.status === 'recebida' && (
                <>
                  <button className="btn perigo" disabled={busy} onClick={() => recusar(sel)}><X size={15} /> Recusar</button>
                  <button className="btn primario" disabled={busy || !conferida || carregandoAssoc || !!erroAssoc} onClick={() => aprovar(sel)}><Check size={15} /> Aprovar filiação</button>
                </>
              )}
            </>
          }
        >
          <div className="grade g2">
            <div className="lista-simples">
              <div><span className="muted" style={{ width: 120 }}>Situação</span><Situacao s={sel.status} /></div>
              <div><span className="muted" style={{ width: 120 }}>CPF</span>{maskCpf(sel.cpf)}</div>
              <div><span className="muted" style={{ width: 120 }}>Nascimento</span>{fmtDate(sel.nascimento)}</div>
              <div><span className="muted" style={{ width: 120 }}>Corporação</span>{sel.corporacao} · {sel.graduacao}</div>
              <div><span className="muted" style={{ width: 120 }}>Matrícula</span>{sel.matricula || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>Unidade</span>{sel.unidade || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>WhatsApp</span>{maskPhone(sel.telefone)}</div>
              <div><span className="muted" style={{ width: 120 }}>E-mail</span>{sel.email || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>Endereço</span>{[sel.endereco, [sel.cidade,sel.uf].filter(Boolean).join('/')].filter(Boolean).join(' · ')}</div>
              <div><span className="muted" style={{ width: 120 }}>RG</span>{sel.rg || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>Nome de guerra</span>{sel.nome_guerra || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>Estado civil</span>{sel.estado_civil || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>Escolaridade</span>{[sel.escolaridade,sel.area_formacao].filter(Boolean).join(' · ') || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>Endereço complementar</span>{[sel.numero_endereco,sel.complemento,sel.bairro,sel.cep].filter(Boolean).join(' · ') || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>Telefone alternativo</span>{sel.telefone_alternativo || '—'}</div>
              <div><span className="muted" style={{ width: 120 }}>Mensalidade</span>Econsig (exceções: Diretoria Financeira)</div>
              {sel.termo_versao === 'aspra-filiacao-v2' && <div><span className="muted" style={{ width: 120 }}>LGPD / imagem</span>Aceitou LGPD · {sel.autoriza_imagem ? 'Autoriza uso de imagem' : 'Não autoriza uso de imagem'}</div>}
              <div><span className="muted" style={{ width: 120 }}>Indicado por</span>{pode && sel.status === 'recebida' ? <select value={indicado} onChange={(e) => setIndicado(e.target.value)} style={{ maxWidth: 240 }}><option value="">Ninguém / não informado</option>{indicado && !diretores.some((d) => d.nome === indicado) && <option>{indicado}</option>}{diretores.map((d) => <option key={d.id}>{d.nome}</option>)}</select> : sel.indicado_por || '—'}</div>
              {sel.motivo && <div><span className="muted" style={{ width: 120 }}>Motivo</span>{sel.motivo}</div>}
            </div>
            <div className="grade">
              <b>Documento funcional</b>
              {sel.documento_foto ? <>
                <Documento refArq={sel.documento_foto} titulo={ehPdf(sel.documento_foto) ? "Documento funcional em PDF" : "Frente do documento"} />
                {sel.documento_verso && <Documento refArq={sel.documento_verso} titulo="Verso do documento" />}
              </> : (
                <div className="upload" style={{ cursor: 'default' }}><b>Nenhum documento anexado</b><small className="muted">Envio opcional. Confirme a identidade por meio confiável e solicite o documento, se necessário.</small></div>
              )}
            </div>
          </div>
          <div className="grade" style={{marginTop:16}}>
            <div className="bloco"><b>Dependentes</b>{sel.dependentes?.length ? sel.dependentes.map((d,i)=><p key={i}>{d.nome} · {d.parentesco}</p>) : <p className="muted">Nenhum informado.</p>}</div>
            <div className="bloco"><b>Requerimento e assinatura</b>
              {sel.termo_texto ? <p style={{whiteSpace:'pre-wrap'}}>{sel.termo_texto}</p> : <p className="muted">Pedido anterior ao novo formulário. Solicite a ficha assinada.</p>}
              <p>Registro: {sel.assinado_em ? fmtDate(sel.assinado_em)+' '+fmtTime(sel.assinado_em) : 'Não registrado'}</p>
              {sel.assinatura_foto ? <Documento refArq={sel.assinatura_foto} /> : <p className="muted">Sem assinatura digitalizada.</p>}
              {sel.identidade_conferida && <p>Identidade conferida em {sel.conferido_em ? fmtDate(sel.conferido_em)+' '+fmtTime(sel.conferido_em) : 'data não registrada'}.</p>}
            </div>
            {pode && sel.status==='recebida' && <label className="check"><input type="checkbox" checked={conferida} onChange={e=>setConferida(e.target.checked)} disabled={busy}/><span>Conferi a identidade e o vínculo funcional por meio confiável, a assinatura ou ficha assinada e confirmei o pedido diretamente com o requerente.</span></label>}
          </div>
        </Modal>
      )}
    </>
  );
}

function ehPdf(refArq: string) {
  return /^data:application\/pdf[;,]/i.test(refArq) || /\.pdf(?:[?#]|$)/i.test(refArq);
}

function Documento({ refArq, titulo = 'Assinatura' }: { refArq: string; titulo?: string }) {
  const [url, setUrl] = useState('');
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let ativo = true;
    setUrl(''); setErro(false);
    linkDocumento(refArq).then(u => { if (ativo) setUrl(u); }).catch(() => { if (ativo) setErro(true); });
    return () => { ativo = false; };
  }, [refArq]);
  if (erro) return <div className="upload" style={{ cursor: 'default' }}>Não foi possível abrir {titulo.toLowerCase()}.</div>;
  if (!url) return <div className="upload" style={{ cursor: 'default' }}>Abrindo documento…</div>;
  return <div className="grade" style={{gap:6}}>
    {ehPdf(refArq) ? <a className="btn" href={url} target="_blank" rel="noopener noreferrer" download={url.startsWith('data:') ? 'identidade-funcional.pdf' : undefined}><FileText size={18}/> Abrir PDF</a> :
      <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={titulo} style={{ borderRadius: 12, border: '1px solid var(--linha)', maxWidth:'100%', maxHeight:320, objectFit:'contain' }} /></a>}
    <small className="muted">{titulo}</small>
  </div>;
}
