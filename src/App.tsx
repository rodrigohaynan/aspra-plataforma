import { useEffect } from 'react';
import { Abertura } from './components/Abertura';
import { ConviteApp } from './components/ConviteApp';
import { Login } from './components/Login';
import { FlashHost } from './components/ui';
import { Agenda } from './crm/Agenda';
import { Associados } from './crm/Associados';
import { PedidosJuridico, SugestoesAdmin } from './crm/Atendimento';
import { Mensagens } from './crm/Comunicacao';
import { DatasMulheres } from './crm/DatasMulheres';
import { Contatos } from './crm/FaleConosco';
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
import { Mensalidades } from './crm/Mensalidades';
import { TimeJuridico } from './crm/TimeJuridico';
import { atendeJuridico, editaAdvogados, veSugestoes } from './lib/atendimento';
import { Cautelas } from './crm/Cautelas';
import { DiarioOficial } from './crm/DiarioOficial';
import { MeusPedidos } from './crm/MeusPedidos';
import { SugestoesMidia } from './crm/SugestoesMidia';
import { cuidaFass, cuidaSugestoesMidia, eDiretor } from './lib/pedidos';
import { Tramites } from './crm/Tramites';
import { Aniversarios } from './crm/Aniversarios';
import { veAniversarios } from './lib/aniversarios';
import { veTramites } from './lib/tramites';
import { aplicarConfigFin, veFinancas, type ConfigFin } from './lib/financas';
import { useTable } from './lib/store';
import { definirVerComo, useVerComo } from './lib/verComo';
import { podeVer, useSessao } from './lib/auth';
import { TrocarSenha } from './components/Senha';
import { useAbrirNoTopo, useRoute } from './lib/router';
import type { ModuloId, UsuarioEquipe } from './lib/types';
import { AreaAssociado } from './site/AreaAssociado';
import { ValidarCartao } from './site/Validar';
import { FiliacaoPage } from './site/Filiacao';
import { Home } from './site/Home';
import { SiteLayout } from './site/Layout';
import { NoticiaPage, NoticiasPage } from './site/Noticias';
import { AgendaPage, BeneficiosPage, ContatoPage, ParceiroPage, ParceirosPage, SobrePage } from './site/Paginas';

export default function App() {
  const rota = useRoute();
  useAbrirNoTopo(rota);
  const { path, query } = rota;
  return (
    <>
      {!path.startsWith('/painel') && !path.startsWith('/validar/') && <ConviteApp />}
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
  const verComo = useVerComo();
  const real = sessao?.tipo === 'equipe' ? sessao.usuario : null;
  const { rows: equipe, loading: carregandoEquipe } = useTable<UsuarioEquipe>('usuarios_equipe', !!real?.admin && !!verComo);
  useEffect(() => {
    if (verComo && real && (!real.admin || (!carregandoEquipe && equipe.length > 0 && !equipe.some((x) => x.id === verComo)))) definirVerComo(null);
  }, [verComo, real?.id, real?.admin, carregandoEquipe, equipe.length]);
  aplicarConfigFin(cfgFin[0]);
  if (!pronto) return <Abertura />;
  if (!sessao) return <Login destino="painel" />;
  if (sessao.trocarSenha) return <TrocarSenha obrigatoria onClose={() => {}} />;
  if (sessao.tipo === 'associado') {
    window.location.hash = '/associado';
    return null;
  }
  const alvo = sessao.usuario.admin && verComo ? equipe.find((x) => x.id === verComo) : undefined;
  if (sessao.usuario.admin && verComo && !alvo) return <Abertura />;
  // "Ver como": mesma tela e permissões do usuário escolhido (dados reais, somente leitura)
  const u: UsuarioEquipe = alvo ? { ...alvo, admin: false } : sessao.usuario;
  const rota = path.replace(/^\/painel\/?/, '');
  const modulo = MODULO_POR_ROTA[rota] ?? 'painel';
  return (
    <CrmLayout u={u} path={path} real={alvo ? sessao.usuario : undefined}>
      {rota === 'contatos' ? <Contatos key={u.id} u={u}/> : rota === 'mensalidades' ? (veFinancas(u) ? <Mensalidades key={u.id} u={u}/> : <SemAcesso/>) : rota === 'atendimentos' ? (atendeJuridico(u) ? <PedidosJuridico key={u.id}/> : <SemAcesso/>) : rota === 'time-juridico' ? (editaAdvogados(u) ? <TimeJuridico key={u.id} u={u}/> : <SemAcesso/>) : rota === 'sugestoes' ? (veSugestoes(u) ? <SugestoesAdmin key={u.id}/> : <SemAcesso/>) : rota === 'diario-oficial' ? (podeVer(u, 'associados') ? <DiarioOficial key={u.id}/> : <SemAcesso/>) : rota === 'meus-pedidos' ? (eDiretor(u) ? <MeusPedidos key={u.id} u={u}/> : <SemAcesso/>) : rota === 'sugestoes-midia' ? (eDiretor(u) || cuidaSugestoesMidia(u) ? <SugestoesMidia key={u.id} u={u}/> : <SemAcesso/>) : rota === 'materiais-fass' ? (cuidaFass(u) ? <Cautelas key={u.id} u={u}/> : <SemAcesso/>) : rota === 'minha-agenda' ? <AgendaSetorial key={u.id} u={u}/> : rota === 'financeiro' ? (veFinancas(u) ? <Financeiro u={u}/> : <SemAcesso/>) : rota === 'despesas' || rota === 'despesas-mensais' || rota === 'caixa-futuro' ? (veFinancas(u) ? <Despesas key={u.id} u={u} aba={rota === 'caixa-futuro' ? 'caixa' : rota === 'despesas-mensais' ? 'mensais' : query.get('aba') === 'fornecedores' ? 'fornecedores' : (['relatorio', 'cassems', 'diretoria'] as const).find((a) => a === query.get('aba')) ?? 'despesas'}/> : <SemAcesso/>) : rota === 'implantacao' ? (veImplantacao(u) ? <Implantacao key={u.id} u={u}/> : <SemAcesso/>) : rota === 'aniversarios' ? (veAniversarios(u) ? <Aniversarios key={u.id} u={u}/> : <SemAcesso/>) : rota === 'tramites' ? (veTramites(u) ? <Tramites key={u.id} u={u}/> : <SemAcesso/>) : rota === 'aprovacoes' ? (veAprovacoes(u) ? <AprovacoesMidia key={u.id} u={u}/> : <SemAcesso/>) : rota === 'mulheres-datas' ? (u.admin || u.setor==='mulheres' ? <DatasMulheres key={u.id} u={u}/> : <SemAcesso/>) : rota === 'mulheres' ? (u.admin || u.setor==='mulheres' ? <RolMulheres key={u.id} u={u}/> : <SemAcesso/>) : rota === 'pastas' || (!rota && !u.admin) ? <Pastas key={u.id + ':' + u.setor} u={u} /> : podeVer(u, modulo) ? <Tela rota={rota} u={u} query={query} /> : <SemAcesso />}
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
    case 'agenda':
      return <Agenda u={u} />;
    case 'noticias':
      return <NoticiasAdmin u={u} nova={query.get('nova') === '1'} sugestao={query.get('sugestao') ?? undefined} />;
    case 'parceiros':
      return <ParceirosAdmin u={u} />;
    case 'usuarios':
      return <Usuarios u={u} />;
    default:
      return <Painel u={u} />;
  }
}
