// Avisos no celular (Web Push): entrega a chave pública e envia o aviso de uma parceria ou evento.
// O texto sai do cadastro, nunca do navegador. Envia em lotes: quem chama repete com "depois" até acabar.
// Publique com: supabase functions deploy avisar-celular
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Cache-Control': 'no-store',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const LOTE = 100;
const SITE = 'https://aspra-plataforma.netlify.app';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const comoUsuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

    const { data: conta } = await comoUsuario.rpc('minha_conta');
    if (!conta) return json({ error: 'Entre na sua conta.' }, 403);

    let { data: chaves, error: e1 } = await admin.rpc('push_chaves');
    if (e1) throw e1;
    if (!chaves) {
      const novas = webpush.generateVAPIDKeys();
      ({ data: chaves, error: e1 } = await admin.rpc('push_chaves', { p_publica: novas.publicKey, p_privada: novas.privateKey }));
      if (e1) throw e1;
    }
    const { acao, tipo, id, depois } = await req.json();
    if (acao === 'chave') return json({ chave: chaves.publica });
    if (acao !== 'enviar' || !['parceiro', 'evento'].includes(tipo) || typeof id !== 'string') return json({ error: 'Pedido inválido.' }, 400);

    const { data: nivel } = await comoUsuario.rpc('nivel_modulo', { modulo: tipo === 'parceiro' ? 'parceiros' : 'agenda' });
    if (conta.tipo !== 'equipe' || nivel !== 'editar') return json({ error: 'Sem permissão para avisar.' }, 403);

    const { data: r } = await admin.from(tipo === 'parceiro' ? 'parceiros' : 'eventos').select('*').eq('id', id).maybeSingle();
    if (!r || (tipo === 'parceiro' ? !r.ativo : !r.publico)) return json({ error: 'Este item não está visível para os associados.' }, 400);
    const quando = tipo === 'evento' ? new Date(r.inicio).toLocaleString('pt-BR', { timeZone: 'America/Campo_Grande', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    const aviso = tipo === 'parceiro'
      ? { titulo: 'Parceria: ' + r.nome, texto: r.desconto, link: '/#/parceiros' }
      : { titulo: 'Evento: ' + r.titulo, texto: [quando, r.local].filter(Boolean).join(' · '), link: '/#/agenda' };

    if (!depois) {
      const { data: novo, error } = await admin.rpc('push_registrar', { p_tipo: tipo, p_registro: id, p_titulo: aviso.titulo, p_quem: conta.usuario.nome });
      if (error) throw error;
      if (!novo) return json({ error: 'Este aviso já foi enviado hoje.' }, 409);
    }
    const { data: lote, error: e2 } = await admin.rpc('push_lote', { p_depois: depois ?? null, p_limite: LOTE });
    if (e2) throw e2;
    const sumiram: string[] = [];
    const envios = await Promise.allSettled((lote ?? []).map((i: { id: string; endpoint: string; p256dh: string; auth: string }) =>
      webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, JSON.stringify(aviso), {
        TTL: 86400, timeout: 10000, vapidDetails: { subject: SITE, publicKey: chaves.publica, privateKey: chaves.privada },
      }).catch((e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) sumiram.push(i.id); throw e; })));
    if (sumiram.length) await admin.rpc('push_remover', { p_ids: sumiram });
    return json({ enviados: envios.filter((x) => x.status === 'fulfilled').length, depois: lote?.length === LOTE ? lote[LOTE - 1].id : null });
  } catch (e) {
    console.error(e);
    return json({ error: 'Não foi possível enviar os avisos.' }, 500);
  }
});
