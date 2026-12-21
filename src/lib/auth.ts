// Login único por CPF e senha. O sistema descobre sozinho se a pessoa é da equipe
// (e de qual setor) ou associado.
import { useEffect, useState } from 'react';
import { DEMO, list, supabase } from './store';
import { onlyDigits } from './format';
import { definirDono, guardarConta, lerConta, limparOffline, semRede } from './offline';
import { PERFIL_TESTE,SIMULACAO,SIMULA_ASSOCIADO } from './preview';
import type { Associado, ModuloId, Nivel, SetorId, UsuarioEquipe } from './types';

export type Sessao = (
  | { tipo: 'equipe'; usuario: UsuarioEquipe }
  | { tipo: 'associado'; associado: Associado }
) & { trocarSenha?: boolean };

/** Senha inicial dada pela administração. Quem entra com ela é obrigado a criar a própria senha. */
export const SENHA_INICIAL = 'aspra123';

/** Senha das contas de exemplo do modo demonstração. */
export const SENHA_DEMO = 'aspra2026';
const KEY = 'aspra-plataforma-sessao';

/** No Supabase, o CPF vira um e-mail técnico de login; o e-mail real fica no cadastro. */
export const emailDeLogin = (cpf: string) => `${onlyDigits(cpf)}@login.asprams.com.br`;

let atual: Sessao | null = null;
const subs = new Set<(s: Sessao | null) => void>();
const donoDe = (s: Sessao | null) => (s ? (s.tipo === 'equipe' ? s.usuario.id : s.associado.id) : null);
function set(s: Sessao | null) {
  atual = s;
  definirDono(donoDe(s));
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
  // Sem internet, abre com a última conta salva neste aparelho (só consulta).
  const salva = lerConta<Sessao>();
  const { data, error: erroSessao } = await supabase!.auth.getSession();
  if (!data.session) return erroSessao && semRede(erroSessao) ? salva : null;
  const { data: conta, error } = await supabase!.rpc('minha_conta');
  if (error && semRede(error)) return salva;
  if (error || !conta) return null;
  const s: Sessao = { ...(conta as Sessao), trocarSenha: data.session.user.user_metadata?.trocar_senha === true };
  if (!s.trocarSenha) guardarConta(conta);
  return s;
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
  const inicial = senha === SENHA_INICIAL;
  if (inicial) await supabase!.auth.updateUser({ data: { trocar_senha: true } });
  const c = await carregarConta();
  const s = c && inicial ? { ...c, trocarSenha: true } : c;
  if (!s) {
    await supabase!.auth.signOut();
    throw new Error('Seu acesso ainda não foi liberado. Fale com a secretaria.');
  }
  set(s);
  return s;
}

/** Depois de criar a senha pessoal, libera a entrada. */
export function senhaPessoalCriada() {
  if (atual) set({ ...atual, trocarSenha: false });
}

export async function sair() {
  if(SIMULACAO){window.location.assign(SIMULA_ASSOCIADO?'/#/':'/#/painel/usuarios');return;}
  if (!DEMO) {
    await limparOffline();
    await supabase!.auth.signOut(navigator.onLine ? undefined : { scope: 'local' }).catch(() => undefined);
  }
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
          definirDono(donoDe(c));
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
  comunicacao: {}, fass: {}, conselho_consultivo: {}, regionais: {}, conselho_recursos: {},
};

export function nivel(u: UsuarioEquipe, m: ModuloId): Nivel {
  if (u.admin) return 'editar';
  return u.permissoes?.[m] ?? PADRAO_SETOR[u.setor]?.[m] ?? 'nenhum';
}
export const podeVer = (u: UsuarioEquipe, m: ModuloId) => nivel(u, m) !== 'nenhum';
export const podeEditar = (u: UsuarioEquipe, m: ModuloId) => nivel(u, m) === 'editar';
