import { useState } from 'react';
import { Archive, ExternalLink, FileSpreadsheet, FileText, Image as ImageIcon, Send, Upload } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { errMsg, fmtDate, todayIso } from '../lib/format';
import { atualizar, DEMO, linkContabil, save, uploadContabil, useTable } from '../lib/store';
import { enviaContabil } from '../lib/financas';
import type { UsuarioEquipe } from '../lib/types';

export interface RelatorioContabil {
  id: string;
  competencia: string;
  tipo: string;
  titulo: string;
  arquivo: string;
  nome_arquivo?: string | null;
  tamanho?: number | null;
  observacao?: string | null;
  ativo: boolean;
  enviado_por?: string | null;
  criado_em: string;
}

export const TIPOS_RELATORIO = ['Balancete mensal', 'DRE (resultado do período)', 'Balanço patrimonial', 'Livro caixa', 'Conciliação bancária', 'Folha de pagamento', 'Guias e impostos', 'Parecer do Conselho Fiscal', 'Prestação de contas anual', 'Outro'];
const mesLabel = (m: string) => new Date(m.slice(0, 7) + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const tamanho = (b?: number | null) => (!b ? '' : b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const icone = (nome?: string | null) => /\.(xlsx?|csv)$/i.test(nome || '') ? <FileSpreadsheet size={22} /> : /\.(jpe?g|png)$/i.test(nome || '') ? <ImageIcon size={22} /> : <FileText size={22} />;

export function RelatoriosContabeis({ u }: { u: UsuarioEquipe }) {
  const { rows, loading, error } = useTable<RelatorioContabil>('financeiro_relatorios');
  const [ano, setAno] = useState(todayIso().slice(0, 4));
  const [arquivados, setArquivados] = useState(false);
  const [novo, setNovo] = useState(false);
  const [abrindo, setAbrindo] = useState('');
  const pode = enviaContabil(u);
  const lista = rows
    .filter((r) => r.competencia?.startsWith(ano) && (arquivados || r.ativo !== false))
    .sort((a, b) => b.competencia.localeCompare(a.competencia) || b.criado_em.localeCompare(a.criado_em));
  const anos = [...new Set([todayIso().slice(0, 4), ...rows.map((r) => r.competencia?.slice(0, 4)).filter(Boolean)])].sort().reverse();
  const meses = [...new Set(lista.map((r) => r.competencia.slice(0, 7)))];

  const abrir = async (r: RelatorioContabil) => {
    setAbrindo(r.id);
    try {
      const url = await linkContabil(r.arquivo);
      if (url.startsWith('data:')) {
        const a = document.createElement('a'); a.href = url; a.download = r.nome_arquivo || 'relatorio'; a.click();
      } else window.open(url, '_blank', 'noopener');
    } catch (e) { flash(errMsg(e), true); } finally { setAbrindo(''); }
  };
  const enviar = async (r: RelatorioContabil) => {
    if (DEMO) return flash('Na demonstração o arquivo não tem link para enviar.', true);
    setAbrindo(r.id);
    try {
      const url = await linkContabil(r.arquivo, 7 * 24 * 3600);
      const texto = `ASPRA-MS · ${r.titulo} (${mesLabel(r.competencia)}).\nArquivo: ${url}\n\nO link vale por 7 dias.`;
      window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    } catch (e) { flash(errMsg(e), true); } finally { setAbrindo(''); }
  };
  const arquivar = async (r: RelatorioContabil) => {
    if (!confirm(r.ativo === false ? 'Voltar este relatório para a lista?' : 'Arquivar este relatório? Ele continua guardado e pode ser visto em "Mostrar arquivados".')) return;
    try { await atualizar('financeiro_relatorios', r.id, { ativo: r.ativo === false }); } catch (e) { flash(errMsg(e), true); }
  };

  return (
    <section className="bloco rel-contabeis">
      <div className="rel-contabeis-topo">
        <div><h2>Relatórios contábeis</h2><small className="muted">Balancetes, DRE, balanço e demais documentos da contabilidade, guardados por competência.</small></div>
        <span className="linha" style={{ gap: 8 }}>
          <select aria-label="Ano" value={ano} onChange={(e) => setAno(e.target.value)}>{anos.map((a) => <option key={a}>{a}</option>)}</select>
          {pode && <button className="btn primario" onClick={() => setNovo(true)}><Upload size={16} /> Enviar relatório</button>}
        </span>
      </div>
      {error && <p className="erro">Não foi possível carregar os relatórios. {error}</p>}
      {loading ? <p className="muted">Carregando…</p> : !lista.length ? <p className="muted">Nenhum relatório contábil em {ano}.{pode ? ' Use "Enviar relatório" para guardar o balancete do mês.' : ''}</p> : (
        meses.map((m) => (
          <div key={m} className="rel-contabeis-mes">
            <h3>{mesLabel(m)[0].toUpperCase() + mesLabel(m).slice(1)}</h3>
            {lista.filter((r) => r.competencia.startsWith(m)).map((r) => (
              <article key={r.id} className={'rel-contabil' + (r.ativo === false ? ' arquivado' : '')}>
                <span className="rel-contabil-ic">{icone(r.nome_arquivo)}</span>
                <div className="rel-contabil-info">
                  <b>{r.titulo}</b>
                  <small className="muted">{r.tipo}{r.nome_arquivo ? ' · ' + r.nome_arquivo : ''}{r.tamanho ? ' · ' + tamanho(r.tamanho) : ''}</small>
                  <small className="muted">Enviado por {r.enviado_por || '—'} em {fmtDate(r.criado_em)}{r.observacao ? ' · ' + r.observacao : ''}</small>
                </div>
                <div className="rel-contabil-acoes">
                  <button className="btn peq" disabled={abrindo === r.id} onClick={() => abrir(r)}><ExternalLink size={14} /> Abrir</button>
                  <button className="btn peq" disabled={abrindo === r.id} onClick={() => enviar(r)} title="Gera um link de 7 dias e abre o WhatsApp"><Send size={14} /> WhatsApp</button>
                  {pode && <button className="icone-btn" title={r.ativo === false ? 'Desarquivar' : 'Arquivar'} aria-label="Arquivar" onClick={() => arquivar(r)}><Archive size={16} /></button>}
                </div>
              </article>
            ))}
          </div>
        ))
      )}
      <label className="check peq-txt" style={{ marginTop: 10 }}><input type="checkbox" checked={arquivados} onChange={(e) => setArquivados(e.target.checked)} /> Mostrar arquivados</label>
      {novo && <EnviarRelatorio u={u} onClose={() => setNovo(false)} />}
    </section>
  );
}

function EnviarRelatorio({ u, onClose }: { u: UsuarioEquipe; onClose: () => void }) {
  const ant = new Date(); ant.setMonth(ant.getMonth() - 1);
  const [competencia, setCompetencia] = useState(ant.toLocaleDateString('sv-SE').slice(0, 7));
  const [tipo, setTipo] = useState(TIPOS_RELATORIO[0]);
  const [titulo, setTitulo] = useState('');
  const [obs, setObs] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const tituloFinal = titulo.trim() || `${tipo} · ${mesLabel(competencia + '-01')}`;
  const salvar = async () => {
    if (busy) return;
    setErro('');
    if (!competencia) return setErro('Informe a competência.');
    if (!arquivo) return setErro('Escolha o arquivo do relatório.');
    setBusy(true);
    try {
      const ref = await uploadContabil(arquivo);
      await save('financeiro_relatorios', { competencia: competencia + '-01', tipo, titulo: tituloFinal, arquivo: ref, nome_arquivo: arquivo.name, tamanho: arquivo.size, observacao: obs.trim() || null, ativo: true, enviado_por: u.nome }, u.nome);
      flash('Relatório contábil enviado.');
      onClose();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo="Enviar relatório contábil" onClose={() => !busy && onClose()} base={<>
      <button className="btn" onClick={onClose} disabled={busy}>Cancelar</button>
      <button className="btn primario" onClick={salvar} disabled={busy}><Upload size={15} /> {busy ? 'Enviando…' : 'Enviar'}</button>
    </>}>
      <fieldset className="grade" disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="grade g2">
          <Campo label="Competência"><input type="month" max={todayIso().slice(0, 7)} value={competencia} onChange={(e) => setCompetencia(e.target.value)} /></Campo>
          <Campo label="Tipo"><select value={tipo} onChange={(e) => setTipo(e.target.value)}>{TIPOS_RELATORIO.map((t) => <option key={t}>{t}</option>)}</select></Campo>
        </div>
        <Campo label="Título" dica={titulo ? undefined : 'Se deixar em branco: ' + tituloFinal}><input maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></Campo>
        <Campo label="Arquivo (PDF, Excel, CSV ou imagem · até 10 MB)">
          <input type="file" accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png,application/pdf" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
        </Campo>
        <Campo label="Observação"><textarea rows={2} maxLength={500} value={obs} placeholder="Ex.: enviado pela Contábil Pantanal em 08/01" onChange={(e) => setObs(e.target.value)} /></Campo>
      </fieldset>
      <small className="muted">O arquivo fica guardado em área privada: só a área financeira, a Diretoria e o Conselho Fiscal abrem, sempre por link temporário.</small>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}
