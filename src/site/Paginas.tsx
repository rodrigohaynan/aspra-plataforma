import { useEffect, useRef, useState } from 'react';
import { BadgePercent, ChevronRight, Clock, Copy, Gavel, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Users, X } from 'lucide-react';
import { Campo, flash, Vazio } from '../components/ui';
import { JURIDICO_URL, ORG, SITE_URL } from '../lib/config';
import { enquadramentoParceiro, errMsg, fmtTime, maskPhone } from '../lib/format';
import { href } from '../lib/router';
import { insertPublic, useTable } from '../lib/store';
import type { Evento, Parceiro } from '../lib/types';
import { PaginaTopo } from './Layout';
import { COMPOSICAO_INSTITUCIONAL } from '../lib/diretoria';

function linkParceiro(valor?: string) {
  if (!valor?.trim()) return undefined;
  try {
    const url = new URL(valor.trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export const linkParceiroPublico = (p: Pick<Parceiro, 'id'>) => new URL('/parceiros/' + encodeURIComponent(p.id), SITE_URL).href;
export function ParceiroCard({ p, abrirInicial = false }: { p: Parceiro; abrirInicial?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [logoFalhou, setLogoFalhou] = useState(false);
  useEffect(() => { setLogoFalhou(false); }, [p.logo]);
  const logo = p.logo && !logoFalhou ? p.logo : undefined;
  const site = linkParceiro(p.site) || (p.site && /^[\w.-]+\.[a-z]{2,}(?:[/:?#]|$)/i.test(p.site.trim()) ? linkParceiro('https://' + p.site.trim()) : undefined);
  const telefone = p.telefone?.replace(/\D/g, '');
  const fechar = () => dialog.current?.close();
  const linkPublico = linkParceiroPublico(p);
  useEffect(() => { if (abrirInicial && dialog.current && !dialog.current.open) { dialog.current.showModal(); setAberto(true); } }, [abrirInicial]);

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = anterior; };
  }, [aberto]);

  return (
    <>
      <button type="button" className="cartao parceiro-card" aria-haspopup="dialog" onClick={() => {
        if (dialog.current && !dialog.current.open) {
          dialog.current.showModal();
          setAberto(true);
        }
      }}>
        <span className="parceiro-logo">
          {logo ? <img src={logo} alt="" loading="lazy" style={enquadramentoParceiro(p)} onError={() => setLogoFalhou(true)} /> : <span>{p.nome}</span>}
        </span>
        <span className="corpo parceiro-card-corpo">
          {p.categoria && <span className="tag verde">{p.categoria}</span>}
          <span className="parceiro-card-nome">{p.nome}</span>
          {p.desconto && <span className="desconto parceiro-card-desconto"><BadgePercent size={16} aria-hidden="true" /><span>{p.desconto}</span></span>}
          {p.cidade && <small className="muted parceiro-card-cidade">{p.cidade}</small>}
          <span className="parceiro-card-cta">Ver detalhes <ChevronRight size={16} aria-hidden="true" /></span>
        </span>
      </button>
      <dialog ref={dialog} className="parceiro-dialog" aria-label={p.nome} onClose={() => setAberto(false)} onClick={(e) => {
        if (e.target === e.currentTarget) fechar();
      }}>
        <div className="parceiro-dialog-conteudo">
          <header className="modal-topo parceiro-dialog-topo">
            <h2>{p.nome}</h2>
            <button type="button" className="icone-btn" aria-label="Fechar detalhes" onClick={fechar}><X size={22} /></button>
          </header>
          {aberto && (
            <div className="modal-corpo parceiro-dialog-corpo">
              {logo && <div className="parceiro-dialog-logo"><img src={logo} alt={p.nome} onError={() => setLogoFalhou(true)} /></div>}
              {p.categoria && <span className="tag verde">{p.categoria}</span>}
              {p.desconto && <p className="desconto parceiro-dialog-beneficio"><BadgePercent size={20} aria-hidden="true" /> {p.desconto}</p>}
              {p.descricao && <div className="parceiro-dialog-texto">
                {p.descricao.split(/\n{2,}/).filter((parte) => parte.trim()).map((parte, i) => {
                  const valor = parte.trim();
                  const url = /^https?:\/\/\S+$/i.test(valor) ? linkParceiro(valor) : undefined;
                  if (url && /\.(?:jpe?g|png|webp|gif|avif)(?:[?#]|$)/i.test(url)) {
                    return <a key={i} href={url} target="_blank" rel="noreferrer"><img src={url} alt={'Imagem do convênio ' + p.nome} loading="lazy" /></a>;
                  }
                  return url ? <p key={i}><a href={url} target="_blank" rel="noreferrer">Abrir link ou documento</a></p> : <p key={i}>{valor}</p>;
                })}
              </div>}
              {(p.cidade || p.telefone || p.site) && <div className="parceiro-dialog-contatos">
                {p.cidade && <p><MapPin size={17} aria-hidden="true" /> {p.cidade}</p>}
                {p.telefone && <p><Phone size={17} aria-hidden="true" /> {telefone && telefone.length >= 8 ? <a href={'tel:' + telefone}>{p.telefone}</a> : p.telefone}</p>}
                {p.site && <p>{site ? <a href={site} target="_blank" rel="noreferrer">Acessar site do parceiro <ChevronRight size={15} aria-hidden="true" /></a> : p.site}</p>}
              </div>}
            </div>
          )}
          <footer className="modal-base" style={{ flexWrap: 'wrap' }}>
            <a className="btn peq" href={'https://wa.me/?text=' + encodeURIComponent(p.nome + '\n' + linkPublico)} target="_blank" rel="noreferrer"><MessageCircle size={15}/> WhatsApp</a>
            <button type="button" className="btn peq" onClick={async()=>{try{await navigator.clipboard.writeText(linkPublico);flash('Link do parceiro copiado.');}catch{flash('Não foi possível copiar. Abra o link direto.');}}}><Copy size={15}/> Copiar link</button>
            <a className="btn peq" href={linkPublico}>Link direto</a>
            <button type="button" className="btn primario" onClick={fechar}>Fechar</button>
          </footer>
        </div>
      </dialog>
    </>
  );
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function EventoItem({ e }: { e: Evento }) {
  const d = new Date(e.inicio);
  return (
    <div className="evento-item">
      <div className="evento-data">
        <div>
          <b>{d.getDate()}</b>
          <br />
          <small>{MESES[d.getMonth()]}</small>
        </div>
      </div>
      <div>
        <h3 style={{ fontSize: 16, margin: '2px 0 6px', fontWeight: 800 }}>{e.titulo}</h3>
        <div className="muted peq-txt">
          <Clock size={13} style={{ verticalAlign: -2 }} /> {fmtTime(e.inicio)}
          {e.fim ? ' às ' + fmtTime(e.fim) : ''} {e.local && <>· <MapPin size={13} style={{ verticalAlign: -2 }} /> {e.local}</>}
        </div>
        {e.descricao && <p className="peq-txt" style={{ margin: '6px 0 0' }}>{e.descricao}</p>}
      </div>
    </div>
  );
}

export function SobrePage() {
  return (
    <>
      <PaginaTopo kicker="A ASPRA" titulo={ORG.nome} texto={`ASPRA-MS · ${ORG.lema}`} />
      <section className="secao clara">
        <div className="cont grade g2" style={{ gap: 40, alignItems: 'start' }}>
          <div>
            <div className="kicker">Quem somos</div>
            <h2 style={{ fontSize: 30, fontWeight: 900 }}>{ORG.lema}</h2>
            <p>
              A ASPRA-MS representa e apoia os praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do
              Sul, com defesa de direitos, suporte jurídico e benefícios para os associados e suas famílias.
            </p>
            <p>
              Reconhecida como entidade de utilidade pública pela {ORG.utilidadePublica}, a associação atua junto aos
              Comandos, ao Governo do Estado e à Assembleia Legislativa em nome da categoria.
            </p>
            <p className="muted peq-txt">CNPJ {ORG.cnpj}</p>
            <div className="linha" style={{ marginTop: 18 }}>
              <a className="btn primario" href={href('/filiacao')}>
                Associe-se
              </a>
              <a className="btn" href={href('/contato')}>
                Fale conosco
              </a>
            </div>
          </div>
          <div className="grade" style={{ gap: 14 }}>
            <div className="servico">
              <span className="ic">
                <ShieldCheck />
              </span>
              <h3>Missão</h3>
              <p>Defender os direitos e valorizar os praças da PMMS e do CBMMS, com união e justiça.</p>
            </div>

          </div>
        </div>
      </section>
      <section className="secao composicao-institucional" aria-labelledby="composicao-titulo">
        <div className="cont">
          <div className="secao-titulo"><div><div className="kicker">Gestão institucional</div><h2 id="composicao-titulo">Diretoria e órgãos da ASPRA-MS</h2></div></div>
          <div className="composicao-grade">
            {COMPOSICAO_INSTITUCIONAL.map(grupo => (
              <section key={grupo.titulo} className={'bloco composicao-grupo' + (grupo.id === 'diretoria' ? ' composicao-diretoria' : '')}>
                <h3><Users size={20} aria-hidden="true"/> {grupo.titulo}</h3>
                <ul className="composicao-pessoas">
                  {grupo.membros.map(m => <li key={m.cargo + m.nome}><span className="composicao-cargo">{m.cargo}</span><strong>{m.nome}</strong></li>)}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export function BeneficiosPage() {
  return (
    <>
      <PaginaTopo kicker="Benefícios" titulo="Tudo o que a ASPRA-MS oferece" texto="Mensalidade por desconto em folha (Econsig). Situações excepcionais são analisadas pela Diretoria Financeira." />
      <section className="secao">
        <div className="cont cartoes">
          <div className="servico">
            <span className="ic"><Gavel /></span>
            <h3>Assessoria jurídica</h3>
            <p>Orientação, acompanhamento e defesa nas esferas administrativa e judicial: processos disciplinares, sindicâncias, recursos de concursos, ações coletivas e defesa criminal ligada à função.</p>
            <a className="btn link" href={JURIDICO_URL} target="_blank" rel="noreferrer">Acessar o jurídico →</a>
          </div>
          <div className="servico">
            <span className="ic"><BadgePercent /></span>
            <h3>Parceiros e convênios</h3>
            <p>Academias, escolas, clubes, parques e serviços com desconto para associados e dependentes.</p>
            <a className="btn link" href={href('/parceiros')}>Ver parceiros →</a>
          </div>
          <div className="servico">
            <span className="ic"><Users /></span>
            <h3>Representação da categoria</h3>
            <p>A diretoria acompanha pautas salariais, promoções, cursos e condições de trabalho dos praças.</p>
            <a className="btn link" href={href('/noticias')}>Ver notícias →</a>
          </div>
        </div>
      </section>
    </>
  );
}

export function ParceiroPage({id}: {id: string}) {
  const {rows,loading}=useTable<Parceiro>('parceiros');
  const p=rows.find(x=>x.id===id&&x.ativo);
  return <><PaginaTopo kicker="Parceiros" titulo={p?.nome||'Clube de vantagens ASPRA-MS'} texto={p?.desconto||'Benefícios para associados'}/>
    <section className="secao"><div className="cont"><a className="btn" href={href('/parceiros')}>Todos os parceiros</a>
    {loading?<Vazio>Carregando…</Vazio>:p?<div style={{maxWidth:480,margin:'18px auto'}}><ParceiroCard key={p.id} p={p} abrirInicial/></div>:<Vazio>Parceiro não encontrado ou indisponível.</Vazio>}</div></section></>;
}
export function ParceirosPage() {
  const { rows, loading } = useTable<Parceiro>('parceiros');
  const ativos = rows.filter((p) => p.ativo);
  const cats = [...new Set(ativos.map((p) => p.categoria))];
  const [cat, setCat] = useState('');
  return (
    <>
      <PaginaTopo kicker="Parceiros" titulo="Clube de vantagens ASPRA-MS" texto="Apresente a carteirinha digital do aplicativo e garanta o desconto." />
      <section className="secao">
        <div className="cont">
          <div className="filtros">
            <button className={'filtro' + (!cat ? ' ativo' : '')} onClick={() => setCat('')}>Todos</button>
            {cats.map((c) => (
              <button key={c} className={'filtro' + (cat === c ? ' ativo' : '')} onClick={() => setCat(c)}>{c}</button>
            ))}
          </div>
          {loading ? <Vazio>Carregando…</Vazio> : (
            <div className="cartoes">
              {ativos.filter((p) => !cat || p.categoria === cat).map((p) => <ParceiroCard key={p.id} p={p} />)}
            </div>
          )}
          <div className="faixa-cta" style={{ marginTop: 36 }}>
            <div>
              <h2>Quer ser parceiro da ASPRA-MS?</h2>
              <p>Ofereça condições especiais a policiais e bombeiros militares e suas famílias.</p>
            </div>
            <a className="btn ouro grande" href={href('/contato?assunto=Quero ser parceiro')}>Fale com a gente</a>
          </div>
        </div>
      </section>
    </>
  );
}

export function AgendaPage() {
  const { rows, loading } = useTable<Evento>('eventos');
  const lista = rows
    .filter((e) => e.publico && new Date(e.inicio) >= new Date(new Date().toDateString()))
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  return (
    <>
      <PaginaTopo kicker="Agenda" titulo="Eventos, assembleias e plantões" />
      <section className="secao">
        <div className="cont grade g2">
          {loading ? <Vazio>Carregando…</Vazio> : lista.length ? lista.map((e) => <EventoItem key={e.id} e={e} />) : <Vazio>Nenhum evento agendado.</Vazio>}
        </div>
      </section>
    </>
  );
}

export function ContatoPage({ assunto }: { assunto?: string }) {
  const [f, setF] = useState({ nome: '', telefone: '', email: '', assunto: assunto ?? 'Dúvida', mensagem: '' });
  const [enviado, setEnviado] = useState(false);
  const [busy, setBusy] = useState(false);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await insertPublic('contatos_site', { ...f, lida: false });
      setEnviado(true);
    } catch (err) {
      flash(errMsg(err), true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PaginaTopo kicker="Contato" titulo="Fale com a ASPRA-MS" texto={ORG.horario} />
      <section className="secao">
        <div className="cont grade g2" style={{ gap: 30, alignItems: 'start' }}>
          <div className="grade" style={{ gap: 14 }}>
            <a className="servico" href={`https://wa.me/${ORG.whatsapp}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
              <span className="ic"><MessageCircle /></span>
              <h3>WhatsApp {ORG.telefone}</h3>
              <p>Resposta mais rápida, em horário comercial.</p>
            </a>
            <div className="servico">
              <span className="ic"><MapPin /></span>
              <h3>Sede</h3>
              <p>{ORG.endereco}</p>
            </div>
            <div className="servico">
              <span className="ic"><Mail /></span>
              <h3>E-mail</h3>
              <p>{ORG.email}</p>
            </div>
          </div>
          <div className="painel-form">
            {enviado ? (
              <div className="sucesso">
                <span className="ic"><Phone size={34} /></span>
                <h2>Mensagem enviada!</h2>
                <p className="muted">A secretaria vai responder pelo telefone ou e-mail informado.</p>
              </div>
            ) : (
              <form className="grade" onSubmit={enviar}>
                <h2 style={{ fontWeight: 900 }}>Envie sua mensagem</h2>
                <Campo label="Nome"><input required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
                <div className="grade g2">
                  <Campo label="WhatsApp"><input required value={f.telefone} onChange={(e) => setF({ ...f, telefone: maskPhone(e.target.value) })} inputMode="tel" /></Campo>
                  <Campo label="E-mail (opcional)"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Campo>
                </div>
                <Campo label="Assunto">
                  <select value={f.assunto} onChange={(e) => setF({ ...f, assunto: e.target.value })}>
                    {['Dúvida', 'Filiação', 'Jurídico', 'Parceiros', 'Quero ser parceiro', 'Financeiro', 'Imprensa', 'Outro'].map((a) => <option key={a}>{a}</option>)}
                  </select>
                </Campo>
                <Campo label="Mensagem"><textarea required value={f.mensagem} onChange={(e) => setF({ ...f, mensagem: e.target.value })} /></Campo>
                <button className="btn primario grande" disabled={busy}>Enviar</button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
