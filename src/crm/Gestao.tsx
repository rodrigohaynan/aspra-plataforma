import { BotaoAvisar } from '../components/AvisosCelular';
import { baixarOficioDocx, linhasCorpo } from '../lib/oficioDocx';
import { aplicarTratamento, detectarGenero, generoDoOficio } from '../lib/tratamento';
import { useState } from 'react';
import { FileText, ImagePlus, Plus, Printer, Trash2 } from 'lucide-react';
import { Campo, flash, Modal, Situacao, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { compressImage, enquadramentoParceiro, errMsg, fmtDate, fmtDateLong } from '../lib/format';
import { remove, save, uploadImagem, useDiretores, useTable } from '../lib/store';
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
          <button className="btn primario" onClick={() => setEdit({ ano, setor: u.setor, assinante: 'Eduardo Ferreira dos Santos', cargo_assinante: 'Presidente da ASPRA-MS', tratamento: 'auto', status: 'rascunho', corpo: 'Senhor(a),\n\nA Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul – ASPRA-MS vem, respeitosamente, …\n\nAtenciosamente,' })}>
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
              <button className="btn" onClick={() => baixarOficioDocx(ver).catch((e) => flash(errMsg(e), true))}><FileText size={15} /> Word (.docx)</button>
              <button className="btn primario" onClick={() => imprimirOficio(ver)}><Printer size={15} /> Imprimir / PDF</button>
            </>
          }
        >
          <FolhaOficio o={ver} />
        </Modal>
      )}
    </>
  );
}

/** Conteúdo do ofício (o papel timbrado entra como fundo da folha). */
function ConteudoOficio({ o }: { o: Oficio }) {
  const g = generoDoOficio(o);
  return (
    <>
      <p><b>Ofício nº {String(o.numero).padStart(3, '0')}/{o.ano}/ASPRA-MS</b></p>
      <p style={{ textAlign: 'right', marginBottom: '1.4em' }}>Campo Grande – MS, {fmtDateLong(o.criado_em)}.</p>
      <p>
        {aplicarTratamento('A Sua Senhoria o(a) Senhor(a)', g)}
        <br />
        <b>{o.destinatario}</b>
        {o.cargo_destinatario && <><br />{o.cargo_destinatario}</>}
        {o.endereco_destinatario?.trim() && o.endereco_destinatario.trim().split('\n').map((l, i) => <span key={i}><br />{l.trim()}</span>)}
      </p>
      <p><b>Assunto:</b> {o.assunto}</p>
      {linhasCorpo(aplicarTratamento(o.corpo, g)).map((l, i) => (l ? <p key={i} className="paragrafo">{l}</p> : <p key={i} className="linha-vazia">&nbsp;</p>))}
      <p className="assinatura">
        ______________________________________
        <br />
        <b>{o.assinante}</b>
        <br />
        {o.cargo_assinante?.trim() || 'ASPRA-MS'}
      </p>
    </>
  );
}

function FolhaOficio({ o }: { o: Oficio }) {
  return <div className="oficio-folha"><div className="oficio-conteudo"><ConteudoOficio o={o} /></div></div>;
}

/** Impressão/PDF idêntica ao papel timbrado: fundo em todas as páginas e espaço reservado para cabeçalho e rodapé. */
function imprimirOficio(o: Oficio) {
  const conteudo = document.querySelector('.oficio-conteudo')?.innerHTML ?? '';
  const w = window.open('', '_blank');
  if (!w) return flash('Libere as janelas (pop-up) para imprimir.', true);
  const fundo = `${location.origin}/brand/timbrado-a4.jpg`;
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ofício ${String(o.numero).padStart(3, '0')}-${o.ano} ASPRA-MS</title><style>
@font-face { font-family: 'Tinos'; src: url('${location.origin}/fonts/tinos-latin-400-normal.woff2') format('woff2'); font-weight: 400; }
@font-face { font-family: 'Tinos'; src: url('${location.origin}/fonts/tinos-latin-700-normal.woff2') format('woff2'); font-weight: 700; }
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: 'Times New Roman', Tinos, Times, serif; font-size: 12pt; line-height: 1.72; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.fundo { position: fixed; top: 0; left: 0; width: 210mm; height: 297mm; z-index: -1; }
table { width: 210mm; border-collapse: collapse; }
td { padding: 0 14.1mm 0 30mm; vertical-align: top; }
.cab { height: 52mm; } .rod { height: 34mm; }
p { margin: 0 0 8pt; } .paragrafo, .linha-vazia { margin: 0; } .paragrafo { text-align: justify; text-indent: 2cm; }
.assinatura { text-align: center; margin-top: 40pt; break-inside: avoid; }
.np { position: fixed; top: 8px; right: 8px; } @media print { .np { display: none; } }
@media screen { body { background: #888; } .pagina-tela { width: 210mm; margin: 0 auto; background: #fff; } .fundo { position: absolute; } }
</style></head><body><button class="np" onclick="print()">Imprimir / salvar PDF</button>
<div class="pagina-tela" style="position:relative"><img class="fundo" src="${fundo}" alt="">
<table><thead><tr><td class="cab"></td></tr></thead><tfoot><tr><td class="rod"></td></tr></tfoot><tbody><tr><td>${conteudo}</td></tr></tbody></table></div>
<script>const f=document.querySelector('.fundo');Promise.all([document.fonts.ready,f.complete?0:new Promise(r=>f.onload=r)]).then(()=>setTimeout(()=>print(),300));<\/script>
</body></html>`);
  w.document.close();
}

function OficioForm({ o, u, onClose }: { o: Partial<Oficio>; u: UsuarioEquipe; onClose: () => void }) {
  const [f, setF] = useState(o);
  const [erro, setErro] = useState('');
  const diretores = useDiretores();
  const up = (p: Partial<Oficio>) => setF((x) => ({ ...x, ...p }));
  const salvar = async () => {
    if (!f.destinatario?.trim() || !f.assunto?.trim()) return setErro('Preencha destinatário e assunto.');
    try {
      const s = await save('oficios', f, u.nome);
      flash(`Ofício ${s.numero ?? ''}/${s.ano} salvo.`);
      onClose();
    } catch (e) {
      const m = errMsg(e);
      setErro(/duplicate|unique/i.test(m) ? `O número ${f.numero}/${f.ano} já foi usado. Deixe em branco para numerar automaticamente.` : m);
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
        {!f.id && <Campo label="Número do ofício" dica="Deixe em branco para usar o próximo número automático. Preencha só para registrar um ofício já emitido em papel."><input type="number" min={1} value={f.numero ?? ''} onChange={(e) => up({ numero: e.target.value ? Number(e.target.value) : undefined })} placeholder="Automático" /></Campo>}
        <Campo label="Destinatário"><input value={f.destinatario ?? ''} onChange={(e) => up({ destinatario: e.target.value })} placeholder="Nome ou órgão" /></Campo>
        <Campo label="Cargo / órgão"><input value={f.cargo_destinatario ?? ''} onChange={(e) => up({ cargo_destinatario: e.target.value })} /></Campo>
        <Campo label="Endereço do órgão" className="col2" dica="Sai abaixo do cargo, no bloco do destinatário. Use Enter para quebrar linha."><textarea rows={2} value={f.endereco_destinatario ?? ''} onChange={(e) => up({ endereco_destinatario: e.target.value })} placeholder="Ex.: Av. Desembargador Leão Neto do Carmo, s/n – Parque dos Poderes, Campo Grande – MS, CEP 79031-902" /></Campo>
        <Campo label="Assunto" className="col2"><input value={f.assunto ?? ''} onChange={(e) => up({ assunto: e.target.value })} /></Campo>
        <Campo label="Texto" className="col2"><textarea style={{ minHeight: 220 }} value={f.corpo ?? ''} onChange={(e) => up({ corpo: e.target.value })} /></Campo>
        <Campo label="Setor"><select value={f.setor} onChange={(e) => up({ setor: e.target.value })}>{SETORES.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
        <Campo label="Quem assina" dica="Escolha da lista para preencher o cargo"><input list="oficio-assinantes" value={f.assinante ?? ''} onChange={(e) => { const nome = e.target.value; const d = diretores.find((x) => x.nome.toLowerCase() === nome.trim().toLowerCase()); up({ assinante: nome, ...(d?.cargo ? { cargo_assinante: `${d.cargo} da ASPRA-MS` } : {}) }); }} /><datalist id="oficio-assinantes">{diretores.map((d) => <option key={d.id} value={d.nome}>{d.cargo ?? ''}</option>)}</datalist></Campo>
        <Campo label="Cargo de quem assina" dica="Sai embaixo do nome"><input value={f.cargo_assinante ?? ''} onChange={(e) => up({ cargo_assinante: e.target.value })} placeholder="Ex.: Presidente da ASPRA-MS" /></Campo>
        <Campo label="Tratamento do destinatário" dica={'Troca "Senhor(a)", "o(a)", "Prezado(a)" pela forma certa'}><select value={f.tratamento ?? 'auto'} onChange={(e) => up({ tratamento: e.target.value as Oficio['tratamento'] })}><option value="auto">Automático ({({ m: 'masculino', f: 'feminino' } as Record<string, string>)[detectarGenero(f.cargo_destinatario, f.destinatario) ?? ''] ?? 'não identificado: mantém (a)'})</option><option value="m">Masculino</option><option value="f">Feminino</option><option value="manter">Manter "(a)"</option></select></Campo>
        <Campo label="Prazo de resposta" dica="Gera lembrete no painel"><input type="date" value={f.prazo_resposta ?? ''} onChange={(e) => up({ prazo_resposta: e.target.value || undefined })} /></Campo>
        <Campo label="Situação"><select value={f.status} onChange={(e) => up({ status: e.target.value as Oficio['status'] })}><option value="rascunho">Rascunho</option><option value="enviado">Enviado</option><option value="respondido">Respondido</option></select></Campo>
      </div>
      {erro && <div className="erro" style={{ marginTop: 10 }}>{erro}</div>}
    </Modal>
  );
}

// ---------------- Parceiros ----------------
/** Oferta que cita só um ano já passado (ex.: "IR 2025"). É um aviso: nada é apagado nem ocultado sozinho. */
function ofertaAntiga(p: Parceiro) {
  const anos = [p.desconto, p.descricao].join(' ').match(/\b20[2-9]\d\b/g)?.map(Number) ?? [];
  const maior = Math.max(0, ...anos);
  return p.ativo && maior && maior < new Date().getFullYear() ? maior : 0;
}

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
                    <td>{p.desconto}{ofertaAntiga(p) && <><br /><span className="tag vermelho">Conferir: oferta de {ofertaAntiga(p)}</span></>}</td>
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
  const [busy, setBusy] = useState(false);
  const [carregandoLogo, setCarregandoLogo] = useState(false);
  const up = (x: Partial<Parceiro>) => setF((y) => ({ ...y, ...x }));
  const salvar = async () => {
    if (busy || carregandoLogo) return;
    if (!f.nome?.trim()) return flash('Informe o nome.', true);
    setBusy(true);
    try {
      const logo = f.logo ? await uploadImagem(f.logo, 'parceiros') : undefined;
      await save('parceiros', { ...f, logo, desconto: f.desconto ?? '' }, u.nome);
      flash('Parceiro salvo.');
      onClose();
    } catch (e) {
      flash(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      titulo={f.id ? f.nome ?? 'Parceiro' : 'Novo parceiro'}
      onClose={onClose}
      base={pode && (
        <>
          {f.id && <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={async () => { if (confirm('Excluir parceiro?')) { await remove('parceiros', f.id!, u.nome); onClose(); } }}><Trash2 size={15} /> Excluir</button>}
          {p.id && p.ativo && <BotaoAvisar tipo="parceiro" id={p.id} nome={p.nome ?? ''} />}
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primario" disabled={busy || carregandoLogo} onClick={salvar}>{busy ? "Salvando…" : "Salvar"}</button>
        </>
      )}
    >
      <fieldset disabled={!pode || busy} style={{ border: 0, padding: 0, margin: 0 }} className="grade g2">
        <Campo label="Nome"><input value={f.nome ?? ''} onChange={(e) => up({ nome: e.target.value })} /></Campo>
        <Campo label="Categoria">
          <input list="cats-parceiro" value={f.categoria ?? ''} onChange={(e) => up({ categoria: e.target.value })} />
          <datalist id="cats-parceiro">{['Saúde e bem-estar', 'Lazer', 'Educação', 'Serviços', 'Alimentação', 'Automotivo', 'Comércio'].map((c) => <option key={c} value={c} />)}</datalist>
        </Campo>
        <Campo label="Desconto / benefício"><input value={f.desconto ?? ''} onChange={(e) => up({ desconto: e.target.value })} placeholder="Ex.: até 50% na matrícula" /></Campo>
        <Campo label="Cidade"><input value={f.cidade ?? ''} onChange={(e) => up({ cidade: e.target.value })} /></Campo>
        <Campo label="Descrição" className="col2"><textarea rows={5} value={f.descricao ?? ''} onChange={(e) => up({ descricao: e.target.value })} /></Campo>
        <Campo label="Telefone"><input value={f.telefone ?? ''} onChange={(e) => up({ telefone: e.target.value })} /></Campo>
        <Campo label="Site / Instagram"><input value={f.site ?? ''} onChange={(e) => up({ site: e.target.value })} /></Campo>
        <Campo label="Início do contrato"><input type="date" value={f.contrato_inicio ?? ''} onChange={(e) => up({ contrato_inicio: e.target.value })} /></Campo>
        <Campo label="Fim do contrato"><input type="date" value={f.contrato_fim ?? ''} onChange={(e) => up({ contrato_fim: e.target.value })} /></Campo>
        <div className="col2 parceiro-editor">
          <div className="linha" style={{ justifyContent: 'space-between' }}>
            <b>Imagem do parceiro</b>
            <label className="btn">
              <ImagePlus size={16} /> {carregandoLogo ? 'Carregando…' : f.logo ? 'Trocar imagem' : 'Adicionar imagem'}
              <input type="file" accept="image/*" hidden disabled={carregandoLogo} onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setCarregandoLogo(true);
                try {
                  up({ logo: await compressImage(file, 1600, 0.9), logo_zoom: 1, logo_x: 0, logo_y: 0 });
                } catch (error) { flash(errMsg(error), true); }
                finally { setCarregandoLogo(false); }
              }} />
            </label>
          </div>
          {f.logo && <>
            <small className="muted">Prévia do card — ajuste a imagem antes de salvar. A imagem original não será recortada.</small>
            <div className="cartao parceiro-card parceiro-editor-preview">
              <div className="parceiro-logo">
                <img src={f.logo} alt="Prévia da imagem do parceiro" style={enquadramentoParceiro(f)} />
              </div>
              <div className="corpo parceiro-card-corpo">
                <span className="tag verde">{f.categoria || 'Categoria'}</span>
                <span className="parceiro-card-nome">{f.nome || 'Nome do parceiro'}</span>
                <span className="desconto">{f.desconto || 'Benefício'}</span>
                <span className="parceiro-card-cta">Ver detalhes</span>
              </div>
            </div>
            <div className="grade parceiro-editor-controles">
              <Campo label={`Zoom — ${Math.round((f.logo_zoom ?? 1) * 100)}%`}>
                <input type="range" min={0.5} max={3} step={0.05} value={f.logo_zoom ?? 1} onChange={(e) => up({ logo_zoom: Number(e.target.value) })} />
              </Campo>
              <Campo label={`Posição horizontal — ${f.logo_x ?? 0}%`} dica="Esquerda ↔ Direita">
                <input type="range" min={-50} max={50} step={1} value={f.logo_x ?? 0} onChange={(e) => up({ logo_x: Number(e.target.value) })} />
              </Campo>
              <Campo label={`Posição vertical — ${f.logo_y ?? 0}%`} dica="Acima ↕ Abaixo">
                <input type="range" min={-50} max={50} step={1} value={f.logo_y ?? 0} onChange={(e) => up({ logo_y: Number(e.target.value) })} />
              </Campo>
              <button type="button" className="btn" onClick={() => up({ logo_zoom: 1, logo_x: 0, logo_y: 0 })}>Restaurar enquadramento</button>
            </div>
          </>}
        </div>
        <label className="check" style={{ alignSelf: 'center' }}><input type="checkbox" checked={!!f.ativo} onChange={(e) => up({ ativo: e.target.checked })} /> Mostrar no site e no app</label>
      </fieldset>
    </Modal>
  );
}
