import { definirVerComo } from '../lib/verComo';
import { veAniversarios } from '../lib/aniversarios';
import { minhaVez, veTramites, type Tramite } from '../lib/tramites';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Sininho } from '../components/Sininho';
import { useAvisosEquipe, useSino, type Sino } from '../lib/sininho';
import { TrocarSenha } from '../components/Senha';
import {
  CalendarDays,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  IdCard,
  Globe,
  Handshake,
  Inbox,
  LayoutDashboard,
  KeyRound,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareText,
  Scale,
  ShieldCheck,
  UserPlus,
  Receipt,
  Sparkles,
  Users, UserCheck, Cake, Eye, Gavel, MessageSquareHeart, Wallet, HandCoins, Lightbulb, Accessibility, Newspaper, TrendingUp } from 'lucide-react';
import { BRASAO } from '../lib/config';
import { JURIDICO_URL } from '../lib/config';
import { podeEditar, podeVer, sair } from '../lib/auth';
import { href } from '../lib/router';
import { veAprovacoes, veImplantacao, type ItemImpl } from './Implantacao';
import { aprovaDespesa, veFinancas, type Despesa } from '../lib/financas';
import { SIMULACAO,PERFIS_TESTE,PERFIL_TESTE,urlTeste } from '../lib/preview';
import { atendeJuridico, editaAdvogados, noticiasParaAprovar, situacaoContato, veSugestoes, type PedidoJuridico, type Sugestao } from '../lib/atendimento';
import { cautelaVencida, cuidaFass, cuidaSugestoesMidia, eDiretor, type Cautela, type SugestaoMidia } from '../lib/pedidos';
import { DEMO, resetDemo, useTable } from '../lib/store';
import { SETORES, type ContatoSite, type Filiacao, type ModuloId, type Noticia, type UsuarioEquipe } from '../lib/types';

const NAV: { grupo?: string; id: ModuloId; nome: string; ic: ReactNode; path: string }[] = [
  { id: 'painel', nome: 'Visão geral', ic: <LayoutDashboard size={18} />, path: '/painel' },
  { grupo: 'Secretaria', id: 'associados', nome: 'Associados', ic: <Users size={18} />, path: '/painel/associados' },
  { id: 'filiacoes', nome: 'Filiações do site', ic: <UserPlus size={18} />, path: '/painel/filiacoes' },
  { id: 'importar', nome: 'Importar planilhas', ic: <FileSpreadsheet size={18} />, path: '/painel/importar' },
  { id: 'oficios', nome: 'Ofícios', ic: <FileText size={18} />, path: '/painel/oficios' },
  { id: 'mensagens', nome: 'Mensagens prontas', ic: <MessageSquareText size={18} />, path: '/painel/mensagens' },
  { id: 'contatos', nome: 'Fale conosco', ic: <Inbox size={18} />, path: '/painel/contatos' },
  { grupo: 'Diretoria', id: 'agenda', nome: 'Agendas', ic: <CalendarDays size={18} />, path: '/painel/agenda' },
  { id: 'noticias', nome: 'Notícias', ic: <Megaphone size={18} />, path: '/painel/noticias' },
  { id: 'parceiros', nome: 'Parceiros', ic: <Handshake size={18} />, path: '/painel/parceiros' },
  { grupo: 'Administração', id: 'usuarios', nome: 'Usuários e acessos', ic: <ShieldCheck size={18} />, path: '/painel/usuarios' },
];

/** O sininho fica no topo do celular e, no computador, ao lado do título de cada tela (Barra). */
const SinoCtx = createContext<Sino | null>(null);

export function CrmLayout({ u, path, children, real }: { u: UsuarioEquipe; path: string; children: ReactNode; real?: UsuarioEquipe }) {
  const admin = real ?? (u.admin ? u : undefined);
  const { rows: equipeVer } = useTable<UsuarioEquipe>('usuarios_equipe', !!admin && !SIMULACAO);
  const opcoesVer = equipeVer.filter((x) => x.ativo && x.id !== admin?.id).sort((a, b) => a.nome.localeCompare(b.nome));
  const [aberta, setAberta] = useState(false);
  const [trocar, setTrocar] = useState(false);
  const { rows: filiacoes } = useTable<Filiacao>('filiacoes');
  const { rows: contatos } = useTable<ContatoSite>('contatos_site');
  const encaminhadas = contatos.filter((c) => c.encaminhada_para === u.id && situacaoContato(c) === 'encaminhada');
  const vejoFale = podeVer(u, 'contatos') || contatos.some((c) => c.encaminhada_para === u.id);
  const { rows: noticias } = useTable<Noticia>('noticias', podeEditar(u, 'noticias'));
  const { rows: pedidosJur } = useTable<PedidoJuridico>('juridico_pedidos', atendeJuridico(u));
  const { rows: sugestoes } = useTable<Sugestao>('sugestoes', veSugestoes(u));
  const pendJur = pedidosJur.filter((p) => p.status === 'solicitado').length;
  const pendSug = sugestoes.filter((s) => !s.lida).length;
  const { rows: despesas } = useTable<Despesa>('despesas', veFinancas(u) || eDiretor(u));
  const pendMeus = despesas.filter((d) => d.solicitante_id === u.id && d.status === 'recusada').length;
  const { rows: sugMidia } = useTable<SugestaoMidia>('sugestoes_midia', cuidaSugestoesMidia(u));
  const pendSugMidia = sugMidia.filter((s) => s.status === 'nova').length;
  const { rows: cautelas } = useTable<Cautela>('fass_cautelas', cuidaFass(u));
  const pendFass = cautelas.filter(cautelaVencida).length;
  const { rows: midias } = useTable<ItemImpl>('aprovacoes_midia', u.admin || ['presidencia', 'secretaria'].includes(u.setor));
  const { rows: tramites } = useTable<Tramite>('tramites', veTramites(u));
  const pendTram = tramites.filter((t) => minhaVez(t, u)).length;
  const pendMidia = midias.filter((m) => m.status === 'aguardando').length;
  const pendDesp = veFinancas(u) ? despesas.filter((d) => d.status === 'aguardando').length : 0;
  const badges: Partial<Record<ModuloId, number>> = {
    filiacoes: filiacoes.filter((f) => f.status === 'recebida').length,
    contatos: podeVer(u, 'contatos') ? contatos.filter((c) => situacaoContato(c) === 'nova').length : encaminhadas.length,
    noticias: noticiasParaAprovar(u, noticias).length,
  };
  const setor = SETORES.find((s) => s.id === u.setor);
  const sino = useSino(u.id, useAvisosEquipe(u));
  return (
    <div className="crm">
      {aberta && <div className="lateral-fundo" onClick={() => setAberta(false)} aria-hidden="true" />}
      <aside className={'lateral' + (aberta ? ' aberta' : '')} onClick={() => setAberta(false)}>
        <a className="marca" href={href('/painel')}>
          <img src={BRASAO} alt="" />
          <span>
            <b>ASPRA-MS</b>
            <small>{u.admin ? "Gestão institucional" : setor?.nome || "Minha pasta"}</small>
          </span>
        </a>
        <nav>
          <a href={href('/painel/pastas')} className={(path === '/painel/pastas' || (!u.admin && path === '/painel')) ? 'ativo' : ''}>
            <LayoutDashboard size={18} /> {u.admin ? 'Todas as pastas' : 'Minha diretoria'}
          </a>
          {u.admin&&!real&&!SIMULACAO&&opcoesVer.length>0&&<label className="ver-como-menu"><Eye size={16}/><select aria-label="Ver o sistema como" value="" onChange={(e)=>{if(e.target.value){definirVerComo(e.target.value);setAberta(false);}}}><option value="">Ver o sistema como…</option>{opcoesVer.map((x)=><option key={x.id} value={x.id}>{x.nome.split(' ').slice(0,2).join(' ')} · {x.cargo || x.setor}</option>)}</select></label>}
          <a href={href('/painel/minha-agenda')} className={path==='/painel/minha-agenda'?'ativo':''}><CalendarDays size={18}/> Minha agenda</a>
          {eDiretor(u)&&<a href={href('/painel/meus-pedidos')} className={path==='/painel/meus-pedidos'?'ativo':''}><HandCoins size={18}/> Meus pedidos ao Financeiro{!!pendMeus&&<span className="badge">{pendMeus}</span>}</a>}
          {(eDiretor(u)||cuidaSugestoesMidia(u))&&<a href={href('/painel/sugestoes-midia')} className={path==='/painel/sugestoes-midia'?'ativo':''}><Lightbulb size={18}/> Sugestões de mídia{!!pendSugMidia&&<span className="badge">{pendSugMidia}</span>}</a>}
          {cuidaFass(u)&&<a href={href('/painel/materiais-fass')} className={path==='/painel/materiais-fass'?'ativo':''}><Accessibility size={18}/> Materiais ortopédicos{!!pendFass&&<span className="badge">{pendFass}</span>}</a>}
          {veFinancas(u)&&(u.admin||u.setor!=='financeiro')&&<a href={href('/painel/financeiro')} className={path==='/painel/financeiro'?'ativo':''}><FileSpreadsheet size={18}/> Gestão financeira</a>}
          {veFinancas(u)&&<a href={href('/painel/despesas')} className={path==='/painel/despesas'||path==='/painel/despesas-mensais'?'ativo':''}><Receipt size={18}/> Despesas e fornecedores{!!pendDesp&&aprovaDespesa(u)&&<span className="badge">{pendDesp}</span>}</a>}
          {veFinancas(u)&&<a href={href('/painel/caixa-futuro')} className={path==='/painel/caixa-futuro'?'ativo':''}><TrendingUp size={18}/> Caixa futuro</a>}
          {veFinancas(u)&&<a href={href('/painel/mensalidades')} className={path==='/painel/mensalidades'?'ativo':''}><Wallet size={18}/> Mensalidades</a>}
          {atendeJuridico(u)&&<a href={href('/painel/atendimentos')} className={path==='/painel/atendimentos'?'ativo':''}><Gavel size={18}/> Atendimentos jurídicos{!!pendJur&&<span className="badge">{pendJur}</span>}</a>}
          {editaAdvogados(u)&&<a href={href('/painel/time-juridico')} className={path==='/painel/time-juridico'?'ativo':''}><Gavel size={18}/> Time jurídico no site</a>}
          {veSugestoes(u)&&<a href={href('/painel/sugestoes')} className={path==='/painel/sugestoes'?'ativo':''}><MessageSquareHeart size={18}/> Sugestões e elogios{!!pendSug&&<span className="badge">{pendSug}</span>}</a>}
          {veAniversarios(u)&&<a href={href('/painel/aniversarios')} className={path==='/painel/aniversarios'?'ativo':''}><Cake size={18}/> Aniversários</a>}
          {podeVer(u,'associados')&&<a href={href('/painel/diario-oficial')} className={path==='/painel/diario-oficial'?'ativo':''}><Newspaper size={18}/> Diário Oficial</a>}
          {veTramites(u)&&<a href={href('/painel/tramites')} className={path==='/painel/tramites'?'ativo':''}><UserCheck size={18}/> Inclusões e desfiliações{!!pendTram&&<span className="badge">{pendTram}</span>}</a>}
          {veAprovacoes(u)&&<a href={href('/painel/aprovacoes')} className={path==='/painel/aprovacoes'?'ativo':''}><ShieldCheck size={18}/> Aprovação de mídia{!!pendMidia&&<span className="badge">{pendMidia}</span>}</a>}
          {veImplantacao(u)&&<a href={href('/painel/implantacao')} className={path==='/painel/implantacao'?'ativo':''}><Sparkles size={18}/> Futuras implantações</a>}
          {(u.admin||u.setor==='mulheres')&&<a href={href('/painel/mulheres')} className={path==='/painel/mulheres'?'ativo':''}><Users size={18}/> Rol de mulheres</a>}
          {(u.admin||u.setor==='mulheres')&&<a href={href('/painel/mulheres-datas')} className={path==='/painel/mulheres-datas'?'ativo':''}><CalendarDays size={18}/> Datas das mulheres</a>}
          {NAV.filter((n) => (n.id === 'contatos' ? vejoFale : podeVer(u, n.id)) && (n.id !== 'painel' || u.admin)).map((n) => (
            <div key={n.id} style={{ display: 'contents' }}>
              {n.grupo && <div className="grupo">{n.grupo}</div>}
              <a href={href(n.path)} className={(n.path === '/painel' ? path === '/painel' : path.startsWith(n.path)) ? 'ativo' : ''}>
                {n.ic} {n.nome}
                {!!badges[n.id] && <span className="badge">{badges[n.id]}</span>}
              </a>
            </div>
          ))}
          <div className="grupo">Atalhos</div>
          <a href={JURIDICO_URL} target="_blank" rel="noreferrer">
            <Scale size={18} /> Sistema jurídico <ExternalLink size={13} style={{ marginLeft: 'auto' }} />
          </a>
          <a href={href('/associado')}>
            <IdCard size={18} /> Meu cartão de sócio
          </a>
          <a href="/#/" target="_blank" rel="noreferrer">
            <Globe size={18} /> Ver o site <ExternalLink size={13} style={{ marginLeft: 'auto' }} />
          </a>
        </nav>
        <div className="usuario">
          <b>{u.nome}</b>
          {u.cargo} · {setor?.nome}
          {u.admin && ' · Admin'}
          {!real && <button className="btn peq contorno-claro" style={{ marginTop: 10, width: '100%' }} onClick={() => setTrocar(true)}>
            <KeyRound size={14} /> Trocar minha senha
          </button>}
          <button className="btn peq contorno-claro" style={{ marginTop: 6, width: '100%' }} onClick={() => sair()}>
            <LogOut size={14} /> Sair
          </button>
        </div>
      </aside>
      {trocar && <TrocarSenha onClose={() => setTrocar(false)} />}
      <div className="principal">
        <div className="crm-topo-mob">
          <button className="btn peq" onClick={() => setAberta(true)} aria-label="Menu">
            <Menu size={18} />
          </button>
          <b>ASPRA-MS · Painel</b>
          <Sininho key={path} sino={sino} />
        </div>
        {real&&<div className="aviso-demo simulacao-banner ver-como-banner"><div><b>VENDO COMO · {u.nome}</b><br/><small>{u.cargo || u.setor} · menus e telas iguais aos dele, com dados reais. Somente leitura.</small></div><select aria-label="Ver como outro usuário" value={u.id} onChange={(e)=>definirVerComo(e.target.value)}>{opcoesVer.map((x)=><option key={x.id} value={x.id}>{x.nome.split(' ')[0]} · {x.cargo || x.setor}</option>)}</select><button className="btn peq" onClick={()=>definirVerComo(null)}><span className="so-desk">Voltar ao meu acesso</span><span className="so-mob">Sair</span></button></div>}
        {SIMULACAO&&<div className="aviso-demo simulacao-banner"><div><b>SIMULAÇÃO · {PERFIL_TESTE?.cargo}</b><br/><small>Dados fictícios; alterações não chegam ao sistema real.</small></div><select aria-label="Trocar perfil de teste" value={PERFIL_TESTE?.id} onChange={e=>window.location.assign(urlTeste(e.target.value))}>{PERFIS_TESTE.map(p=><option key={p.id} value={p.id}>{p.cargo}</option>)}<option value="associado">Associado (Área do Associado)</option></select><a className="btn peq" href="/#/painel/usuarios"><span className="so-desk">Voltar à administração</span><span className="so-mob">Sair</span></a></div>}
        {DEMO && !SIMULACAO && (
          <div className="aviso-demo">
            <b>Modo demonstração.</b> Dados fictícios guardados só neste navegador. Ligue o Supabase para usar com dados reais.
            <button className="btn peq" onClick={() => confirm('Apagar as alterações e restaurar os exemplos?') && resetDemo()}>
              Restaurar exemplos
            </button>
          </div>
        )}
        <SinoCtx.Provider value={sino}>{children}</SinoCtx.Provider>
      </div>
      <nav className="crm-tabbar" aria-label="Atalhos do painel">
        <a href={href('/painel/pastas')} className={path === '/painel/pastas' || path === '/painel' ? 'ativo' : ''}>
          <LayoutDashboard size={20} /><span>Início</span>
        </a>
        <a href={href('/painel/minha-agenda')} className={path === '/painel/minha-agenda' ? 'ativo' : ''}>
          <CalendarDays size={20} /><span>Agenda</span>
        </a>
        {podeVer(u, 'associados') ? (
          <a href={href('/painel/associados')} className={path.startsWith('/painel/associados') ? 'ativo' : ''}>
            <Users size={20} /><span>Associados</span>
          </a>
        ) : (
          <a href={href('/associado')}><IdCard size={20} /><span>Meu cartão</span></a>
        )}
        {vejoFale ? (
          <a href={href('/painel/contatos')} className={path.startsWith('/painel/contatos') ? 'ativo' : ''}>
            <Inbox size={20} /><span>Mensagens</span>{!!badges.contatos && <b className="tab-badge">{badges.contatos}</b>}
          </a>
        ) : podeVer(u, 'noticias') ? (
          <a href={href('/painel/noticias')} className={path.startsWith('/painel/noticias') ? 'ativo' : ''}>
            <Megaphone size={20} /><span>Notícias</span>
          </a>
        ) : null}
        <button type="button" onClick={() => setAberta(true)}>
          <Menu size={20} /><span>Menu</span>
        </button>
      </nav>
    </div>
  );
}

export function Barra({ titulo, sub, children }: { titulo: string; sub?: string; children?: ReactNode }) {
  const sino = useContext(SinoCtx);
  return (
    <div className="barra">
      <div>
        <h1>{titulo}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="linha">{children}{sino && <Sininho sino={sino} className="sino-desk" />}</div>
    </div>
  );
}

export function SemAcesso() {
  return (
    <div className="bloco vazio">
      <ShieldCheck size={36} />
      <h2>Sem acesso a este módulo</h2>
      <p>Peça liberação a um administrador em Usuários e acessos.</p>
    </div>
  );
}
