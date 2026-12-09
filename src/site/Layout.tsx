import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, IdCard, Instagram, Facebook, Lock, Menu, MessageCircle, Scale, Users } from 'lucide-react';
import { BRASAO, JURIDICO_URL, ORG } from '../lib/config';
import { href } from '../lib/router';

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
      <header className="cabecalho">
        <div className="cont">
          <a className="marca" href={href('/')}>
            <img src={BRASAO} alt="Brasão ASPRA-MS" />
            <span>
              <b>ASPRA-MS</b>
              <small>Praças da PM e do CBM de MS</small>
            </span>
          </a>
          <nav className={'menu' + (menu ? ' aberto' : '')}>
            {ITENS.map(([p, n]) => (
              <a key={p} href={href(p)} className={ativo(p) ? 'ativo' : ''}>
                {n}
              </a>
            ))}
            <a href={JURIDICO_URL} target="_blank" rel="noreferrer">
              Jurídico
            </a>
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
            <a className="btn primario" href={href('/filiacao')} style={{ color: '#fff', boxShadow: 'none', borderRadius: 10 }}>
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
          <div className="grade">
            <div>
              <a className="marca" href={href('/')} style={{ color: '#fff', marginBottom: 14 }}>
                <img src={BRASAO} alt="" />
                <span>
                  <b>ASPRA-MS</b>
                  <small style={{ color: '#9fbfab' }}>{ORG.lema}</small>
                </span>
              </a>
              <p style={{ fontSize: 13 }}>{ORG.nome}.</p>
              <p className="slogan">{ORG.slogan.toUpperCase()}.</p>
            </div>
            <div>
              <h4>Navegação</h4>
              {ITENS.map(([p, n]) => (
                <a key={p} href={href(p)}>
                  {n}
                </a>
              ))}
            </div>
            <div>
              <h4>Serviços</h4>
              <a href={href('/filiacao')}>Associe-se</a>
              <a href={href('/associado')}>Área do Associado</a>
              <a href={JURIDICO_URL} target="_blank" rel="noreferrer">
                Jurídico
              </a>
              <a href={href('/painel')}>Acesso da equipe</a>
            </div>
            <div>
              <h4>Atendimento</h4>
              <p style={{ fontSize: 13, margin: 0 }}>
                {ORG.endereco}
                <br />
                {ORG.horario}
                <br />
                {ORG.telefone} · {ORG.email}
              </p>
              <div className="linha" style={{ marginTop: 12 }}>
                <a href={`https://instagram.com/${ORG.instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram">
                  <Instagram />
                </a>
                <a href={`https://facebook.com/${ORG.facebook}`} target="_blank" rel="noreferrer" aria-label="Facebook">
                  <Facebook />
                </a>
              </div>
            </div>
          </div>
          <div className="base">
            <span>
              CNPJ {ORG.cnpj} · Utilidade pública: {ORG.utilidadePublica}
            </span>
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
