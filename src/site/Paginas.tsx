import { useState } from 'react';
import { BadgePercent, Clock, Gavel, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Users } from 'lucide-react';
import { Campo, flash, Vazio } from '../components/ui';
import { JURIDICO_URL, ORG } from '../lib/config';
import { errMsg, fmtTime, maskPhone } from '../lib/format';
import { href } from '../lib/router';
import { insertPublic, useTable } from '../lib/store';
import type { Evento, Parceiro, UsuarioEquipe } from '../lib/types';
import { PaginaTopo } from './Layout';

export function ParceiroCard({ p }: { p: Parceiro }) {
  return (
    <div className="cartao">
      <div className="parceiro-logo">{p.logo ? <img src={p.logo} alt={p.nome} /> : p.nome}</div>
      <div className="corpo">
        <span className="tag verde" style={{ justifySelf: 'start' }}>
          {p.categoria}
        </span>
        <h3>{p.nome}</h3>
        <span className="desconto">
          <BadgePercent size={16} style={{ verticalAlign: -3 }} /> {p.desconto}
        </span>
        {p.descricao && <p>{p.descricao}</p>}
        <small className="muted">{p.cidade}</small>
      </div>
    </div>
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
  const { rows: equipe } = useTable<UsuarioEquipe>('usuarios_equipe');
  const diretoria = equipe.filter((u) => u.ativo && ['presidencia', 'vice', 'juridico', 'financeiro', 'secretaria'].includes(u.setor));
  return (
    <>
      <PaginaTopo kicker="A ASPRA" titulo="Associação de Praças da PM e do CBM de MS" texto={ORG.nome + '.'} />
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
            {diretoria.length > 0 && (
              <div className="bloco">
                <h2>Diretoria</h2>
                <div className="lista-simples">
                  {diretoria.map((u) => (
                    <div key={u.id}>
                      <Users size={16} className="muted" />
                      <span>
                        <b>{u.nome}</b> <span className="muted peq-txt">· {u.cargo}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

export function BeneficiosPage() {
  return (
    <>
      <PaginaTopo kicker="Benefícios" titulo="Tudo o que a ASPRA-MS oferece" texto="Mensalidade acessível, com desconto em folha (Econsig), Pix ou boleto." />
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
