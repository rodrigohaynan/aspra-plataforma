// Camada de dados única. Com VITE_SUPABASE_URL/ANON_KEY configurados, lê e grava
// no Supabase; sem eles, roda em MODO DEMONSTRAÇÃO, guardando tudo no navegador.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { seed } from './seed';
import { SIMULACAO,PERFIS_TESTE } from './preview';
import type { Dependente, UsuarioEquipe } from './types';
import { MSG_VER_COMO, verComoAtivo } from './verComo';
import { compressImage, nowIso, uid } from './format';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const configured = !SIMULACAO && Boolean(url && key && !url.includes('SEU-PROJETO'));
export const supabase: SupabaseClient | null = configured
  ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;
export const DEMO = !configured;

// Modo "Ver como" (admin vendo como outro usuário): toda escrita no banco, arquivos e funções é bloqueada.
if (supabase) {
  const LEITURA_RPC = new Set(['diretorio_agenda', 'minha_conta', 'validar_carteirinha', 'associados_contato', 'produtos_ja_lancados', 'fass_buscar_associado', 'rol_mulheres', 'rol_mulheres_contatos', 'rol_mulheres_triagem', 'associados_sem_genero']);
  const deFrom = supabase.from.bind(supabase);
  (supabase as unknown as { from: unknown }).from = (t: string) => {
    const q = deFrom(t) as unknown as Record<string, unknown>;
    if (!verComoAtivo()) return q;
    for (const m of ['insert', 'update', 'upsert', 'delete']) q[m] = () => { throw new Error(MSG_VER_COMO); };
    return q;
  };
  const deRpc = supabase.rpc.bind(supabase);
  (supabase as unknown as { rpc: unknown }).rpc = (fn: string, ...args: unknown[]) => {
    if (verComoAtivo() && !LEITURA_RPC.has(fn)) throw new Error(MSG_VER_COMO);
    return (deRpc as (...a: unknown[]) => unknown)(fn, ...args);
  };
  const deInvoke = supabase.functions.invoke.bind(supabase.functions);
  (supabase.functions as unknown as { invoke: unknown }).invoke = (...args: unknown[]) => {
    if (verComoAtivo()) return Promise.resolve({ data: null, error: new Error(MSG_VER_COMO) });
    return (deInvoke as (...a: unknown[]) => unknown)(...args);
  };
  const deStorage = supabase.storage.from.bind(supabase.storage);
  (supabase.storage as unknown as { from: unknown }).from = (b: string) => {
    const s = deStorage(b) as unknown as Record<string, unknown>;
    if (!verComoAtivo()) return s;
    for (const m of ['upload', 'update', 'remove', 'move', 'copy']) s[m] = () => Promise.resolve({ data: null, error: new Error(MSG_VER_COMO) });
    return s;
  };
}

export type Tabela =
  | 'associados'
  | 'filiacoes'
  | 'noticias'
  | 'eventos'
  | 'parceiros'
  | 'oficios'
  | 'avisos'
  | 'contatos_site'
  | 'modelos'
  | 'usuarios_equipe'
  | 'auditoria'
  | 'demandas_setoriais'
  | 'agenda_setorial'
  | 'financeiro_lancamentos'
  | 'financeiro_econsig'
  | 'colaboradoras'
  | 'crm_operacoes'
  | 'despesas'
  | 'fornecedores'
  | 'financeiro_relatorios'
  | 'mensagens_envios'
  | 'implantacao_itens'
  | 'aprovacoes_midia'
  | 'financeiro_config'
  | 'tramites'
  | 'mensalidades'
  | 'pagamento_config'
  | 'juridico_pedidos'
  | 'advogados'
  | 'sugestoes'
  | 'contatos_historico'
  | 'sugestoes_midia'
  | 'fass_materiais'
  | 'fass_cautelas'
  | 'despesas_mensais'
  | 'caixa_config';

type Row = { id: string } & Record<string, unknown>;

// ---------- modo demonstração ----------
const PREFIX = 'aspra-plataforma-demo-v1:';
const simDados = new Map<string,unknown[]>();
function demoRead<T>(t: Tabela): T[] {
  if(SIMULACAO){if(!simDados.has(t)){const base=t==='usuarios_equipe'?PERFIS_TESTE:(seed()[t]??[]);simDados.set(t,base.map(x=>({...x as Record<string,unknown>,...('telefone' in (x as Record<string,unknown>)?{telefone:''}:{}),...('email' in (x as Record<string,unknown>)?{email:'teste@example.invalid'}:{})})));}return structuredClone(simDados.get(t)??[]) as T[];}
  const raw = localStorage.getItem(PREFIX + t);
  if (raw) {
    try {
      return JSON.parse(raw) as T[];
    } catch {
      /* dados corrompidos: volta aos exemplos */
    }
  }
  const rows = (seed()[t] ?? []) as T[];
  localStorage.setItem(PREFIX + t, JSON.stringify(rows));
  return rows;
}
function demoWrite(t: Tabela, rows: unknown[]) {
  if(SIMULACAO){simDados.set(t,structuredClone(rows));return;}
  try {
    localStorage.setItem(PREFIX + t, JSON.stringify(rows));
  } catch {
    throw new Error('O armazenamento do navegador está cheio. Use imagens menores ou restaure os exemplos.');
  }
}
export function resetDemo() {
  if(SIMULACAO){simDados.clear();emit('*');return;}
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
  emit('*');
}

// ---------- assinaturas para atualizar as telas ----------
const listeners = new Set<(t: string) => void>();
// Cache curto das leituras: várias telas pedem a mesma tabela; assim o Supabase recebe uma consulta só.
const CACHE_MS = 2 * 60 * 1000;
const cache = new Map<string, { em: number; dados: Promise<unknown[]> }>();
// Leituras filtradas pedidas ao mesmo tempo (ex.: sininho e lista da mesma tela) viram uma consulta só.
const filtrados = new Map<string, { em: number; dados: Promise<unknown[]> }>();
export function emit(t: string) {
  if (t === '*') { cache.clear(); filtrados.clear(); }
  else { cache.delete(t); for (const k of filtrados.keys()) if (k.startsWith(t + '|')) filtrados.delete(k); }
  listeners.forEach((fn) => fn(t));
}

const ORDER: Partial<Record<Tabela, string>> = {
  noticias: 'publicada_em',
  eventos: 'inicio',
  associados: 'nome',
  parceiros: 'nome',
  oficios: 'numero',
  pagamento_config: 'id',
  caixa_config: 'id',
};

export async function list<T>(t: Tabela): Promise<T[]> {
  if (DEMO) return demoRead<T>(t);
  const c = cache.get(t);
  if (c && Date.now() - c.em < CACHE_MS) return structuredClone(await c.dados) as T[];
  const dados = listRemoto<T>(t);
  cache.set(t, { em: Date.now(), dados });
  dados.catch(() => cache.delete(t));
  return structuredClone(await dados) as T[];
}

let soContatos = false;
/** Perfis sem o módulo Associados recebem do servidor só nome, telefone e aniversário (associados_contato). */
export function usarContatos(v: boolean) {
  if (v !== soContatos) { soContatos = v; cache.delete('associados'); }
}

async function listRemoto<T>(t: Tabela): Promise<T[]> {
  const col = ORDER[t] ?? 'criado_em';
  const asc = t === 'associados' || t === 'parceiros' || t === 'eventos';
  const all: T[] = [];
  // busca em páginas de 1000 (limite padrão do PostgREST)
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!
      .from(t)
      .select('*')
      .order(col, { ascending: asc })
      .range(from, from + 999);
    if (error) throw error;
    all.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  if (t === 'associados' && soContatos) {
    // a consulta acima traz só o próprio cadastro da pessoa, que vale mais que a versão resumida
    const meus = new Set((all as Row[]).map((r) => r.id));
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase!.rpc('associados_contato').range(from, from + 999);
      if (error) throw error;
      const lote = (data ?? []) as Row[];
      all.push(...(lote.filter((r) => !meus.has(r.id)) as unknown as T[]));
      if (lote.length < 1000) break;
    }
  }
  return all;
}

export async function save<T extends Partial<Row>>(t: Tabela, row: T, quem?: string): Promise<T & Row> {
  const full = { ...row, id: row.id ?? uid() } as T & Row;
  if (!row.id && !('criado_em' in full)) (full as Row).criado_em = nowIso();
  if (DEMO) {
    const rows = demoRead<Row>(t);
    const i = rows.findIndex((r) => r.id === full.id);
    if (t === 'oficios' && i < 0 && !full.numero) {
      const ano = Number(full.ano) || new Date().getFullYear();
      const max = Math.max(148, ...rows.filter((r) => r.ano === ano).map((r) => Number(r.numero)));
      Object.assign(full, { numero: max + 1, ano });
    }
    if (i >= 0) rows[i] = { ...rows[i], ...full, atualizado_em: nowIso() };
    else rows.unshift(full);
    demoWrite(t, rows);
    if (quem && t !== 'auditoria') audit(quem, i >= 0 ? 'editou' : 'incluiu', t, full.id);
  } else {
    const { data, error } = await supabase!.from(t).upsert(full).select().single();
    if (error) throw error;
    Object.assign(full, data);
  }
  emit(t);
  return full;
}

/** Inserção pública (formulários do site): no Supabase usa insert sem leitura de volta. */
export async function insertPublic<T extends Partial<Row>>(t: 'filiacoes' | 'contatos_site', row: T) {
  const full = { ...row, id: uid(), criado_em: nowIso() };
  if (DEMO) {
    const rows = demoRead<Row>(t);
    rows.unshift(full as Row);
    demoWrite(t, rows);
  } else {
    const { error } = await supabase!.from(t).insert(full);
    if (error) throw error;
  }
  emit(t);
  return full.id;
}

/** Atualiza apenas a decisão da equipe, sem regravar os dados e evidências do pedido. */
export async function decidirFiliacao(id: string, status: 'aprovada' | 'recusada', quem: string, motivo?: string) {
  const dados = status === 'aprovada' ? { status, identidade_conferida: true } : { status, motivo };
  if (DEMO) {
    await save('filiacoes', { id, ...dados, ...(status === 'aprovada' ? { conferido_em: nowIso() } : {}) }, quem);
  } else {
    const { error } = await supabase!.from('filiacoes').update(dados).eq('id', id).eq('status', 'recebida').select('id').single();
    if (error) throw error;
    emit('filiacoes');
  }
}

export async function saveMany<T extends Partial<Row>>(t: Tabela, rows: T[], quem?: string) {
  const full = rows.map((r) => ({ ...r, id: r.id ?? uid(), criado_em: (r as Row).criado_em ?? nowIso() }));
  if (DEMO) {
    const current = demoRead<Row>(t);
    const byId = new Map(current.map((r) => [r.id, r]));
    full.forEach((r) => byId.set(r.id, { ...(byId.get(r.id) ?? {}), ...r } as Row));
    demoWrite(t, [...byId.values()]);
    if (quem) audit(quem, `importou ${rows.length} registros`, t);
  } else {
    for (let i = 0; i < full.length; i += 500) {
      const { error } = await supabase!.from(t).upsert(full.slice(i, i + 500));
      if (error) throw error;
    }
  }
  emit(t);
}

export async function remove(t: Tabela, id: string, quem?: string) {
  if (DEMO) {
    demoWrite(
      t,
      demoRead<Row>(t).filter((r) => r.id !== id),
    );
    if (quem) audit(quem, 'excluiu', t, id);
  } else {
    const { error } = await supabase!.from(t).delete().eq('id', id);
    if (error) throw error;
  }
  emit(t);
}

function audit(quem: string, acao: string, tabela: string, registro?: string) {
  const rows = demoRead<Row>('auditoria');
  rows.unshift({ id: uid(), quem, acao, tabela, registro, criado_em: nowIso() });
  demoWrite('auditoria', rows.slice(0, 500));
}

/**
 * Envia imagem ao Storage. "midia" é público (notícias, parceiros) e devolve a URL;
 * "documentos" é privado (identidade das filiações) e devolve só o caminho do arquivo.
 * No modo demonstração mantém o data URL.
 */
export async function uploadImagem(dataUrl: string, pasta: string, bucket: 'midia' | 'documentos' = 'midia'): Promise<string> {
  if (DEMO || !dataUrl.startsWith('data:')) return dataUrl;
  if (bucket === 'midia') {
    // imagem pública: versão leve (1280 px) + miniatura (480 px) para as listas, com cache de 1 ano no navegador
    const id = uid();
    const [grande, mini] = await Promise.all([reduzirImagem(dataUrl, 1280, 0.8), reduzirImagem(dataUrl, 480, 0.72)]);
    const path = `${pasta}/v2/${id}.jpg`;
    const opts = { contentType: 'image/jpeg', cacheControl: '31536000' };
    const r1 = await supabase!.storage.from(bucket).upload(path, grande, opts);
    if (r1.error) throw r1.error;
    await supabase!.storage.from(bucket).upload(`${pasta}/v2/${id}-p.jpg`, mini, opts);
    return supabase!.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${pasta}/${uid()}.jpg`;
  const { error } = await supabase!.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

/** Redimensiona uma imagem (data URL) e devolve um JPEG leve. */
function reduzirImagem(dataUrl: string, max: number, q: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Imagem inválida'));
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao converter imagem'))), 'image/jpeg', q);
    };
    img.src = dataUrl;
  });
}

/** Miniatura gerada no envio (só imagens enviadas a partir desta versão). */
export const miniatura = (src?: string) => (src && /\/v2\/[\w-]+\.jpg$/.test(src) ? src.replace(/\.jpg$/, '-p.jpg') : src);

/** PDF opcional da identidade funcional, no mesmo bucket privado das filiações. */
export async function uploadPdfFiliacao(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('O PDF deve ter até 5 MB.');
  if (await file.slice(0, 5).text() !== '%PDF-') throw new Error('Arquivo PDF inválido.');
  if (DEMO) return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Não foi possível ler o PDF.'));
    reader.readAsDataURL(new Blob([file], { type: 'application/pdf' }));
  });
  const path = `filiacoes/${uid()}.pdf`;
  const { error } = await supabase!.storage.from('documentos').upload(path, file, { contentType: 'application/pdf' });
  if (error) throw error;
  return path;
}

/** Relatório contábil (PDF, planilha ou imagem) no bucket privado "contabil". */
export async function uploadContabil(file: File): Promise<string> {
  if (file.size > 10 * 1024 * 1024) throw new Error('O arquivo deve ter até 10 MB.');
  const ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!['pdf', 'xlsx', 'xls', 'csv', 'jpg', 'jpeg', 'png'].includes(ext)) throw new Error('Envie PDF, Excel, CSV ou imagem.');
  if (DEMO) {
    if (file.size > 2 * 1024 * 1024) throw new Error('Na demonstração, use arquivos de até 2 MB.');
    return new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error('Não foi possível ler o arquivo.')); r.readAsDataURL(file); });
  }
  const path = `${new Date().getFullYear()}/${uid()}.${ext}`;
  const { error } = await supabase!.storage.from('contabil').upload(path, file, { contentType: file.type || undefined });
  if (error) throw error;
  return path;
}
/** Link temporário para abrir ou enviar um relatório contábil. */
export async function linkContabil(ref: string, segundos = 600): Promise<string> {
  if (DEMO || ref.startsWith('data:') || ref.startsWith('http')) return ref;
  const { data, error } = await supabase!.storage.from('contabil').createSignedUrl(ref, segundos);
  if (error) throw error;
  return data.signedUrl;
}

/** Boleto (PDF) no bucket privado "boletos", na pasta do associado. */
export async function uploadBoleto(file: File, associadoId: string): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('O PDF deve ter até 5 MB.');
  if (await file.slice(0, 5).text() !== '%PDF-') throw new Error('Envie o boleto em PDF.');
  if (DEMO) return new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error('Não foi possível ler o PDF.')); r.readAsDataURL(new Blob([file], { type: 'application/pdf' })); });
  const path = `${associadoId}/${uid()}.pdf`;
  const { error } = await supabase!.storage.from('boletos').upload(path, file, { contentType: 'application/pdf' });
  if (error) throw error;
  return path;
}
/** Nota, recibo ou orçamento do diretor (PDF ou foto) no bucket privado "comprovantes", na pasta dele. */
export async function uploadComprovante(file: File, equipeId: string): Promise<string> {
  const pdf = await file.slice(0, 5).text() === '%PDF-';
  if (!pdf && !file.type.startsWith('image/')) throw new Error('Envie um PDF ou uma foto.');
  const dados = pdf ? file : await (await fetch(await compressImage(file, 1600))).blob();
  if (dados.size > 5 * 1024 * 1024) throw new Error('O arquivo deve ter até 5 MB.');
  const tipo = pdf ? 'application/pdf' : 'image/jpeg';
  if (DEMO) return new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error('Não foi possível ler o arquivo.')); r.readAsDataURL(new Blob([dados], { type: tipo })); });
  const path = `${equipeId}/${uid()}.${pdf ? 'pdf' : 'jpg'}`;
  const { error } = await supabase!.storage.from('comprovantes').upload(path, dados, { contentType: tipo });
  if (error) throw error;
  return path;
}
export async function linkComprovante(ref: string): Promise<string> {
  if (DEMO || ref.startsWith('data:')) return ref;
  const { data, error } = await supabase!.storage.from('comprovantes').createSignedUrl(ref, 600);
  if (error) throw error;
  return data.signedUrl;
}
/** Link temporário do boleto (só o dono e o Financeiro conseguem gerar). */
export async function linkBoleto(ref: string): Promise<string> {
  if (DEMO || ref.startsWith('data:')) return ref;
  const { data, error } = await supabase!.storage.from('boletos').createSignedUrl(ref, 300, { download: 'boleto-aspra-ms.pdf' });
  if (error) throw error;
  return data.signedUrl;
}

/** Abre um arquivo do bucket privado por link temporário (10 min). */
export async function linkDocumento(ref: string): Promise<string> {
  if (DEMO || ref.startsWith('data:') || ref.startsWith('http')) return ref;
  const { data, error } = await supabase!.storage.from('documentos').createSignedUrl(ref, 600);
  if (error) throw error;
  return data.signedUrl;
}

function listaFiltrada<T>(t: Tabela, coluna: string, valor: string): Promise<T[]> {
  const k = `${t}|${coluna}|${valor}`;
  const c = filtrados.get(k);
  if (c && Date.now() - c.em < 10_000) return c.dados as Promise<T[]>;
  const dados = (async () => {
    if (DEMO) return demoRead<Row>(t).filter((x) => x[coluna] === valor) as unknown as T[];
    const r: T[] = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await supabase!.from(t).select('*').eq(coluna, valor).order('criado_em', { ascending: false }).order('id').range(de, de + 999);
      if (error) throw error;
      r.push(...((data ?? []) as T[]));
      if (!data || data.length < 1000) break;
    }
    return r;
  })();
  filtrados.set(k, { em: Date.now(), dados });
  dados.catch(() => filtrados.delete(k));
  return dados;
}

/** Só as linhas de uma coluna com certo valor (ex.: um mês, um associado), sem trazer a tabela inteira. */
export function useFiltrado<T>(t: Tabela, coluna: string, valor: string | undefined) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  useEffect(() => {
    let vivo = true;
    const ler = async () => {
      if (!valor) return;
      try {
        const r = await listaFiltrada<T>(t, coluna, valor);
        if (vivo) { setRows(structuredClone(r)); setError(undefined); }
      } catch (e) { if (vivo) setError(String((e as Error)?.message ?? e)); }
      finally { if (vivo) setLoading(false); }
    };
    setRows([]); setLoading(true);
    void ler();
    const fn = (mudou: string) => { if (mudou === t || mudou === '*') void ler(); };
    listeners.add(fn);
    return () => { vivo = false; listeners.delete(fn); };
  }, [t, coluna, valor]);
  return { rows, loading, error };
}

/** Lê uma tabela e acompanha alterações feitas em qualquer tela. */
export function useTable<T>(t: Tabela, ativo = true) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(ativo);
  const [error, setError] = useState<string>();
  const reload = useCallback(() => {
    if (!ativo) return;
    list<T>(t)
      .then((r) => {
        setRows(r);
        setError(undefined);
      })
      .catch((e) => setError(String(e?.message ?? e)))
      .finally(() => setLoading(false));
  }, [t, ativo]);
  useEffect(() => {
    reload();
    const fn = (changed: string) => (changed === t || changed === '*') && reload();
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, [t, reload]);
  return { rows, loading, error, reload };
}

/** Altera somente os dependentes do próprio associado; autorização e concorrência verificadas no servidor. */
export async function gerenciarMeusDependentes(id: string, anteriores: Dependente[], operacao: 'inserir'|'editar'|'excluir', indice: number | null, dados: Dependente | null): Promise<Dependente[]> {
  if (DEMO) {
    const proximo = [...anteriores];
    if (operacao === 'inserir' && dados) proximo.push(dados);
    else if (operacao === 'editar' && indice !== null && dados) {
      proximo[indice] = { ...proximo[indice], ...dados, nascimento: dados.nascimento || undefined };
    } else if (operacao === 'excluir' && indice !== null) proximo.splice(indice, 1);
    await save('associados', { id, dependentes: proximo }, 'Associado');
    return proximo;
  }
  const { data, error } = await supabase!.rpc('gerenciar_meus_dependentes', { p_associado: id, p_esperados: anteriores, p_operacao: operacao, p_indice: indice, p_dependente: dados });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Não foi possível confirmar a alteração.');
  emit('associados');
  return data as Dependente[];
}

export const CAMPOS_MEUS_DADOS=['nome_guerra','nascimento','telefone','email','cidade','endereco'] as const;
export type CampoMeuDado=typeof CAMPOS_MEUS_DADOS[number];
export type MeusDadosPessoais=Record<CampoMeuDado,string|null>;
export async function atualizarMeusDados(id:string,dados:Partial<MeusDadosPessoais>,anteriores:MeusDadosPessoais):Promise<MeusDadosPessoais>{
 if(DEMO){
  const patch=Object.fromEntries(CAMPOS_MEUS_DADOS.filter(k=>Object.prototype.hasOwnProperty.call(dados,k)).map(k=>[k,dados[k]??null]));
  await save('associados',{id,...patch},'Associado');
  return {...anteriores,...patch};
 }
 const {data,error}=await supabase!.rpc('atualizar_meus_dados',{p_associado:id,p_dados:dados,p_anteriores:anteriores});
 if(error)throw error;
 if(!data||typeof data!=='object')throw new Error('Não foi possível confirmar a atualização.');
 emit('associados');
 return data as MeusDadosPessoais;
}

/* ---------- conteúdo público real também no modo demonstração ----------
   Na simulação (?simular=...) o painel usa dados fictícios, mas o site público
   (notícias, parceiros, agenda) continua mostrando o conteúdo real, só leitura. */
const publicoReal = SIMULACAO && Boolean(url && key && !url.includes('SEU-PROJETO'));
const supabasePublico: SupabaseClient | null = publicoReal
  ? createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'sb-aspra-publico' } })
  : null;
const cachePublico = new Map<string, Promise<unknown[]>>();
export function usePublico<T>(t: 'noticias' | 'parceiros' | 'eventos') {
  if (!publicoReal) return useTable<T>(t); // eslint-disable-line react-hooks/rules-of-hooks
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const [estado, setEstado] = useState<{ rows: T[]; loading: boolean; error?: string }>({ rows: [], loading: true });
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => {
    let vivo = true;
    let p = cachePublico.get(t);
    if (!p) {
      p = Promise.resolve(supabasePublico!.from(t).select('*')).then(({ data, error }) => { if (error) throw error; return data ?? []; });
      cachePublico.set(t, p);
      p.catch(() => cachePublico.delete(t));
    }
    p.then((rows) => vivo && setEstado({ rows: rows as T[], loading: false }))
      .catch((e) => vivo && setEstado({ rows: [], loading: false, error: String(e?.message ?? e) }));
    return () => { vivo = false; };
  }, [t]);
  return { ...estado, reload: () => undefined };
}

/** Ficha em PDF (filiação em papel ou desfiliação) no bucket privado "documentos", pasta "fichas". */
export async function uploadFicha(file: File): Promise<string> {
  const jpg = file.type === 'image/jpeg';
  if (file.size > 5 * 1024 * 1024) throw new Error('O arquivo deve ter até 5 MB.');
  if (!jpg && await file.slice(0, 5).text() !== '%PDF-') throw new Error('Envie a ficha em PDF ou foto.');
  if (DEMO) return new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error('Não foi possível ler o arquivo.')); r.readAsDataURL(file); });
  const path = `fichas/${uid()}.${jpg ? 'jpg' : 'pdf'}`;
  const { error } = await supabase!.storage.from('documentos').upload(path, file, { contentType: jpg ? 'image/jpeg' : 'application/pdf' });
  if (error) throw error;
  return path;
}

/** Diretores e equipe (nome e setor) para indicar quem trouxe o associado. */
let cacheDiretores: Promise<{ id: string; nome: string; setor: string; cargo?: string }[]> | null = null;
export function useDiretores() {
  const [lista, setLista] = useState<{ id: string; nome: string; setor: string; cargo?: string }[]>([]);
  useEffect(() => {
    let ativo = true;
    cacheDiretores ??= DEMO ? list<UsuarioEquipe>('usuarios_equipe').then((r) => r.map((x) => ({ id: x.id, nome: x.nome, setor: x.setor, cargo: x.cargo }))) : Promise.resolve(supabase!.rpc('diretorio_agenda')).then(({ data }) => (data as { id: string; nome: string; setor: string; cargo?: string }[]) ?? []);
    cacheDiretores.then((r) => { if (ativo) setLista([...r].sort((a, b) => a.nome.localeCompare(b.nome))); }).catch(() => { cacheDiretores = null; });
    return () => { ativo = false; };
  }, []);
  return lista;
}

/** Atualiza uma linha existente (sem upsert): usado em tabelas sem permissão de inserir, como financeiro_config. */
export async function atualizar(t: Tabela, id: string | number, campos: Record<string, unknown>) {
  if (DEMO) {
    const rows = demoRead<Row>(t);
    const i = rows.findIndex((r) => String(r.id) === String(id));
    if (i >= 0) rows[i] = { ...rows[i], ...campos, atualizado_em: nowIso() };
    else rows.unshift({ id: id as string, criado_em: nowIso(), ...campos } as Row);
    demoWrite(t, rows);
  } else {
    const { error } = await supabase!.from(t).update(campos).eq('id', id);
    if (error) throw error;
  }
  emit(t);
}

/** Inclui muitas linhas de uma vez (lotes de 200). */
export async function inserirVarios<T extends Partial<Row>>(t: Tabela, linhas: T[], quem?: string, progresso?: (feitos: number) => void) {
  const full = linhas.map((r) => ({ ...r, id: r.id ?? uid(), criado_em: (r as Row).criado_em ?? nowIso() }));
  if (DEMO) {
    for (const [i, r] of full.entries()) { await save(t, r, quem); progresso?.(i + 1); }
    return full.length;
  }
  for (let i = 0; i < full.length; i += 200) {
    const { error } = await supabase!.from(t).insert(full.slice(i, i + 200));
    if (error) throw error;
    progresso?.(Math.min(full.length, i + 200));
  }
  emit(t);
  return full.length;
}
