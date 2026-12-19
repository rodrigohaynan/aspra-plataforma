// Feriados de Campo Grande/MS: nacionais, estadual (MS) e municipais. Datas AAAA-MM-DD.

function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const mais = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

const cache = new Map<number, Map<string, string>>();
export function feriados(ano: number): Map<string, string> {
  const c = cache.get(ano);
  if (c) return c;
  const p = pascoa(ano);
  const lista: [string, string][] = [
    ['01-01', 'Confraternização Universal'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['06-13', 'Santo Antônio (Campo Grande)'],
    ['08-26', 'Aniversário de Campo Grande'], ['09-07', 'Independência'], ['10-11', 'Criação do Estado de MS'], ['10-12', 'Nossa Senhora Aparecida'],
    ['11-02', 'Finados'], ['11-15', 'Proclamação da República'], ['11-20', 'Consciência Negra'], ['12-25', 'Natal'],
  ];
  const m = new Map<string, string>(lista.map(([d, n]) => [`${ano}-${d}`, n]));
  m.set(iso(mais(p, -48)), 'Carnaval'); m.set(iso(mais(p, -47)), 'Carnaval');
  m.set(iso(mais(p, -2)), 'Sexta-feira Santa');
  m.set(iso(mais(p, 60)), 'Corpus Christi');
  cache.set(ano, m);
  return m;
}

/** Dia sem expediente: sábado, domingo ou feriado. */
export function semExpediente(dia: string): string | null {
  const d = new Date(dia + 'T12:00:00Z');
  const f = feriados(d.getUTCFullYear()).get(dia);
  if (f) return f;
  const w = d.getUTCDay();
  return w === 0 ? 'Domingo' : w === 6 ? 'Sábado' : null;
}

/** Dias seguidos sem expediente logo depois de `dia` (para antecipar os aniversários). */
export function proximosSemExpediente(dia: string): { dia: string; motivo: string }[] {
  const r: { dia: string; motivo: string }[] = [];
  let d = new Date(dia + 'T12:00:00Z');
  for (let i = 0; i < 6; i++) {
    d = mais(d, 1);
    const motivo = semExpediente(iso(d));
    if (!motivo) break;
    r.push({ dia: iso(d), motivo });
  }
  return r;
}

export const somarDias = (dia: string, n: number) => iso(mais(new Date(dia + 'T12:00:00Z'), n));
