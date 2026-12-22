// Avisos no celular (Web Push). Cada pessoa liga no próprio aparelho.
import { erroFuncao } from './auth';
import { DEMO, supabase } from './store';

export type EstadoAvisos = 'sem_suporte' | 'instalar' | 'bloqueado' | 'desligado' | 'ligado';
const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = () => window.matchMedia('(display-mode: standalone)').matches;
const suporta = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function estadoAvisos(): Promise<EstadoAvisos> {
  if (ehIphone() && !instalado()) return 'instalar';
  if (!suporta()) return 'sem_suporte';
  if (Notification.permission === 'denied') return 'bloqueado';
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ? 'ligado' : 'desligado';
}
const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

export async function ligarAvisos() {
  if (DEMO) throw new Error('Na simulação os avisos não são ligados.');
  // a permissão vem primeiro: o iPhone só aceita o pedido logo depois do toque
  if (await Notification.requestPermission() !== 'granted') throw new Error('Os avisos não foram permitidos neste aparelho.');
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) throw new Error('Feche e abra o aplicativo e tente de novo.');
  const { data, error } = await supabase!.functions.invoke('avisar-celular', { body: { acao: 'chave' } });
  if (error || !data?.chave) throw new Error(await erroFuncao(error, 'Não foi possível ligar os avisos agora.'));
  const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(data.chave) });
  const k = s.toJSON().keys ?? {};
  const r = await supabase!.rpc('push_inscrever', { p_endpoint: s.endpoint, p_p256dh: k.p256dh, p_auth: k.auth });
  if (r.error) { await s.unsubscribe(); throw r.error; }
}
export async function desligarAvisos() {
  const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!s) return;
  const { error } = await supabase!.rpc('push_sair', { p_endpoint: s.endpoint });
  if (error) throw error;
  await s.unsubscribe();
}

/** Avisa quem ligou os avisos. O texto é montado no servidor, a partir do cadastro. */
export async function avisarCelulares(tipo: 'parceiro' | 'evento', id: string): Promise<number> {
  if (DEMO) throw new Error('Na simulação nenhum aviso é enviado.');
  let total = 0;
  let depois: string | null = null;
  do {
    const { data, error }: { data: { enviados: number; depois: string | null } | null; error: unknown } = await supabase!.functions.invoke('avisar-celular', { body: { acao: 'enviar', tipo, id, depois } });
    if (error || !data) throw new Error(await erroFuncao(error, 'Não foi possível enviar os avisos.'));
    total += data.enviados;
    depois = data.depois;
  } while (depois);
  return total;
}
