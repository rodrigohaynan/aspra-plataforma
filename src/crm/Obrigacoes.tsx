// Obrigações do Estatuto em cada pasta: o que fazer, onde fazer, registrar e tirar o relatório.
// Os textos e artigos vêm de competencias.ts. Aqui só se liga cada atribuição à ferramenta que já existe.
import { useState } from 'react';
import { AlertCircle, ArrowRight, Check, CheckCircle2, Clock, ExternalLink, Printer } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { atendeJuridico, veSugestoes } from '../lib/atendimento';
import { podeVer } from '../lib/auth';
import { JURIDICO_URL } from '../lib/config';
import { veFinancas } from '../lib/financas';
import { errMsg, fmtDate, fmtMoney, todayIso } from '../lib/format';
import { cuidaFass, cuidaSugestoesMidia, eDiretor } from '../lib/pedidos';
import { href } from '../lib/router';
import { save, useTable } from '../lib/store';
import { veTramites } from '../lib/tramites';
import { SETORES, type ModuloId, type SetorId, type UsuarioEquipe } from '../lib/types';
import { PASTAS, type Atividade } from './competencias';
import { nomeFerramenta, resumoOperacoes, temFerramenta, type Operacao } from './FerramentasPasta';
import type { RelatorioContabil } from './RelatoriosContabeis';

type Registro = { id: string; setor: SetorId; categoria: string; titulo: string; descricao: string; status: 'pendente' | 'andamento' | 'concluida' | 'arquivada'; prazo?: string | null; competencia?: string | null; referencia_documental?: string; resultado?: string; criado_em: string };

/* ---------- prazos ---------- */
type Prazo = 'mensal' | 'mes_anterior' | 'trimestral' | 'semestral' | 'anual' | 'ano_anterior';
/** Só entra aqui o que o texto do Estatuto, já no sistema, diz com periodicidade. O resto não é cobrado. */
export const PRAZOS: Record<string, Prazo> = {
  'Planejamento anual e proposta orçamentária': 'anual',
  'Entrega de balancete mensal ao Conselho Fiscal': 'mes_anterior',
  'Relatório anual das finanças': 'ano_anterior',
  'Relatório mensal de atendimentos': 'mes_anterior',
  'Propostas mensais ou trimestrais de projetos': 'trimestral',
  'Exame mensal de balancete e livros': 'mes_anterior',
  'Reunião mensal, ata e comissões': 'mensal',
  'Pautas e reuniões consultivas': 'semestral',
};
const mm = (a: number, m: number) => `${a}-${String(m).padStart(2, '0')}`;
const nomeMes = (ym: string) => new Date(ym + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
/** Período cobrado hoje: primeiro e último mês, e como dizer isso. */
export function periodo(p: Prazo, hoje = todayIso()): { de: string; ate: string; nome: string } {
  const [a, m] = hoje.split('-').map(Number);
  if (p === 'anual') return { de: mm(a, 1), ate: mm(a, 12), nome: String(a) };
  if (p === 'ano_anterior') return { de: mm(a - 1, 1), ate: mm(a - 1, 12), nome: String(a - 1) };
  if (p === 'trimestral') { const t = Math.floor((m - 1) / 3); return { de: mm(a, t * 3 + 1), ate: mm(a, t * 3 + 3), nome: `${t + 1}º trimestre de ${a}` }; }
  if (p === 'semestral') { const s = m <= 6 ? 0 : 1; return { de: mm(a, s * 6 + 1), ate: mm(a, s * 6 + 6), nome: `${s + 1}º semestre de ${a}` }; }
  const ym = p === 'mensal' ? mm(a, m) : m === 1 ? mm(a - 1, 12) : mm(a, m - 1);
  return { de: ym, ate: ym, nome: nomeMes(ym) };
}

/* ---------- onde fazer ---------- */
type Atalho = { nome: string; link: string; pode: (u: UsuarioEquipe) => boolean; fora?: boolean };
const mod = (nome: string, link: string, m: ModuloId): Atalho => ({ nome, link, pode: (u) => podeVer(u, m) });
const ATALHOS: Record<string, Atalho> = {
  oficios: mod('Ofícios', '/painel/oficios', 'oficios'),
  noticias: mod('Notícias', '/painel/noticias', 'noticias'),
  parceiros: mod('Parceiros', '/painel/parceiros', 'parceiros'),
  associados: mod('Associados', '/painel/associados', 'associados'),
  contatos: mod('Fale conosco', '/painel/contatos', 'contatos'),
  mensagens: mod('Mensagens prontas', '/painel/mensagens', 'mensagens'),
  agenda: { nome: 'Minha agenda', link: '/painel/minha-agenda', pode: () => true },
  financeiro: { nome: 'Gestão financeira', link: '/painel/financeiro', pode: veFinancas },
  despesas: { nome: 'Despesas', link: '/painel/despesas', pode: veFinancas },
  mensalidades: { nome: 'Mensalidades', link: '/painel/mensalidades', pode: veFinancas },
  caixa: { nome: 'Caixa futuro', link: '/painel/caixa-futuro', pode: veFinancas },
  tramites: { nome: 'Inclusões e desfiliações', link: '/painel/tramites', pode: veTramites },
  atendimentos: { nome: 'Atendimentos jurídicos', link: '/painel/atendimentos', pode: atendeJuridico },
  juridico: { nome: 'Sistema jurídico', link: JURIDICO_URL, pode: atendeJuridico, fora: true },
  sugestoes: { nome: 'Sugestões e elogios', link: '/painel/sugestoes', pode: veSugestoes },
  midia: { nome: 'Sugestões de mídia', link: '/painel/sugestoes-midia', pode: (u) => eDiretor(u) || cuidaSugestoesMidia(u) },
  pedidos: { nome: 'Pedir despesa ao Financeiro', link: '/painel/meus-pedidos', pode: eDiretor },
  materiais: { nome: 'Materiais ortopédicos', link: '/painel/materiais-fass', pode: cuidaFass },
  rol: { nome: 'Rol de mulheres', link: '/painel/mulheres', pode: (u) => u.admin || u.setor === 'mulheres' },
};
/** Atribuição → atalhos. "op:" abre a ferramenta da própria pasta; "relatorio" gera o relatório. */
export const ONDE: Record<string, string[]> = {
  // comuns às diretorias
  'Planejamento anual e proposta orçamentária': ['caixa', 'pedidos'],
  'Relatório de atividades': ['relatorio'],
  'Reunião e deliberação da Diretoria': ['op:deliberacoes', 'agenda'],
  'Transição de gestão': ['relatorio', 'op:patrimonio'],
  // presidência e vice
  'Representação judicial e extrajudicial': ['oficios', 'agenda'],
  'Acompanhamento das deliberações e órgãos': ['op:deliberacoes'],
  'Movimentação e autorização financeira conjunta': ['despesas'],
  'Contratos, acordos e parcerias': ['parceiros'],
  'Convocação de assembleias e reuniões': ['oficios', 'agenda'],
  'Nomeação de diretores': ['op:delegacoes'],
  'Assinatura de livros, atas e expedientes': ['op:deliberacoes', 'oficios'],
  'Medida urgente e referendo': ['op:deliberacoes'],
  'Demonstrativo anual de receitas e despesas': ['financeiro', 'noticias'],
  'Apoio e colaboração à Presidência': ['agenda', 'oficios'],
  'Substituição da Presidência': ['op:delegacoes'],
  'Acumulação provisória de cargo': ['op:delegacoes'],
  // financeiro
  'Contribuições, arrecadação e conciliação': ['mensalidades', 'financeiro'],
  'Assinatura conjunta de pagamentos': ['despesas'],
  'Receitas, despesas e relatório contábil': ['financeiro', 'despesas'],
  'Entrega de balancete mensal ao Conselho Fiscal': ['financeiro'],
  'Relatório anual das finanças': ['financeiro'],
  'Guarda documental da tesouraria': ['financeiro'],
  'Controle de despesas e alerta de déficit': ['caixa', 'despesas'],
  'Repasse ao FASS': ['despesas'],
  'Transição bancária de mandato': ['relatorio'],
  // administrativo e secretaria
  'Substituição provisória da Presidência': ['oficios'],
  'Livros, atas, arquivo e documentos': ['op:protocolos'],
  'Registro e fiscalização de patrimônio': ['op:patrimonio'],
  'Protocolo e resposta a requerimentos': ['op:protocolos', 'contatos'],
  'Organização e fiscalização interna': ['oficios', 'agenda'],
  'Assembleias, eleições e reuniões': ['agenda', 'oficios'],
  'Admissão e demissão de associados': ['tramites', 'associados'],
  'Requerimentos e atendimento': ['op:protocolos', 'contatos'],
  'Filiações e desligamentos': ['tramites', 'associados'],
  'Organização documental': ['op:protocolos'],
  // comunicação
  'Pauta jornalística e informação aos associados': ['op:editorial', 'noticias'],
  'Monitoramento de notícias e manifestações': ['op:editorial'],
  'Representação e contatos institucionais': ['agenda', 'oficios'],
  'Acervo jornalístico, midiático e bibliotecário': ['noticias'],
  'Campanhas e comunicação institucional': ['op:editorial', 'midia'],
  'Cerimonial e cobertura de eventos': ['agenda', 'op:editorial'],
  'Planejamento e controle de informações': ['oficios', 'agenda'],
  'Ouvidoria e relacionamento institucional': ['contatos', 'sugestoes', 'agenda'],
  'Política de comunicação e imagem': ['op:editorial'],
  // jurídico
  'Organização do atendimento jurídico': ['atendimentos'],
  'Relatório mensal de atendimentos': ['op:relatorio_juridico'],
  'Seminários, palestras e orientação': ['agenda', 'midia'],
  'Informações sobre andamento processual': ['juridico'],
  'Priorização dos atendimentos': ['atendimentos'],
  'Arquivo jurídico e melhoria de serviços': ['juridico'],
  'Administração e expedientes do Jurídico': ['oficios'],
  // eventos
  'Esporte, cultura e lazer': ['op:projetos_sociais'],
  'Campanhas e eventos com a sociedade': ['op:projetos_sociais'],
  'Apoio às atividades sociais das diretorias': ['op:projetos_sociais', 'agenda'],
  'Propostas mensais ou trimestrais de projetos': ['op:projetos_sociais', 'pedidos'],
  'Propostas de convênios de interesse social': ['parceiros'],
  // mulheres
  'Prevenção e combate à violência contra a mulher': ['op:acoes_mulheres'],
  'Projetos de igualdade de gênero': ['op:acoes_mulheres'],
  'Empoderamento e protagonismo profissional': ['op:acoes_mulheres', 'agenda'],
  'Integração das profissionais de Segurança Pública': ['op:acoes_mulheres', 'rol'],
  'Conscientização e participação na sociedade': ['op:acoes_mulheres', 'noticias'],
  'Participação institucional e associativa': ['rol', 'op:acoes_mulheres'],
  // conselho fiscal
  'Exame mensal de balancete e livros': ['op:fiscalizacao', 'financeiro'],
  'Análise de balanços e patrimônio': ['op:patrimonio', 'financeiro'],
  'Requisição de documentação comprobatória': ['oficios'],
  'Acompanhamento de serviços contábeis': ['financeiro'],
  'Convocação extraordinária de assembleia': ['oficios'],
  'Viabilidade, custo e benefício de projetos': ['op:fiscalizacao'],
  'Manifestação sobre bens e investimentos': ['op:fiscalizacao'],
  'Cumprimento estatutário e apuração': ['oficios'],
  'Reunião mensal, ata e comissões': ['agenda'],
  'Transição de gestão do Conselho Fiscal': ['relatorio'],
  // FASS, consultivo, regionais e recursos
  'Acompanhamento de recursos do fundo': ['op:fass_programas'],
  'Programas de assistência social e saúde': ['op:fass_programas'],
  'Visitas e apoio aos associados': ['op:fass_programas', 'materiais'],
  'Relatório resumido à Diretoria': ['relatorio'],
  'Pautas e reuniões consultivas': ['op:consultas', 'agenda'],
  'Direitos e negociações salariais': ['op:consultas'],
  'Proposições legislativas': ['op:consultas'],
  'Mobilização e intercâmbio': ['op:consultas', 'agenda'],
  'Representação e apoio regional': ['op:regional'],
  'Proposta orçamentária regional': ['op:regional'],
  'Assembleia e implantação regional': ['agenda', 'oficios'],
  'Controle patrimonial e movimentação regional': ['op:regional'],
  'Composição e instalação': ['oficios', 'agenda'],
  'Controle de prazo e sessões': ['op:sessoes_recursos'],
  'Encerramento administrativo': ['op:sessoes_recursos'],
};

const dentro = (ym: string | null | undefined, p: { de: string; ate: string }) => !!ym && ym.slice(0, 7) >= p.de && ym.slice(0, 7) <= p.ate;
const mesDe = (r: Registro) => (r.competencia || r.criado_em).slice(0, 7);

export function Obrigacoes({ setor, u, rows, loading, abrirFerramenta }: { setor: SetorId; u: UsuarioEquipe; rows: Registro[]; loading: boolean; abrirFerramenta: (id: string) => void }) {
  const { rows: ops } = useTable<Operacao>('crm_operacoes');
  const { rows: contabeis } = useTable<RelatorioContabil>('financeiro_relatorios', setor === 'financeiro' && veFinancas(u));
  const [registrar, setRegistrar] = useState<Atividade | null>(null);
  const [relatorio, setRelatorio] = useState(false);
  const info = PASTAS[setor];
  const daPasta = rows.filter((r) => r.setor === setor && r.status !== 'arquivada');

  /** O que já foi feito nas ferramentas também vale, sem registrar de novo. */
  const feitoNaFerramenta = (nome: string, p: { de: string; ate: string }) => {
    const op = (f: string, status: string) => ops.some((o) => o.ferramenta === f && o.dados.status === status && dentro(String(o.dados.mes ?? ''), p));
    if (nome === 'Relatório mensal de atendimentos') return op('relatorio_juridico', 'Encaminhado');
    if (nome === 'Exame mensal de balancete e livros') return op('fiscalizacao', 'Parecer emitido');
    if (nome === 'Entrega de balancete mensal ao Conselho Fiscal') return contabeis.some((r) => r.ativo !== false && r.tipo === 'Balancete mensal' && dentro(r.competencia, p));
    return false;
  };
  const itens = info.atividades.map((a) => {
    const meus = daPasta.filter((r) => r.categoria === a.nome).sort((x, y) => mesDe(y).localeCompare(mesDe(x)) || y.criado_em.localeCompare(x.criado_em));
    const freq = PRAZOS[a.nome];
    const p = freq && periodo(freq);
    const feito = !!p && (meus.some((r) => r.status === 'concluida' && dentro(mesDe(r), p)) || feitoNaFerramenta(a.nome, p));
    const limite = a.prazo === 'dia15' ? todayIso().slice(0, 8) + '15' : '';
    return { a, p, feito, limite, vencido: !!limite && !feito && limite < todayIso(), ultimo: meus.find((r) => r.status === 'concluida'), abertos: meus.filter((r) => r.status !== 'concluida').length };
  });
  const comPrazo = itens.filter((i) => i.p);
  const outras = itens.filter((i) => !i.p);
  const faltam = comPrazo.filter((i) => !i.feito).length;

  const linha = ({ a, p, feito, limite, vencido, ultimo, abertos }: (typeof itens)[number]) => {
    const atalhos = (ONDE[a.nome] ?? []).filter((x) => (x === 'relatorio' ? true : x.startsWith('op:') ? temFerramenta(setor, x.slice(3)) : ATALHOS[x].pode(u))).slice(0, 2);
    return (
      <article key={a.nome} className={'obr-item' + (vencido ? ' vencido' : '')}>
        <div className="obr-texto">
          <small className="estatuto-ref">{a.ref}</small>
          <h3>{a.nome}</h3>
          {p && !loading && (
            <span className={'obr-situacao ' + (feito ? 'feito' : vencido ? 'vencido' : 'falta')}>
              {feito ? <CheckCircle2 size={14} /> : vencido ? <AlertCircle size={14} /> : <Clock size={14} />}
              {feito ? 'Feito' : vencido ? `Venceu em ${fmtDate(limite)}` : limite ? `Fazer até ${fmtDate(limite)}` : 'A fazer'} · {p.nome}
            </span>
          )}
          {(ultimo || abertos > 0) && <small className="muted">{[ultimo && `Último registro: ${ultimo.titulo}${p ? '' : ` (${nomeMes(mesDe(ultimo))})`}`, abertos > 0 && `${abertos} em andamento`].filter(Boolean).join(' · ')}</small>}
        </div>
        <div className="obr-acoes">
          {atalhos.map((x) => {
            if (x === 'relatorio') return <button key={x} type="button" className="btn peq" onClick={() => setRelatorio(true)}><Printer size={14} /> Gerar relatório</button>;
            if (x.startsWith('op:')) return <button key={x} type="button" className="btn peq" onClick={() => abrirFerramenta(x.slice(3))}>{nomeFerramenta(x.slice(3))} <ArrowRight size={14} /></button>;
            const t = ATALHOS[x];
            return t.fora
              ? <a key={x} className="btn peq" href={t.link} target="_blank" rel="noreferrer">{t.nome} <ExternalLink size={13} /></a>
              : <a key={x} className="btn peq" href={href(t.link)}>{t.nome} <ArrowRight size={14} /></a>;
          })}
          <button type="button" className={'btn peq' + (p && !feito ? ' primario' : '')} onClick={() => setRegistrar(a)}><Check size={14} /> Registrar</button>
        </div>
      </article>
    );
  };

  return (
    <section className="bloco obrigacoes" aria-label="Obrigações do Estatuto">
      <div className="bloco-titulo pasta-titulo">
        <div>
          <h2>Obrigações do Estatuto</h2>
          <p className="muted peq-txt">{info.artigo}{comPrazo.length && !loading ? ` · ${faltam ? `${faltam} a fazer` : 'tudo em dia'}` : ''}</p>
        </div>
        <button type="button" className="btn" onClick={() => setRelatorio(true)}><Printer size={15} /> Relatório da pasta</button>
      </div>
      {comPrazo.length > 0 && <div className="obr-lista">{comPrazo.map(linha)}</div>}
      {outras.length > 0 && (
        <details className="obr-outras" open={!comPrazo.length}>
          <summary><b>{comPrazo.length ? 'Outras atribuições' : 'Atribuições'}</b> <small className="muted">{outras.length}, quando ocorrerem</small></summary>
          <div className="obr-lista">{outras.map(linha)}</div>
        </details>
      )}
      {registrar && <Registrar atividade={registrar} setor={setor} u={u} onClose={() => setRegistrar(null)} />}
      {relatorio && <RelatorioPasta setor={setor} u={u} registros={daPasta} ops={ops} onClose={() => setRelatorio(false)} />}
    </section>
  );
}

/** Registro curto: o que foi feito, mês, documento e observação. */
function Registrar({ atividade: a, setor, u, onClose }: { atividade: Atividade; setor: SetorId; u: UsuarioEquipe; onClose: () => void }) {
  const freq = PRAZOS[a.nome];
  const p = freq && periodo(freq);
  const atual = todayIso().slice(0, 7);
  const [mes, setMes] = useState(p && !dentro(atual, p) ? p.ate : atual);
  const [titulo, setTitulo] = useState(p ? `${a.nome} · ${p.nome}` : '');
  const [doc, setDoc] = useState('');
  const [obs, setObs] = useState('');
  const [feito, setFeito] = useState(true);
  const [prazo, setPrazo] = useState('');
  const [arrecadado, setArrecadado] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const fass = a.nome === 'Repasse ao FASS';
  const umPorCento = Math.round(Number(arrecadado || 0)) / 100;
  const mudarArrecadado = (v: string) => {
    setArrecadado(v);
    setTitulo(Number(v) > 0 ? `Repasse de ${fmtMoney(Math.round(Number(v)) / 100)} ao FASS (1% de ${fmtMoney(Number(v))})` : '');
  };
  const salvar = async () => {
    if (busy) return;
    if (!titulo.trim()) return setErro('Escreva o que foi feito.');
    if (!mes) return setErro('Informe o mês de referência.');
    setBusy(true); setErro('');
    try {
      await save('demandas_setoriais', { setor, categoria: a.nome, titulo: titulo.trim(), descricao: '', status: feito ? 'concluida' : 'andamento', prioridade: 'normal', prazo: feito ? null : prazo || null, competencia: mes + '-01', referencia_documental: doc.trim(), resultado: obs.trim() }, u.nome);
      flash(feito ? 'Registrado.' : 'Registrado como em andamento.');
      onClose();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo={a.nome} onClose={() => !busy && onClose()} base={<>
      <button className="btn" onClick={onClose} disabled={busy}>Cancelar</button>
      <button className="btn primario" onClick={salvar} disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
    </>}>
      <fieldset className="grade" disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="estatuto-orientacao"><b>{a.ref}</b><p>{a.orientacao}</p></div>
        {fass && <Campo label="Total arrecadado das mensalidades no mês (R$)" dica={umPorCento > 0 ? `1% = ${fmtMoney(umPorCento)}` : 'O sistema calcula o 1% do fundo.'}><input type="number" inputMode="decimal" min={0} step="0.01" value={arrecadado} onChange={(e) => mudarArrecadado(e.target.value)} /></Campo>}
        <Campo label="O que foi feito"><input maxLength={180} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></Campo>
        <div className="grade g2">
          <Campo label="Mês de referência"><input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></Campo>
          <Campo label="Situação"><select value={feito ? 'sim' : 'nao'} onChange={(e) => setFeito(e.target.value === 'sim')}><option value="sim">Já foi feito</option><option value="nao">Em andamento</option></select></Campo>
        </div>
        {!feito && <Campo label="Prazo (opcional)"><input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} /></Campo>}
        <Campo label="Documento (opcional)" dica="Número da ata, ofício ou protocolo."><input maxLength={300} value={doc} onChange={(e) => setDoc(e.target.value)} /></Campo>
        <Campo label="Observação (opcional)" dica="Sem dados pessoais nem informações sigilosas."><textarea rows={3} maxLength={3000} value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
      </fieldset>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

/** Relatório de atividades: junta os registros e as ferramentas da pasta num documento para imprimir ou salvar em PDF. */
function RelatorioPasta({ setor, u, registros, ops, onClose }: { setor: SetorId; u: UsuarioEquipe; registros: Registro[]; ops: Operacao[]; onClose: () => void }) {
  const hoje = todayIso();
  const [de, setDe] = useState(hoje.slice(0, 4) + '-01');
  const [ate, setAte] = useState(hoje.slice(0, 7));
  const p = { de, ate };
  const regs = registros.filter((r) => dentro(mesDe(r), p));
  const ferramentas = resumoOperacoes(setor, ops, de, ate);
  const total = regs.length + ferramentas.reduce((s, f) => s + f.linhas.length, 0);
  const gerar = () => { if (imprimirRelatorio(setor, u, p, regs, ferramentas)) onClose(); };
  return (
    <Modal titulo="Relatório da pasta" onClose={onClose} base={<>
      <button className="btn" onClick={onClose}>Cancelar</button>
      <button className="btn primario" onClick={gerar} disabled={!de || !ate || de > ate}><Printer size={15} /> Gerar para imprimir</button>
    </>}>
      <div className="grade">
        <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn peq" onClick={() => { setDe(hoje.slice(0, 7)); setAte(hoje.slice(0, 7)); }}>Este mês</button>
          <button type="button" className="btn peq" onClick={() => { setDe(hoje.slice(0, 4) + '-01'); setAte(hoje.slice(0, 7)); }}>Este ano</button>
        </div>
        <div className="grade g2">
          <Campo label="De"><input type="month" value={de} onChange={(e) => setDe(e.target.value)} /></Campo>
          <Campo label="Até"><input type="month" value={ate} onChange={(e) => setAte(e.target.value)} /></Campo>
        </div>
        {de > ate ? <p className="erro">O início deve ser antes do fim.</p> : <p className="muted peq-txt">{total ? `${total} registro(s) no período.` : 'Nenhum registro no período. O relatório sai em branco.'}</p>}
      </div>
    </Modal>
  );
}

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
function imprimirRelatorio(setor: SetorId, u: UsuarioEquipe, p: { de: string; ate: string }, regs: Registro[], ferramentas: ReturnType<typeof resumoOperacoes>): boolean {
  const info = PASTAS[setor];
  const nome = SETORES.find((s) => s.id === setor)?.nome ?? setor;
  const quando = p.de === p.ate ? nomeMes(p.de) : `${nomeMes(p.de)} a ${nomeMes(p.ate)}`;
  const nomes = [...new Set([...info.atividades.map((a) => a.nome), ...regs.map((r) => r.categoria)])].filter((n) => regs.some((r) => r.categoria === n));
  const blocos = nomes.map((n) => {
    const ref = info.atividades.find((a) => a.nome === n)?.ref;
    const li = regs.filter((r) => r.categoria === n).sort((a, b) => mesDe(a).localeCompare(mesDe(b))).map((r) => `<li><b>${esc(r.titulo)}</b> (${esc(nomeMes(mesDe(r)))}${r.status === 'concluida' ? '' : ', em andamento'})${r.referencia_documental ? `<br>Documento: ${esc(r.referencia_documental)}` : ''}${r.descricao ? `<br>${esc(r.descricao)}` : ''}${r.resultado ? `<br>${esc(r.resultado)}` : ''}</li>`).join('');
    return `<h3>${esc(n)}${ref ? ` <small>${esc(ref)}</small>` : ''}</h3><ul>${li}</ul>`;
  }).join('');
  const tabelas = ferramentas.map((f) => `<h3>${esc(f.nome)}</h3>${f.totais.length ? `<p>${f.totais.map(([k, v]) => `${esc(k)}: <b>${esc(v)}</b>`).join(' · ')}</p>` : ''}<table><tr><th>Registro</th><th>Data</th><th>Situação</th></tr>${f.linhas.map((l) => `<tr><td>${esc(l.titulo)}</td><td>${esc(l.data)}</td><td>${esc(l.status)}</td></tr>`).join('')}</table>`).join('');
  const w = window.open('', '_blank');
  if (!w) { flash('Libere a abertura de janelas para ver o relatório.', true); return false; }
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Relatório de atividades · ${esc(nome)}</title><style>
body{font-family:Montserrat,Arial,sans-serif;color:#1a1a1a;max-width:760px;margin:24px auto;padding:0 20px;font-size:14px;line-height:1.5}
header{display:flex;gap:14px;align-items:center;border-bottom:3px solid #06401f;padding-bottom:10px;margin-bottom:18px}header img{width:64px}
h1{font-size:19px;margin:0;color:#06401f}h2{font-size:16px;color:#06401f;margin:26px 0 6px}h3{font-size:14px;margin:16px 0 4px}h3 small{font-weight:400;color:#555}
ul{margin:4px 0;padding-left:20px}li{margin:6px 0}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left}
.ass{margin:80px auto 0;max-width:340px;border-top:1px solid #333;text-align:center;padding-top:4px}@media print{.np{display:none}h3{break-after:avoid}li,tr{break-inside:avoid}}</style></head><body>
<p class="np"><button onclick="print()">Imprimir / salvar em PDF</button></p>
<header><img src="${location.origin}/brand/brasao-contorno-256.png" alt=""><div><h1>Relatório de atividades: ${esc(nome)}</h1><small>Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul</small></div></header>
<p><b>Período:</b> ${esc(quando)}<br><b>Base no Estatuto:</b> ${esc(info.artigo)}</p>
${blocos ? `<h2>Atividades registradas</h2>${blocos}` : ''}${tabelas ? `<h2>Ferramentas da pasta</h2>${tabelas}` : ''}${!blocos && !tabelas ? '<p>Nenhuma atividade registrada no período.</p>' : ''}
<p style="margin-top:28px">Emitido em ${esc(fmtDate(todayIso()))} por ${esc(u.nome)}.</p>
<div class="ass">Responsável pela pasta</div></body></html>`);
  w.document.close();
  return true;
}
