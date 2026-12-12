import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, IdCard, Instagram, Facebook, Lock, Mail, MapPin, Menu, MessageCircle, Clock, Scale, Users } from 'lucide-react';
import { BRASAO_GRANDE, JURIDICO_URL, ORG } from '../lib/config';
import { href } from '../lib/router';
import { SIMULACAO } from '../lib/preview';
import { useAnimacoesSite } from './animacoes';

const ITENS = [
  ['/', 'Início'],
  ['/a-aspra', 'A ASPRA'],
  ['/beneficios', 'Benefícios'],
  ['/parceiros', 'Parceiros'],
  ['/noticias', 'Notícias'],
  ['/agenda', 'Agenda'],
  ['/contato', 'Contato'],
] as const;

export function SiteLayout({ path, children }: { path: string; children: ReactNode }) {
  useAnimacoesSite(path);
  const [menu, setMenu] = useState(false);
  const [entrar, setEntrar] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setMenu(false);
    setEntrar(false);
  }, [path]);
  useEffect(() => {
    const fn = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setEntrar(false);
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);
  const ativo = (p: string) => (p === '/' ? path === '/' : path.startsWith(p));

  return (
    <>
      <div className="topo-info">
        <div className="cont">
          <span className="esconde-mob">📍 {ORG.enderecoCurto}</span>
          <span>
            <a href={`https://wa.me/${ORG.whatsapp}`} target="_blank" rel="noreferrer">
              ☎ {ORG.telefone}
            </a>
            <span className="esconde-mob"> · {ORG.horario} · Instagram @{ORG.instagram}</span>
          </span>
        </div>
      </div>
      {SIMULACAO && (
        <div className="aviso-simulacao-site">
          Você está vendo o site com <b>dados de exemplo</b> (modo demonstração). <a href="/#/">Ver o site real</a>
        </div>
      )}
      <header className="cabecalho">
        <div className="cont">
          <Marca />
          <nav className={'menu' + (menu ? ' aberto' : '')}>
            {ITENS.map(([p, n]) => (
              <a key={p} href={href(p)} className={ativo(p) ? 'ativo' : ''}>
                {n}
              </a>
            ))}
            <div className="entrar-wrap" ref={ref}>
              <button className="btn" onClick={() => setEntrar((v) => !v)}>
                <Lock size={15} /> Entrar <ChevronDown size={14} />
              </button>
              {entrar && (
                <div className="entrar-pop">
                  <a href={href('/associado')}>
                    <span className="ic">
                      <IdCard size={19} />
                    </span>
                    <span>
                      <b>Sou associado</b>
                      <small>Carteirinha, avisos e parceiros</small>
                    </span>
                  </a>
                  <a href={href('/painel')}>
                    <span className="ic">
                      <Users size={19} />
                    </span>
                    <span>
                      <b>Equipe ASPRA</b>
                      <small>Secretaria, financeiro e diretoria</small>
                    </span>
                  </a>
                  <a href={JURIDICO_URL} target="_blank" rel="noreferrer">
                    <span className="ic">
                      <Scale size={19} />
                    </span>
                    <span>
                      <b>Jurídico</b>
                      <small>Advogadas da associação</small>
                    </span>
                  </a>
                </div>
              )}
            </div>
            <a className="btn primario btn-destaque" href={href('/filiacao')} style={{ color: '#fff', borderRadius: 10 }}>
              Associe-se
            </a>
          </nav>
          <button className="hamburguer" aria-label="Abrir menu" onClick={() => setMenu((v) => !v)}>
            <Menu />
          </button>
        </div>
      </header>
      <main>{children}</main>
      <footer className="rodape">
        <div className="cont">
          <div className="rodape-grid">
            <div className="rodape-identidade">
              <Marca escura />
              <p className="rodape-lema">{ORG.lema}.</p>
              <p className="slogan">{ORG.slogan.toUpperCase()}.</p>
            </div>
            <nav className="rodape-links" aria-label="Navegação do rodapé">
              <h4>Navegação</h4>
              {ITENS.map(([p, n]) => <a key={p} href={href(p)}>{n}</a>)}
            </nav>
            <nav className="rodape-links" aria-label="Serviços da ASPRA">
              <h4>Serviços</h4>
              <a href={href('/filiacao')}>Associe-se</a>
              <a href={href('/associado')}>Área do Associado</a>
              <a href={JURIDICO_URL} target="_blank" rel="noreferrer">Jurídico</a>
              <a href={href('/painel')}>Acesso da equipe</a>
            </nav>
            <div className="rodape-atendimento">
              <h4>Atendimento</h4>
              <div className="rodape-contatos">
                <a href={href('/contato')}><MapPin size={17} aria-hidden="true" /><span>{ORG.endereco}</span></a>
                <div><Clock size={17} aria-hidden="true" /><span>{ORG.horario}</span></div>
                <a href={`https://wa.me/${ORG.whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle size={17} aria-hidden="true" /><span>{ORG.telefone}</span></a>
                <a href={`mailto:${ORG.email}`}><Mail size={17} aria-hidden="true" /><span>{ORG.email}</span></a>
              </div>
              <div className="rodape-redes">
                <a href={`https://instagram.com/${ORG.instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={20} /></a>
                <a href={`https://facebook.com/${ORG.facebook}`} target="_blank" rel="noreferrer" aria-label="Facebook"><Facebook size={20} /></a>
              </div>
            </div>
          </div>
          <div className="base">
            <div className="rodape-legal">
              <span>CNPJ {ORG.cnpj}</span>
              <span>Utilidade pública: {ORG.utilidadePublica}</span>
            </div>
            <span>© {new Date().getFullYear()} ASPRA-MS</span>
          </div>
        </div>
      </footer>
      <a
        className="zap-flutuante"
        href={`https://wa.me/${ORG.whatsapp}?text=${encodeURIComponent('Olá, ASPRA-MS! Vim pelo site.')}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Falar no WhatsApp"
      >
        <MessageCircle size={28} />
      </a>
    </>
  );
}

/** Brasão + filete dourado + sigla e nome completo, como nas artes da ASPRA. */
export function Marca({ escura }: { escura?: boolean }) {
  return (
    <a className={'marca-full' + (escura ? ' escura' : '')} href={href('/')} aria-label={ORG.nome}>
      <img src={BRASAO_GRANDE} alt="Brasão ASPRA-MS – União e Justiça" />
      <span className="sep" />
      <span>
        <b>ASPRA-MS</b>
        <small>{ORG.nome}</small>
      </span>
    </a>
  );
}

export function PaginaTopo({ kicker, titulo, texto }: { kicker: string; titulo: string; texto?: string }) {
  return (
    <section className="pagina-topo">
      <div className="cont">
        <div className="kicker">{kicker}</div>
        <h1>{titulo}</h1>
        {texto && <p>{texto}</p>}
      </div>
    </section>
  );
}
