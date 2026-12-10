// Prioridade nº 1 da secretaria: juntar as planilhas (sócios, desconto em folha e Pix/boleto)
// em um cadastro único, mostrando repetidos, divergências e quem precisa de atenção.
import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, Download, FileSpreadsheet, Trash2, Upload, Wand2 } from 'lucide-react';
import { flash, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { errMsg, maskCpf, maskPhone, normalizarCelularAssociado, normName, nowIso, onlyDigits, validCpf, uid } from '../lib/format';
import { saveMany, useTable } from '../lib/store';
import { cpfFicticio } from '../lib/seed';
import type { Associado, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';
import { ComplementarQDS } from './ComplementarQDS';
import { regraMensalidade } from '../lib/mensalidade';
import { AssociadoForm } from './Associados';
import { NomeConferencia } from './NomeConferencia';

type Tipo = 'socios' | 'folha' | 'pix';
const TIPOS: Record<Tipo, string> = { socios: 'Sócios', folha: 'Desconto em folha (Econsig)', pix: 'Pix e boleto' };
const CAMPOS = ['nome', 'nome_guerra', 'cpf', 'matricula', 'graduacao', 'corporacao', 'unidade', 'telefone', 'email', 'cidade', 'nascimento', 'valor'] as const;
type CampoImp = (typeof CAMPOS)[number];
const REGRAS: [CampoImp, RegExp][] = [
  ['nome_guerra', /guerra/],
  ['cpf', /cpf/],
  ['matricula', /matr/],
  ['telefone', /tel|cel|whats|fone|contato/],
  ['email', /mail/],
  ['nascimento', /nasc/],
  ['unidade', /unid|batalh|bpm|lota|opm|obm/],
  ['graduacao', /grad|posto|patente/],
  ['corporacao', /corpora|institui|for[cç]a/],
  ['cidade', /cidade|munic/],
  ['valor', /valor|desconto|mensal|pago|r\$/],
  ['nome', /nome|associad|servidor|s[oó]cio|benefici/],
];

interface Arquivo {
  nome: string;
  tipo: Tipo;
  cabecalho: string[];
  mapa: Partial<Record<CampoImp, string>>;
  linhas: Record<string, unknown>[];
}

function detectarTipo(nome: string, cab: string[]): Tipo {
  const t = normName(nome + ' ' + cab.join(' '));
  if (/ECONSIG|FOLHA|CONSIG|DESCONTO/.test(t)) return 'folha';
  if (/PIX|BOLETO|PAGAMENTO|RECEB/.test(t)) return 'pix';
  return 'socios';
}

function mapear(cab: string[]) {
  const mapa: Partial<Record<CampoImp, string>> = {};
  for (const h of cab) {
    const n = normName(h).toLowerCase();
    const r = REGRAS.find(([c, re]) => re.test(n) && !mapa[c]);
    if (r) mapa[r[0]] = h;
  }
  return mapa;
}

function dataIso(v: unknown): string | undefined {
  if (!v) return undefined;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    const ano = m[3].length === 2 ? (Number(m[3]) > 30 ? '19' : '20') + m[3] : m[3];
    return `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return undefined;
}

interface Pessoa {
  chave: string;
  cpf?: string;
  dados: Partial<Associado>;
  fontes: Set<Tipo>;
  nomes: Set<string>;
  telefones: Set<string>;
  existente?: Associado;
}
interface Atencao {
  situacao: 'Repetido' | 'Divergente' | 'Sem CPF' | 'CPF inválido' | 'Só no Econsig' | 'Sem desconto';
  nome: string;
  onde: string;
  sugestao: string;
}
const COR: Record<Atencao['situacao'], string> = {
  Repetido: 'azul',
  Divergente: 'laranja',
  'Sem CPF': 'vermelho',
  'CPF inválido': 'vermelho',
  'Só no Econsig': 'ouro',
  'Sem desconto': 'laranja',
};

function analisar(arqs: Arquivo[], existentes: Associado[]) {
  const porCpf = new Map<string, Pessoa>();
  const porNome = new Map<string, Pessoa>();
  const atencao: Atencao[] = [];
  const existentePorCpf = new Map(existentes.filter((a) => a.cpf).map((a) => [onlyDigits(a.cpf), a]));
  // O nome completo único continua identificando o cadastro após a correção do CPF.
  const existentePorNome = new Map<string, Associado>();
  const nomesAmbiguos = new Set<string>();
  for (const a of existentes) {
    const n = normName(a.nome);
    if (existentePorNome.has(n)) nomesAmbiguos.add(n);
    else existentePorNome.set(n,a);
  }
  const acharExistente = (cpf: string | undefined, nn: string) => {
    const direto = cpf ? existentePorCpf.get(cpf) : undefined;
    if (direto) return direto;
    const a = nomesAmbiguos.has(nn) ? undefined : existentePorNome.get(nn);
    return a && (!cpf || !onlyDigits(a.cpf) || onlyDigits(a.cpf)===cpf) ? a : undefined;
  };
  const ordem: Tipo[] = ['socios', 'folha', 'pix'];
  const arquivos = [...arqs].sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo));
  let semCpf = 0;
  for (const arq of arquivos) {
    for (const l of arq.linhas) {
      const get = (c: CampoImp) => {
        const col = arq.mapa[c];
        const v = col ? l[col] : undefined;
        return v === undefined || v === null || String(v).trim() === '' ? undefined : v;
      };
      const nome = String(get('nome') ?? '').trim();
      if (!nome) continue;
      let cpf = onlyDigits(String(get('cpf') ?? ''));
      if (cpf && cpf.length < 11) cpf = cpf.padStart(11, '0');
      const nn = normName(nome);
      let p: Pessoa | undefined;
      const cpfOk = Boolean(cpf && validCpf(cpf));
      if (cpfOk) p = porCpf.get(cpf) ?? porNome.get(nn);
      else {
        semCpf++;
        p = porNome.get(nn);
        if (p)
          atencao.push({ situacao: cpf ? 'CPF inválido' : 'Sem CPF', nome, onde: TIPOS[arq.tipo], sugestao: p.cpf ? `Juntado pelo nome (CPF ${maskCpf(p.cpf)})` : 'Juntado pelo nome; completar CPF no cadastro' });
      }
      if (p && cpfOk && !p.cpf) {
        // quem entrou sem CPF ganha o CPF encontrado em outra planilha
        porCpf.delete(p.chave);
        p.chave = cpf;
        p.cpf = cpf;
        p.existente = acharExistente(cpf, nn);
        porCpf.set(cpf, p);
      }
      if (!p) {
        const chave = cpfOk ? cpf : 'nome:' + nn;
        p = { chave, cpf: cpfOk ? cpf : undefined, dados: { nome }, fontes: new Set(), nomes: new Set(), telefones: new Set(), existente: acharExistente(cpfOk ? cpf : undefined, nn) };
        porCpf.set(chave, p);
        if (!cpfOk) atencao.push({ situacao: cpf ? 'CPF inválido' : 'Sem CPF', nome, onde: TIPOS[arq.tipo], sugestao: 'Entra no cadastro; completar o CPF depois' });
      }
      porNome.set(nn, p);
      p.fontes.add(arq.tipo);
      p.nomes.add(nn);
      const tel = normalizarCelularAssociado(String(get('telefone') ?? ''));
      if (/^\d{11}$/.test(tel)) p.telefones.add(tel);
      const d = p.dados;
      const set = <K extends keyof Associado>(k: K, v: Associado[K] | undefined) => {
        if (v !== undefined && v !== '' && (d[k] === undefined || d[k] === '')) d[k] = v;
      };
      set('nome_guerra', get('nome_guerra') as string);
      set('matricula', get('matricula') ? String(get('matricula')) : undefined);
      set('graduacao', get('graduacao') as string);
      const corp = normName(String(get('corporacao') ?? ''));
      set('corporacao', corp ? (/BOMB|CBM|BM/.test(corp) ? 'CBMMS' : 'PMMS') : undefined);
      set('unidade', get('unidade') as string);
      set('telefone', /^\d{11}$/.test(tel) ? tel : undefined);
      set('email', get('email') as string);
      set('cidade', get('cidade') as string);
      set('nascimento', dataIso(get('nascimento')));
      // Valores de folhas e comprovantes não definem a mensalidade cadastral.
    }
  }
  const pessoas = [...porCpf.values()];
  const temPagamento = arqs.some((a) => a.tipo !== 'socios');
  const temSocios = arqs.some((a) => a.tipo === 'socios');
  let repetidos = 0;
  let divergentes = 0;
  let soFolha = 0;
  let semDesconto = 0;
  for (const p of pessoas) {
    const fontes = [...p.fontes];
    if (fontes.length > 1) {
      repetidos++;
      if (p.nomes.size > 1 || p.telefones.size > 1) {
        divergentes++;
        atencao.push({
          situacao: 'Divergente',
          nome: p.dados.nome!,
          onde: p.telefones.size > 1 ? `Telefones diferentes: ${[...p.telefones].map(maskPhone).join(' / ')}` : `Nomes diferentes: ${[...p.nomes].join(' / ')}`,
          sugestao: 'Mantido o da planilha de sócios; confira no cadastro',
        });
      } else if (atencao.length < 400) {
        atencao.push({ situacao: 'Repetido', nome: p.dados.nome!, onde: fontes.map((f) => TIPOS[f]).join(' + ') + ' (mesmo CPF)', sugestao: 'Juntar em 1 cadastro' });
      }
    }
    if (temSocios && !p.fontes.has('socios') && !p.existente) {
      soFolha++;
      atencao.push({ situacao: 'Só no Econsig', nome: p.dados.nome!, onde: 'Paga, mas não está na lista de sócios', sugestao: 'Confirmar filiação' });
    }
    if (temPagamento && p.fontes.has('socios') && !p.fontes.has('folha') && !p.fontes.has('pix')) {
      semDesconto++;
      atencao.push({ situacao: 'Sem desconto', nome: p.dados.nome!, onde: 'Sócio, mas sem desconto em folha nem Pix', sugestao: 'Verificar cobrança' });
    }
  }
  const ordemSit = ['Divergente', 'Sem CPF', 'CPF inválido', 'Só no Econsig', 'Sem desconto', 'Repetido'];
  atencao.sort((a, b) => ordemSit.indexOf(a.situacao) - ordemSit.indexOf(b.situacao));
  return {
    pessoas,
    atencao,
    resumo: {
      unicos: pessoas.length,
      novos: pessoas.filter((p) => !p.existente).length,
      atualizados: pessoas.filter((p) => p.existente).length,
      repetidos,
      divergentes,
      semCpf,
      soFolha,
      semDesconto,
    },
    temPagamento,
  };
}

/** Planilhas de exemplo com problemas típicos, para testar sem dados reais. */
function exemplos(): Arquivo[] {
  const base = [
    ['Carlos Henrique Souza', cpfFicticio(11), '100200', '1º BPM', '67991000000'],
    ['Juliana Pereira Lima', cpfFicticio(12), '100237', '10º BPM', '67991012345'],
    ['Marcos Antonio Rocha', cpfFicticio(13), '100274', 'BPChoque', '67991024690'],
    ['Rafael D. Nunes', '', '100311', '1º GBM', '67991037035'],
    ['Thiago Ramos Freitas', cpfFicticio(21), '100570', 'BPMA', '67991123450'],
    ['Wesley Prado Gomes', cpfFicticio(40), '100901', '2º BPM', '67992220000'],
    ['Renata Lopes Arruda', cpfFicticio(41), '100902', '3º GBM', '67992220011'],
  ];
  const socios = base.slice(0, 6).map(([n, c, m, u, t]) => ({ Nome: n, CPF: c ? maskCpf(c) : '', Matrícula: m, Unidade: u, Celular: maskPhone(t) }));
  const folha = [base[0], base[1], base[2], base[3], base[6]].map(([n, c, m], i) => ({ Servidor: n.toUpperCase(), CPF: c, Matricula: m, 'Valor desconto': 40, Competência: '11/2026', _i: i }));
  const pix = [
    { Nome: 'Juliana P. Lima', CPF: maskCpf(cpfFicticio(12)), Telefone: '(67) 99888-7766', Valor: '40,00' },
    { Nome: 'Thiago Ramos Freitas', CPF: maskCpf(cpfFicticio(21)), Telefone: '(67) 99112-3450', Valor: '40,00' },
  ];
  const mk = (nome: string, tipo: Tipo, linhas: Record<string, unknown>[]): Arquivo => {
    const cab = Object.keys(linhas[0]).filter((k) => !k.startsWith('_'));
    return { nome, tipo, cabecalho: cab, mapa: mapear(cab), linhas };
  };
  return [mk('socios-ativos.xlsx', 'socios', socios), mk('desconto-folha-econsig.xlsx', 'folha', folha), mk('pagamentos-pix.xlsx', 'pix', pix)];
}

export function Importar({ u }: { u: UsuarioEquipe }) {
  const { rows: existentes, reload } = useTable<Associado>('associados');
  const [edit, setEdit] = useState<Associado|null>(null);
  const podeCadastro = podeEditar(u, 'associados');
  const [arqs, setArqs] = useState<Arquivo[]>([]);
  const [busy, setBusy] = useState(false);
  const [feito, setFeito] = useState<number | null>(null);
  const pode = podeEditar(u, 'importar');
  const r = useMemo(() => (arqs.length ? analisar(arqs, existentes) : null), [arqs, existentes]);

  const ler = async (files: FileList | null) => {
    if (!files) return;
    const novos: Arquivo[] = [];
    for (const file of Array.from(files)) {
      try {
        const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const linhas = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
        const cab = linhas.length ? Object.keys(linhas[0]) : [];
        novos.push({ nome: file.name, tipo: detectarTipo(file.name, cab), cabecalho: cab, mapa: mapear(cab), linhas });
      } catch (e) {
        flash(`Não consegui ler ${file.name}: ${errMsg(e)}`, true);
      }
    }
    setArqs((a) => [...a, ...novos]);
    setFeito(null);
  };

  const confirmar = async () => {
    if (!r) return;
    setBusy(true);
    try {
      const prox = Math.max(2026000, ...existentes.map((x) => Number(x.numero_carteirinha) || 0));
      let n = prox;
      const rows: Partial<Associado>[] = r.pessoas.map((p) => {
        const obs: string[] = [];
        let situacao: Associado['situacao'] = 'ativo';
        if (!p.fontes.has('socios') && !p.existente) {
          situacao = 'pendente';
          obs.push('Importação: aparece no pagamento, mas não na lista de sócios — confirmar filiação.');
        }
        if (r.temPagamento && p.fontes.has('socios') && !p.fontes.has('folha') && !p.fontes.has('pix')) obs.push('Importação: sem desconto em folha nem Pix — verificar cobrança.');
        const forma = p.fontes.has('folha') ? 'econsig' : p.fontes.has('pix') ? 'pix' : undefined;
        if (p.existente) {
          const e = p.existente;
          const merged: Partial<Associado> = { ...e };
          (Object.keys(p.dados) as (keyof Associado)[]).forEach((k) => {
            if (merged[k] == null || merged[k] === '') (merged as Record<string, unknown>)[k] = p.dados[k];
          });
          if (!merged.cpf && p.cpf) merged.cpf = p.cpf;
          return { ...merged, forma_pagamento: forma ?? e.forma_pagamento, ...regraMensalidade({...merged,forma_pagamento:forma??e.forma_pagamento}), observacoes: [e.observacoes, ...obs].filter(Boolean).join(' '), atualizado_em: nowIso() };
        }
        return {
          ...p.dados,
          cpf: p.cpf ?? '',
          situacao,
          forma_pagamento: forma ?? 'econsig',
          ...regraMensalidade({...p.dados,situacao,forma_pagamento:forma??'econsig'}),
          numero_carteirinha: String(++n),
          token_carteirinha: uid(),
          observacoes: obs.join(' ') || undefined,
          dependentes: [],
          criado_em: nowIso(),
        };
      });
      await saveMany('associados', rows, u.nome);
      setFeito(rows.length);
      setArqs([]);
      flash(`${rows.length} cadastros salvos no cadastro único.`);
    } catch (e) {
      flash(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  const relatorio = () => {
    if (!r) return;
    const ws = XLSX.utils.json_to_sheet(r.atencao.map((a) => ({ Situação: a.situacao, Associado: a.nome, 'Onde aparece': a.onde, Sugestão: a.sugestao })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Atenção');
    XLSX.writeFile(wb, 'importacao-o-que-precisa-de-atencao.xlsx');
  };

  return (
    <>
      <Barra titulo="Juntar as planilhas em um cadastro só" sub="A plataforma lê as planilhas atuais, encontra repetidos pelo CPF e mostra o que precisa de atenção antes de salvar.">
        {r && pode && (
          <button className="btn primario" onClick={confirmar} disabled={busy}>
            <CheckCircle2 size={16} /> {busy ? 'Salvando…' : 'Confirmar importação'}
          </button>
        )}
      </Barra>

      {u.admin && <ComplementarQDS u={u} existentes={existentes} onUpdated={reload} />}

      {feito !== null && (
        <div className="bloco" style={{ marginBottom: 18, background: 'var(--verde-claro)' }}>
          <b>✔ Importação concluída: {feito} cadastros no cadastro único.</b> A partir de agora tudo é feito em Associados, e a planilha completa pode ser baixada em Excel quando quiser.
        </div>
      )}

      <div className="grade g4" style={{ marginBottom: 18 }}>
        {arqs.map((a, i) => (
          <div className="kpi" key={a.nome + i}>
            <div className="linha entre" style={{ flexWrap: 'nowrap' }}>
              <small style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }} title={a.nome}><FileSpreadsheet size={13} style={{ verticalAlign: -2 }} /> {a.nome}</small>
              <button className="icone-btn" onClick={() => setArqs(arqs.filter((_, j) => j !== i))} aria-label="Remover"><Trash2 size={14} /></button>
            </div>
            <b>{a.linhas.length}</b>
            <select className="input" style={{ padding: '5px 8px', fontSize: 12.5 }} value={a.tipo} onChange={(e) => setArqs(arqs.map((x, j) => (j === i ? { ...x, tipo: e.target.value as Tipo } : x)))}>
              {(Object.keys(TIPOS) as Tipo[]).map((t) => <option key={t} value={t}>{TIPOS[t]}</option>)}
            </select>
          </div>
        ))}
        {r && (
          <div className="kpi destaque-verde">
            <small>✅ Resultado</small>
            <b style={{ color: 'var(--verde)' }}>{r.resumo.unicos}</b>
            <span className="muted">associados únicos · {r.resumo.novos} novos, {r.resumo.atualizados} já cadastrados</span>
          </div>
        )}
        <label className="kpi upload" style={{ minHeight: 120 }}>
          <Upload size={24} className="muted" />
          <b style={{ fontSize: 14 }}>Adicionar planilhas</b>
          <small className="muted">Excel (.xlsx, .xls) ou CSV</small>
          <input type="file" multiple accept=".xlsx,.xls,.csv,.ods" hidden onChange={(e) => { ler(e.target.files); e.target.value = ''; }} />
        </label>
      </div>

      {!arqs.length && (
        <div className="bloco vazio">
          <FileSpreadsheet size={40} />
          <h2 style={{ marginTop: 10 }}>Envie as 3 planilhas de hoje</h2>
          <p style={{ maxWidth: 560, margin: '0 auto 16px' }}>
            Sócios, desconto em folha (Econsig) e pagamentos por Pix/boleto. As colunas são reconhecidas pelo nome (Nome, CPF, Matrícula, Telefone, Unidade, Valor…). Nada é salvo até você confirmar.
          </p>
          <button className="btn" onClick={() => setArqs(exemplos())}><Wand2 size={16} /> Testar com planilhas de exemplo</button>
        </div>
      )}

      {r && (
        <div className="grade importacao-colunas">
          <div className="bloco">
            <div className="bloco-titulo">
              <h2>O que precisa de atenção</h2>
              <button className="btn link" onClick={relatorio}><Download size={14} /> Baixar lista</button>
            </div>
            <div className="tabela-wrap" style={{ maxHeight: 560, overflowY: 'auto' }}>
              <table className="tabela">
                <thead><tr><th>Situação</th><th>Associado</th><th>Onde aparece</th><th>Sugestão</th></tr></thead>
                <tbody>
                  {r.atencao.map((a, i) => (
                    <tr key={i}>
                      <td><span className={'tag ' + COR[a.situacao]}>{a.situacao}</span></td>
                      <td><NomeConferencia nome={a.nome} existentes={existentes} pode={podeCadastro&&!busy} onEdit={setEdit}/></td>
                      <td className="peq-txt">{a.onde}</td>
                      <td className="peq-txt">{(a.situacao==='Sem CPF'||a.situacao==='CPF inválido')&&existentes.filter(e=>normName(e.nome)===normName(a.nome)).length===1&&existentes.some(e=>normName(e.nome)===normName(a.nome)&&validCpf(onlyDigits(e.cpf)))?<span className="tag verde">CPF preenchido no cadastro</span>:a.sugestao}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!r.atencao.length && <Vazio>Nenhum problema encontrado.</Vazio>}
            </div>
          </div>
          <div className="grade" style={{ gap: 18, alignContent: 'start' }}>
            <div className="bloco">
              <h2>Resumo da importação</h2>
              <div className="lista-simples">
                <div><span className="tag verde">{r.resumo.novos}</span> novos cadastros</div>
                <div><span className="tag">{r.resumo.atualizados}</span> já estavam no sistema (completa o que faltar)</div>
                <div><span className="tag azul">{r.resumo.repetidos}</span> repetidos que viram um cadastro só</div>
                <div><span className="tag laranja">{r.resumo.divergentes}</span> com dados diferentes entre planilhas</div>
                <div><span className="tag vermelho">{r.resumo.semCpf}</span> linhas sem CPF ou com CPF inválido</div>
                <div><span className="tag ouro">{r.resumo.soFolha}</span> pagam sem estar na lista de sócios</div>
                <div><span className="tag laranja">{r.resumo.semDesconto}</span> sócios sem desconto nem Pix</div>
              </div>
              <p className="muted peq-txt" style={{ marginTop: 12, marginBottom: 0 }}>
                Quem paga e não está na lista de sócios entra como <b>pendente</b>. Quem é sócio e não paga recebe uma observação para a cobrança.
              </p>
            </div>
            <div className="bloco">
              <h2>Colunas reconhecidas</h2>
              {arqs.map((a, i) => (
                <div key={i} style={{ marginBottom: 12 }}>
                  <b className="peq-txt">{a.nome}</b>
                  <div className="grade g2" style={{ gap: 6, marginTop: 6 }}>
                    {CAMPOS.filter((c) => c !== 'nome_guerra' || a.mapa[c]).map((c) => (
                      <label key={c} className="peq-txt" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span style={{ width: 80 }} className="muted">{c}</span>
                        <select className="input" style={{ padding: '3px 6px', fontSize: 12 }} value={a.mapa[c] ?? ''} onChange={(e) => setArqs(arqs.map((x, j) => (j === i ? { ...x, mapa: { ...x.mapa, [c]: e.target.value || undefined } } : x)))}>
                          <option value="">—</option>
                          {a.cabecalho.map((h) => <option key={h}>{h}</option>)}
                        </select>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {edit&&<AssociadoForm key={edit.id} a={edit} pode={podeCadastro} u={u} todos={existentes} conferencia onClose={()=>setEdit(null)} onSaved={reload}/>}
    </>
  );
}
