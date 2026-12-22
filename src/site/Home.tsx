import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BadgePercent, CalendarDays, ChevronLeft, ChevronRight, Gavel, IdCard, Landmark, LogIn, UserPlus, Users } from 'lucide-react';
import { BRASAO_GRANDE, ORG } from '../lib/config';
import { CarteiraGirando } from './CarteiraGirando';
import { Modal } from '../components/ui';
import { artePadraoParceiro } from '../lib/parceirosArtes';
import { href } from '../lib/router';
import { usePublico } from '../lib/store';
import type { Evento, Parceiro } from '../lib/types';
import { NoticiaCard, usePublicadas } from './Noticias';
import { EventoItem, ParceiroCard } from './Paginas';

export function Home() {
  const [fotoPronta, setFotoPronta] = useState(false);
  const [escolhaCarteira, setEscolhaCarteira] = useState(false);
  const { noticias } = usePublicadas();
  const { rows: parceiros } = usePublico<Parceiro>('parceiros');
  const { rows: eventos } = usePublico<Evento>('eventos');
  const wellhub = parceiros.filter((p) => /wellhub/i.test(p.nome));
  const proximos = eventos
    .filter((e) => e.publico && new Date(e.inicio) >= new Date(new Date().toDateString()))
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .slice(0, 3);
  return (
    <>
      <section className={'hero hero-inicio' + (fotoPronta ? ' hero-com-foto' : '')}>
        <img className="hero-foto" src="/brand/aspra-hero.webp" alt="" aria-hidden="true" fetchPriority="high" onLoad={() => setFotoPronta(true)} onError={() => setFotoPronta(false)} />
        <div className="hero-mascara" aria-hidden="true" />
        <div className="cont">
          <div>
            <span className="selo">Filiação 100% online · em 5 minutos</span>
            <h1>
              Força, união e <span className="ouro-texto">justiça</span> para quem protege Mato Grosso do Sul.
            </h1>
            <p>
              A ASPRA-MS representa os praças da Polícia Militar e do Corpo de Bombeiros Militar com assessoria jurídica,
              benefícios e presença onde as decisões são tomadas.
            </p>
            <div className="linha">
              <a className="btn ouro grande btn-destaque" href={href('/filiacao')}>
                Quero me associar <ArrowRight size={18} />
              </a>
              <a className="btn contorno-claro grande" href={href('/associado')}>
                Já sou associado
              </a>
            </div>
            <ul className="hero-checks">
              <li>✔ Assessoria jurídica</li>
              <li>✔ Carteirinha digital</li>
              <li>✔ Descontos em parceiros</li>
            </ul>
          </div>
          <div className="hero-brasao">
            <img src={BRASAO_GRANDE} alt="Brasão ASPRA-MS: União e Justiça" />
          </div>
        </div>
        {fotoPronta && <small className="hero-foto-legenda">Imagem ilustrativa</small>}
      </section>

      <section className="secao">
        <div className="cont">
          <div className="secao-titulo">
            <div>
              <div className="kicker">Últimas notícias</div>
              <h2>Acontece na ASPRA-MS</h2>
            </div>
            <a className="btn" href={href('/noticias')}>
              Ver todas <ArrowRight size={16} />
            </a>
          </div>
          <div className="cartoes mini-noticias">
            {noticias.slice(0, 6).map((n) => (
              <NoticiaCard key={n.id} n={n} />
            ))}
          </div>
          {!noticias.length && <p className="muted">As notícias da ASPRA-MS aparecem aqui assim que forem publicadas pelo painel.</p>}
        </div>
      </section>

      {(!wellhub.length || wellhub.some((p) => p.ativo)) && <DestaqueWellhub p={wellhub.find((p) => p.ativo)} />}

      <section className="secao clara">
        <div className="cont">
          <div className="secao-titulo">
            <div>
              <div className="kicker">Por que se associar</div>
              <h2>A associação que está do seu lado</h2>
            </div>
          </div>
          <div className="cartoes servicos-grade">
            <Servico ic={<Gavel />} t="Assessoria jurídica" d="Advogadas da associação para defesa disciplinar, criminal e administrativa, com acompanhamento do seu processo." link={href('/associado?ir=juridico')} />
            <Servico ic={<BadgePercent />} t="Clube de vantagens" d="Descontos em academias, escolas, lazer e serviços. É só mostrar a carteirinha digital." link={href('/parceiros')} />
            <Servico ic={<Landmark />} t="Representação" d="A diretoria leva as demandas dos praças ao Comando, ao Governo e à Assembleia Legislativa." link={href('/noticias')} />
            <Servico ic={<CalendarDays />} t="Eventos e sede" d="Arraiaspra, confraternizações, sorteios e a sede da associação aberta aos associados e famílias." link={href('/agenda')} />
            <Servico ic={<IdCard />} t="Carteirinha digital" d="No celular, com QR Code para validar a situação em parceiros e eventos." link={href('/associado')} />
            <Servico ic={<Users />} t="Dependentes inclusos" d="Cônjuge e filhos aproveitam os benefícios dos parceiros conveniados." link={href('/beneficios')} />
          </div>
        </div>
      </section>

      <section className="secao carteira-secao">
        <div className="cont carteira-layout">
          <div className="carteira-texto">
            <div className="kicker">Carteirinha digital</div>
            <h2>Sua carteirinha no celular</h2>
            <p>Na frente, sua foto e seus dados. No QR Code, a confirmação de sócio ativo que o parceiro lê na hora para liberar o desconto.</p>
            <ul className="hero-checks escuro"><li>✔ Sem plástico e sem fila</li><li>✔ Validação em tempo real</li><li>✔ Vale para você e seus dependentes nos parceiros</li></ul>
            <button type="button" className="btn ouro grande btn-destaque" onClick={() => setEscolhaCarteira(true)}>Quero a minha <ArrowRight size={18} /></button>
          </div>
          <CarteiraGirando />
          {escolhaCarteira && <Modal titulo="Você já é associado?" onClose={() => setEscolhaCarteira(false)}>
            <div className="escolha-carteira">
              <a className="btn primario grande" href={href('/associado')}><LogIn size={18} /> Sou associado · Fazer login</a>
              <a className="btn ouro grande" href={href('/filiacao')}><UserPlus size={18} /> Não sou associado · Associe-se já</a>
            </div>
          </Modal>}
        </div>
      </section>

      <section className="secao">
        <div className="cont">
          <div className="secao-titulo">
            <div>
              <div className="kicker">Parceiros</div>
              <h2>Descontos para você e sua família</h2>
            </div>
            <a className="btn" href={href('/parceiros')}>
              Todos os parceiros <ArrowRight size={16} />
            </a>
          </div>
          <CarrosselParceiros parceiros={parceiros.filter((p) => p.ativo)} />
        </div>
      </section>

      {proximos.length > 0 && (
        <section className="secao clara">
          <div className="cont">
            <div className="secao-titulo">
              <div>
                <div className="kicker">Agenda</div>
                <h2>Próximos eventos</h2>
              </div>
              <a className="btn" href={href('/agenda')}>
                Agenda completa <ArrowRight size={16} />
              </a>
            </div>
            <div className="grade g3 mini-agenda">
              {proximos.map((e) => (
                <EventoItem key={e.id} e={e} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="secao">
        <div className="cont">
          <div className="faixa-cta">
            <div>
              <h2>Ainda não é associado?</h2>
              <p>Filie-se em 4 passos, pelo celular. Mensalidade por desconto em folha (Econsig).</p>
            </div>
            <a className="btn ouro grande btn-destaque" href={href('/filiacao')}>
              Associe-se agora <ArrowRight size={18} />
            </a>
          </div>
          <p className="muted peq-txt" style={{ textAlign: 'center', marginTop: 18 }}>
            Dúvidas? WhatsApp {ORG.telefone} · {ORG.horario}
          </p>
        </div>
      </section>
    </>
  );
}

/** Destaque do convênio Wellhub. O texto vem do cadastro; se a leitura falhar, fica um texto simples. Some só se o parceiro for ocultado no painel. */
function DestaqueWellhub({ p }: { p?: Parceiro }) {
  const [semArte, setSemArte] = useState(false);
  const nome = p?.nome ?? 'Wellhub';
  return (
    <section className="destaque-wellhub" aria-label={'Parceiro em destaque: ' + nome}>
      <a className="cont" href={href(p ? '/parceiros/' + encodeURIComponent(p.id) : '/parceiros')}>
        {!semArte ? <img src={artePadraoParceiro('Wellhub')} alt={nome} onError={() => setSemArte(true)} /> : <strong className="destaque-wellhub-nome">{nome}</strong>}
        <span className="destaque-wellhub-texto">
          <small>Parceiro em destaque</small>
          <b>{p?.desconto || 'Benefício para associados'}</b>
          {p?.descricao && <span>{p.descricao.split(/\n/)[0]}</span>}
        </span>
        <span className="btn destaque-wellhub-btn">Quero aproveitar <ArrowRight size={16} /></span>
      </a>
    </section>
  );
}

function Servico({ ic, t, d, link }: { ic: React.ReactNode; t: string; d: string; link: string }) {
  return (
    <a className="servico" href={link} style={{ textDecoration: 'none' }} {...(link.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
      <span className="ic">{ic}</span>
      <h3>{t}</h3>
      <p>{d}</p>
    </a>
  );
}

/**
 * Faixa de parceiros que passa sozinha, bem devagar, e também anda com o dedo
 * (arrastar para o lado) ou pelas setas. Ao tocar, para; volta a andar sozinha logo depois.
 */
export function CarrosselParceiros({ parceiros }: { parceiros: Parceiro[] }) {
  const faixa = useRef<HTMLDivElement>(null);
  const pausa = useRef(0); // até quando fica parado (ms)
  const segurando = useRef(false);
  const pos = useRef(0);
  // repete a lista até encher a faixa e depois duplica, para o giro não ter emenda
  let base = parceiros;
  while (base.length && base.length < 8) base = [...base, ...parceiros];
  const voltas = [...base, ...base];

  useEffect(() => {
    const el = faixa.current;
    if (!el || !parceiros.length) return;
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const PX_POR_SEG = 22; // velocidade: quanto menor, mais devagar
    let ultimo = performance.now();
    let raf = 0;
    const metade = () => el.scrollWidth / 2;
    const passo = (agora: number) => {
      const dt = Math.min(64, agora - ultimo);
      ultimo = agora;
      if (!semMovimento && !segurando.current && agora > pausa.current) {
        pos.current += (PX_POR_SEG * dt) / 1000;
        if (pos.current >= metade()) pos.current -= metade();
        el.scrollLeft = pos.current;
      } else {
        pos.current = el.scrollLeft;
      }
      raf = requestAnimationFrame(passo);
    };
    // quando a pessoa arrasta e passa do fim ou do começo, dá a volta sem emenda
    const aoRolar = () => {
      if (el.scrollLeft >= metade()) el.scrollLeft -= metade();
      else if (el.scrollLeft <= 0 && segurando.current) el.scrollLeft += metade();
      pos.current = el.scrollLeft;
    };
    const parar = () => { segurando.current = true; };
    const soltar = () => { segurando.current = false; pausa.current = performance.now() + 3500; };
    el.addEventListener('scroll', aoRolar, { passive: true });
    el.addEventListener('pointerdown', parar);
    el.addEventListener('touchstart', parar, { passive: true });
    el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && parar());
    el.addEventListener('pointerleave', soltar);
    el.addEventListener('touchend', soltar, { passive: true });
    el.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && soltar());
    raf = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', aoRolar);
    };
  }, [parceiros.length]);

  if (!parceiros.length) return null;
  const andar = (dir: 1 | -1) => {
    const el = faixa.current;
    if (!el) return;
    const item = el.querySelector<HTMLElement>('.carrossel-item');
    const largura = item ? item.offsetWidth + parseFloat(getComputedStyle(item.parentElement!).columnGap || '0') : 240;
    pausa.current = performance.now() + 4000;
    if (dir < 0 && el.scrollLeft < largura) el.scrollLeft += el.scrollWidth / 2;
    el.scrollBy({ left: dir * largura, behavior: 'smooth' });
  };

  return (
    <div className="carrossel-caixa">
      <button type="button" className="carrossel-seta esq" aria-label="Parceiro anterior" onClick={() => andar(-1)}><ChevronLeft size={20} /></button>
      <div className="carrossel-parceiros" ref={faixa} role="region" aria-label="Parceiros da ASPRA-MS. Arraste para o lado para ver mais.">
        <div className="carrossel-trilho">
          {voltas.map((p, i) => (
            <div key={p.id + '-' + i} className="carrossel-item">
              <ParceiroCard p={p} />
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="carrossel-seta dir" aria-label="Próximo parceiro" onClick={() => andar(1)}><ChevronRight size={20} /></button>
      <p className="carrossel-dica">Arraste para o lado ou use as setas</p>
    </div>
  );
}
