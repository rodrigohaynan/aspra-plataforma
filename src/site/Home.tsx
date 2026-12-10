import { useState } from 'react';
import { ArrowRight, BadgePercent, CalendarDays, Gavel, IdCard, Landmark, Users } from 'lucide-react';
import { BRASAO_GRANDE, JURIDICO_URL, ORG } from '../lib/config';
import { href } from '../lib/router';
import { useTable } from '../lib/store';
import type { Evento, Parceiro } from '../lib/types';
import { NoticiaCard, usePublicadas } from './Noticias';
import { EventoItem, ParceiroCard } from './Paginas';

export function Home() {
  const [fotoPronta, setFotoPronta] = useState(false);
  const { noticias } = usePublicadas();
  const { rows: parceiros } = useTable<Parceiro>('parceiros');
  const { rows: eventos } = useTable<Evento>('eventos');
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
              <a className="btn ouro grande" href={href('/filiacao')}>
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
          <div className="cartoes rolagem-mobile">
            {noticias.slice(0, 6).map((n) => (
              <NoticiaCard key={n.id} n={n} />
            ))}
          </div>
          {!noticias.length && <p className="muted">As notícias da ASPRA-MS aparecem aqui assim que forem publicadas pelo painel.</p>}
        </div>
      </section>

      <section className="secao clara">
        <div className="cont">
          <div className="secao-titulo">
            <div>
              <div className="kicker">Por que se associar</div>
              <h2>A associação que está do seu lado</h2>
            </div>
          </div>
          <div className="cartoes servicos-grade">
            <Servico ic={<Gavel />} t="Assessoria jurídica" d="Advogadas da associação para defesa disciplinar, criminal e administrativa, com acompanhamento do seu processo." link={JURIDICO_URL} />
            <Servico ic={<BadgePercent />} t="Clube de vantagens" d="Descontos em academias, escolas, lazer e serviços. É só mostrar a carteirinha digital." link={href('/parceiros')} />
            <Servico ic={<Landmark />} t="Representação" d="A diretoria leva as demandas dos praças ao Comando, ao Governo e à Assembleia Legislativa." link={href('/noticias')} />
            <Servico ic={<CalendarDays />} t="Eventos e sede" d="Arraiaspra, confraternizações, sorteios e a sede da associação aberta aos associados e famílias." link={href('/agenda')} />
            <Servico ic={<IdCard />} t="Carteirinha digital" d="No celular, com QR Code para validar a situação em parceiros e eventos." link={href('/associado')} />
            <Servico ic={<Users />} t="Dependentes inclusos" d="Cônjuge e filhos aproveitam os benefícios dos parceiros conveniados." link={href('/beneficios')} />
          </div>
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
            <div className="grade g3 rolagem-mobile">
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
            <a className="btn ouro grande" href={href('/filiacao')}>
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

function Servico({ ic, t, d, link }: { ic: React.ReactNode; t: string; d: string; link: string }) {
  return (
    <a className="servico" href={link} style={{ textDecoration: 'none' }} {...(link.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
      <span className="ic">{ic}</span>
      <h3>{t}</h3>
      <p>{d}</p>
    </a>
  );
}

/** Faixa de parceiros que passa sozinha, bem devagar. Para quando o mouse ou o dedo está em cima. */
function CarrosselParceiros({ parceiros }: { parceiros: Parceiro[] }) {
  if (!parceiros.length) return null;
  // repete a lista até encher a faixa e depois duplica, para o giro não ter emenda
  let base = parceiros;
  while (base.length < 8) base = [...base, ...parceiros];
  const voltas = [...base, ...base];
  const segundosPorCartao = 14; // quanto maior, mais devagar
  return (
    <div className="carrossel-parceiros" aria-label="Parceiros da ASPRA-MS">
      <div className="carrossel-trilho" style={{ animationDuration: `${base.length * segundosPorCartao}s` }}>
        {voltas.map((p, i) => (
          <div key={p.id + '-' + i} className="carrossel-item" aria-hidden={i >= parceiros.length || undefined} inert={i >= parceiros.length || undefined}>
            <ParceiroCard p={p} />
          </div>
        ))}
      </div>
    </div>
  );
}
