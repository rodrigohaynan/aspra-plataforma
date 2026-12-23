export const onlyDigits = (v: string | undefined | null) => (v ?? '').replace(/\D/g, '');

export function maskCpf(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export function validCpf(v: string) {
  const d = onlyDigits(v);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len: number) => {
    let s = 0;
    for (let i = 0; i < len; i++) s += Number(d[i]) * (len + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

/** Celulares de associados: DDD 67 quando ausente e nono dígito quando necessário. */
export function normalizarCelularAssociado(v: string | null | undefined): string {
  const original = v ?? '';
  let d = onlyDigits(original);
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length === 8) return '679' + d;
  if (d.length === 9 && d.startsWith('9')) return '67' + d;
  if (d.length === 10 && !d.startsWith('0')) return d.slice(0,2) + '9' + d.slice(2);
  if (d.length === 11) return d;
  return original;
}
export function maskPhone(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
}

const TZ = 'America/Campo_Grande';
export const fmtDate = (iso?: string) =>
  iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR', { timeZone: TZ }) : '—';
export const fmtDateLong = (iso?: string) =>
  iso
    ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR', {
        timeZone: TZ,
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';
export const fmtTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : '';
export const fmtMoney = (n?: number) =>
  (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function slugify(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

export const uid = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  Math.random().toString(36).slice(2) + Date.now().toString(36);

export const nowIso = () => new Date().toISOString();
export const todayIso = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ });

export function waLink(phone: string | undefined, text: string) {
  let d = onlyDigits(phone);
  if (d && d.length <= 11) d = '55' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

export function firstName(nome: string) {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

/** Normaliza nomes para comparar planilhas (sem acentos, caixa e espaços extras). */
export const normName = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();

export function errMsg(e: unknown) {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'Algo deu errado. Tente novamente.';
}

/** Reduz uma imagem enviada para no máximo `max` px e devolve um data URL JPEG. */
export function compressImage(file: File, max = 1400, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem inválida'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function idade(nasc?: string) {
  if (!nasc) return undefined;
  const n = new Date(nasc + 'T12:00:00');
  const h = new Date();
  let a = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--;
  return a;
}

export function isBirthdayToday(nasc?: string) {
  if (!nasc) return false;
  return nasc.slice(5, 10) === todayIso().slice(5, 10);
}

/** Dia (AAAA-MM-DD) de uma data-hora no fuso de Campo Grande. */
export const diaLocal = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: TZ });

/** Enquadramento não destrutivo da imagem do parceiro, compartilhado pela prévia e pelo card. */
export function enquadramentoParceiro(p: { logo_zoom?: number; logo_x?: number; logo_y?: number }) {
  const limitar = (valor: number | undefined, padrao: number, min: number, max: number) => {
    const n = Number(valor ?? padrao);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
  };
  const zoom = limitar(p.logo_zoom, 1, 0.5, 3);
  const x = limitar(p.logo_x, 0, -50, 50);
  const y = limitar(p.logo_y, 0, -50, 50);
  return { transform: `translate(${x}%, ${y}%) scale(${zoom})`, transformOrigin: 'center' };
}

/* ---------- horário de Mato Grosso do Sul (UTC-4, sem horário de verão) ----------
   Todas as telas mostram e gravam horários no fuso de Campo Grande, não no fuso do aparelho. */
const OFFSET_MS = '-04:00';
/** ISO salvo -> valor do campo datetime-local ("AAAA-MM-DDTHH:MM") no horário de MS. */
export function isoParaCampo(iso?: string | null): string {
  if (!iso) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
/** Valor do campo datetime-local (horário de MS) -> ISO para salvar. */
export function campoParaIso(v?: string | null): string | null {
  if (!v) return null;
  const d = new Date(v.slice(0, 16) + ':00' + OFFSET_MS);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}
/** Dia (AAAA-MM-DD) e hora no horário de MS -> ISO. */
export const isoMS = (dia: string, h = 9, m = 0) => new Date(`${dia}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${OFFSET_MS}`).toISOString();

/** Regra mínima da senha pessoal (a mesma do servidor): 8 ou mais caracteres, com letras e números. */
export const senhaBoa = (s: string) => s.length >= 8 && /[a-z]/i.test(s) && /\d/.test(s) && !/^aspra(ms)?\d*$/i.test(s);
