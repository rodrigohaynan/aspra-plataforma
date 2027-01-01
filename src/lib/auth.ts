// Login único por CPF e senha. O sistema descobre sozinho se a pessoa é da equipe
// (e de qual setor) ou associado.
import { useEffect, useState } from 'react';
import { DEMO, list, supabase, usarContatos } from './store';
import { onlyDigits } from './format';
import { PERFIL_TESTE,SIMULACAO,SIMULA_ASSOCIADO } from './preview';
import type { Associado, ModuloId, Nivel, SetorId, UsuarioEquipe } from './types';

export type Sessao = (
  | { tipo: 'equipe'; usuario: UsuarioEquipe }
  | { tipo: 'associado'; associado: Associado }
) & { trocarSenha?: boolean };

/** Senha das contas de exemplo do modo demonstração. */
export const SENHA_DEMO = 'aspra2026';
const KEY = 'aspra-plataforma-sessao';

/** No Supabase, o CPF vira um e-mail técnico de login; o e-mail real fica no cadastro. */
export const emailDeLogin = (cpf: string) => `${onlyDigits(cpf)}@login.asprams.com.br`;

let atual: Sessao | null = null;
const subs = new Set<(s: Sessao | null) => void>();
function set(s: Sessao | null) {
  atual = s;
  if (DEMO && !SIMULACAO) {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  }
  subs.forEach((f) => f(s));
}

async function carregarConta(): Promise<Sessao | null> {
  if(PERFIL_TESTE)return {tipo:'equipe',usuario:PERFIL_TESTE};
  if(SIMULA_ASSOCIADO){
    const lista=await list<Associado>('associados');
    const a=lista.find(x=>x.id==='a2')??lista[0];
    return a?{tipo:'associado',associado:a}:null;
  }
  if (DEMO) {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Sessao) : null;
  }
  const { data } = await supabase!.auth.getSession();
  if (!data.session) return null;
  const { data: conta, error } = await supabase!.rpc('minha_conta');
  if (error || !conta) return null;
  const eu = conta as Sessao;
  // Sem o módulo Associados, as telas de mensagens e aniversários usam só os dados de contato.
  usarContatos(eu.tipo === 'equipe' && !podeVer(eu.usuario, 'associados') && !podeEditar(eu.usuario, 'importar') && !podeEditar(eu.usuario, 'filiacoes') && (podeVer(eu.usuario, 'mensagens') || [eu.usuario.setor, ...(eu.usuario.setores_adicionais ?? [])].includes('comunicacao')));
  return { ...eu, trocarSenha: data.session.user.user_metadata?.trocar_senha === true };
}

export async function entrar(cpf: string, senha: string): Promise<Sessao> {
  const d = onlyDigits(cpf);
  if (DEMO) {
    if (senha !== SENHA_DEMO) throw new Error('CPF ou senha incorretos.');
    const equipe = (await list<UsuarioEquipe>('usuarios_equipe')).find((u) => u.cpf === d && u.ativo);
    if (equipe) {
      const s: Sessao = { tipo: 'equipe', usuario: equipe };
      set(s);
      return s;
    }
    const assoc = (await list<Associado>('associados')).find((a) => onlyDigits(a.cpf) === d);
    if (assoc) {
      const s: Sessao = { tipo: 'associado', associado: assoc };
      set(s);
      return s;
    }
    throw new Error('CPF ou senha incorretos.');
  }
  const { error } = await supabase!.auth.signInWithPassword({ email: emailDeLogin(d), password: senha });
  if (error) throw new Error('CPF ou senha incorretos.');
  const s = await carregarConta();
  if (!s) {
    await supabase!.auth.signOut();
    throw new Error('Seu acesso ainda não foi liberado. Fale com a secretaria.');
  }
  set(s);
  return s;
}

/** Gera o código individual de acesso (aparece uma vez só). Quem usa cria a própria senha em "Primeiro acesso". */
export async function gerarCodigoAcesso(alvo: { usuario_equipe_id: string } | { associado_id: string }): Promise<string> {
  const { data, error } = await supabase!.functions.invoke('gerenciar-acesso', { body: { acao: 'gerar_codigo', ...alvo } });
  if (error || !data?.codigo) throw new Error(await erroFuncao(error, 'Não foi possível gerar o código.'));
  return data.codigo as string;
}

/** Mensagem devolvida por uma Edge Function (o supabase-js só entrega a resposta crua). */
export async function erroFuncao(error: unknown, padrao: string) {
  try {
    const j = await (error as { context?: Response }).context?.json();
    if (typeof j?.error === 'string') return j.error as string;
  } catch { /* resposta sem JSON */ }
  return padrao;
}

/** Depois de criar a senha pessoal, libera a entrada. */
export function senhaPessoalCriada() {
  if (atual) set({ ...atual, trocarSenha: false });
}

export async function sair() {
  if(SIMULACAO){window.location.assign(SIMULA_ASSOCIADO?'/#/':'/#/painel/usuarios');return;}
  if (!DEMO) await supabase!.auth.signOut();
  void (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.()?.catch(() => undefined);
  set(null);
}

export function useSessao() {
  const [s, setS] = useState<Sessao | null>(atual);
  const [pronto, setPronto] = useState(atual !== null);
  useEffect(() => {
    subs.add(setS);
    if (!pronto)
      carregarConta()
        .then((c) => {
          atual = c;
          setS(c);
        })
        .finally(() => setPronto(true));
    return () => {
      subs.delete(setS);
    };
  }, [pronto]);
  return { sessao: s, pronto };
}

// ---------- permissões por setor ----------
type Padrao = Partial<Record<ModuloId, Nivel>>;
const TUDO: Padrao = {
  painel: 'editar',
  associados: 'editar',
  importar: 'editar',
  filiacoes: 'editar',
  noticias: 'editar',
  agenda: 'editar',
  oficios: 'editar',
  parceiros: 'editar',
  mensagens: 'editar',
  contatos: 'editar',
  usuarios: 'ver',
};
export const PADRAO_SETOR: Record<SetorId, Padrao> = {
  presidencia: TUDO,
  vice: TUDO,
  secretaria: { ...TUDO, painel: 'ver', usuarios: 'nenhum' },
  financeiro: {
    painel: 'ver',
    associados: 'ver',
    importar: 'editar',
    filiacoes: 'ver',
    agenda: 'ver',
    oficios: 'ver',
    parceiros: 'ver',
    mensagens: 'editar',
  },
  administrativo: {
    painel: 'ver',
    associados: 'ver',
    agenda: 'editar',
    oficios: 'editar',
    parceiros: 'editar',
    contatos: 'editar',
    noticias: 'ver',
  },
  juridico: { painel: 'ver', associados: 'ver', agenda: 'editar', noticias: 'editar', oficios: 'ver' },
  eventos: { painel: 'ver', agenda: 'editar', noticias: 'editar', parceiros: 'ver', mensagens: 'editar' },
  mulheres: { painel: 'ver', agenda: 'editar', noticias: 'editar', mensagens: 'ver' },
  conselho_fiscal: { painel: 'ver', associados: 'ver', agenda: 'ver', oficios: 'ver', parceiros: 'ver' },
  comunicacao: { noticias: 'editar' },
  fass: {}, conselho_consultivo: {}, regionais: {}, conselho_recursos: {},
};

export function nivel(u: UsuarioEquipe, m: ModuloId): Nivel {
  if (u.admin) return 'editar';
  // aprova notícias pela Comunicação, mesmo quando é uma pasta adicional
  if (m === 'noticias' && u.setores_adicionais?.includes('comunicacao')) return 'editar';
  return u.permissoes?.[m] ?? PADRAO_SETOR[u.setor]?.[m] ?? 'nenhum';
}
export const podeVer = (u: UsuarioEquipe, m: ModuloId) => nivel(u, m) !== 'nenhum';
export const podeEditar = (u: UsuarioEquipe, m: ModuloId) => nivel(u, m) === 'editar';
/** O Financeiro corrige a ficha de quem já é sócio (o banco permite pelo módulo Importar). Incluir, desfiliar, reemitir QR Code e gerar
    código de acesso seguem com quem edita o módulo Associados. Uma exceção marcada em Usuários ("Só consulta") vale mais. */
export const editaFicha = (u: UsuarioEquipe) => podeEditar(u, 'associados')
  || (u.setor === 'financeiro' && !u.permissoes?.associados && podeEditar(u, 'importar'));
