import { Login } from './components/Login';
import { FlashHost } from './components/ui';
import { Agenda } from './crm/Agenda';
import { Associados } from './crm/Associados';
import { Contatos, Mensagens } from './crm/Comunicacao';
import { Filiacoes } from './crm/Filiacoes';
import { Oficios, ParceirosAdmin } from './crm/Gestao';
import { Importar } from './crm/Importar';
import { CrmLayout, SemAcesso } from './crm/Layout';
import { NoticiasAdmin } from './crm/Noticias';
import { Painel } from './crm/Painel';
import { Pastas } from './crm/Pastas';
import { AgendaSetorial, Financeiro, RolMulheres } from './crm/Especializados';
import { Usuarios } from './crm/Usuarios';
import { Despesas } from './crm/Despesas';
import { AprovacoesMidia, Implantacao, veAprovacoes, veImplantacao } from './crm/Implantacao';
import { Tramites } from './crm/Tramites';
import { Aniversarios } from './crm/Aniversarios';
import { veAniversarios } from './lib/aniversarios';
import { veTramites } from './lib/tramites';
import { aplicarConfigFin, veFinancas, type ConfigFin } from './lib/financas';
import { useTable } from './lib/store';
import { podeVer, useSessao } from './lib/auth';
import { TrocarSenha } from './components/Senha';
import { useRoute } from './lib/router';
import type { ModuloId, UsuarioEquipe } from './lib/types';
import { AreaAssociado } from './site/AreaAssociado';
import { ValidarCartao } from './site/Validar';
import { FiliacaoPage } from './site/Filiacao';
import { Home } from './site/Home';
import { SiteLayout } from './site/Layout';
import { NoticiaPage, NoticiasPage } from './site/Noticias';
import { AgendaPage, BeneficiosPage, ContatoPage, ParceiroPage, ParceirosPage, SobrePage } from './site/Paginas';

export default function App() {
  const { path, query } = useRoute();
  return (
    <>
      {path.startsWith('/painel') ? <Crm path={path} query={query} /> : path === '/associado' ? <AreaAssociado /> : path.startsWith('/validar/') ? <ValidarCartao token={decodeURIComponent(path.slice(9))} /> : (
        <SiteLayout path={path}>
          <Site path={path} query={query} />
        </SiteLayout>
      )}
      <FlashHost />
    </>
  );
}

function Site({ path, query }: { path: string; query: URLSearchParams }) {
  if (path === '/') return <Home />;
  if (path === '/a-aspra') return <SobrePage />;
  if (path === '/beneficios') return <BeneficiosPage />;
  if (path === '/parceiros') return <ParceirosPage />;
  if (path.startsWith('/parceiros/')) return <ParceiroPage key={path} id={decodeURIComponent(path.slice(11))} />;
  if (path === '/agenda') return <AgendaPage />;
  if (path === '/contato') return <ContatoPage assunto={query.get('assunto') ?? undefined} />;
  if (path === '/filiacao') return <FiliacaoPage />;
  if (path === '/noticias') return <NoticiasPage key={query.get('c') ?? ''} categoria={query.get('c') ?? undefined} />;
  if (path.startsWith('/noticias/')) return <NoticiaPage slug={decodeURIComponent(path.slice(10))} />;
  return <Home />;
}

const MODULO_POR_ROTA: Record<string, ModuloId> = {
  '': 'painel',
  associados: 'associados',
  filiacoes: 'filiacoes',
  importar: 'importar',
  oficios: 'oficios',
  mensagens: 'mensagens',
  contatos: 'contatos',
  agenda: 'agenda',
  noticias: 'noticias',
  parceiros: 'parceiros',
  usuarios: 'usuarios',
};

function Crm({ path, query }: { path: string; query: URLSearchParams }) {
  const { sessao, pronto } = useSessao();
  const { rows: cfgFin } = useTable<ConfigFin>('financeiro_config', sessao?.tipo === 'equipe');
  aplicarConfigFin(cfgFin[0]);
  if (!pronto) return null;
  if (!sessao) return <Login destino="painel" />;
  if (sessao.trocarSenha) return <TrocarSenha obrigatoria onClose={() => {}} />;
  if (sessao.tipo === 'associado') {
    window.location.hash = '/associado';
    return null;
  }
  const u = sessao.usuario;
  const rota = path.replace(/^\/painel\/?/, '');
  const modulo = MODULO_POR_ROTA[rota] ?? 'painel';
  return (
    <CrmLayout u={u} path={path}>
      {rota === 'minha-agenda' ? <AgendaSetorial key={u.id} u={u}/> : rota === 'financeiro' ? (veFinancas(u) ? <Financeiro u={u}/> : <SemAcesso/>) : rota === 'despesas' ? (veFinancas(u) ? <Despesas key={u.id} u={u}/> : <SemAcesso/>) : rota === 'implantacao' ? (veImplantacao(u) ? <Implantacao key={u.id} u={u}/> : <SemAcesso/>) : rota === 'aniversarios' ? (veAniversarios(u) ? <Aniversarios key={u.id} u={u}/> : <SemAcesso/>) : rota === 'tramites' ? (veTramites(u) ? <Tramites key={u.id} u={u}/> : <SemAcesso/>) : rota === 'aprovacoes' ? (veAprovacoes(u) ? <AprovacoesMidia key={u.id} u={u}/> : <SemAcesso/>) : rota === 'mulheres' ? (u.admin || u.setor==='mulheres' ? <RolMulheres key={u.id} u={u}/> : <SemAcesso/>) : rota === 'pastas' || (!rota && !u.admin) ? <Pastas key={u.id + ':' + u.setor} u={u} /> : podeVer(u, modulo) ? <Tela rota={rota} u={u} query={query} /> : <SemAcesso />}
    </CrmLayout>
  );
}

function Tela({ rota, u, query }: { rota: string; u: UsuarioEquipe; query: URLSearchParams }) {
  switch (rota) {
    case 'associados':
      return <Associados u={u} filtroInicial={query.get('s') ?? undefined} />;
    case 'filiacoes':
      return <Filiacoes u={u} />;
    case 'importar':
      return <Importar u={u} />;
    case 'oficios':
      return <Oficios u={u} />;
    case 'mensagens':
      return <Mensagens u={u} />;
    case 'contatos':
      return <Contatos u={u} />;
    case 'agenda':
      return <Agenda u={u} />;
    case 'noticias':
      return <NoticiasAdmin u={u} nova={query.get('nova') === '1'} />;
    case 'parceiros':
      return <ParceirosAdmin u={u} />;
    case 'usuarios':
      return <Usuarios u={u} />;
    default:
      return <Painel u={u} />;
  }
}
