// Leitura dos campos da "Ficha de inclusão no quadro de sócios" a partir do texto (PDF ou OCR).
import type { Associado, Dependente } from './types';

const onlyDigits = (v: string) => v.replace(/\D/g, '');

const ROTULOS = ['Nome de Guerra', 'Nome', 'Estado Civil', 'RG', 'CPF', 'Data Nasc', 'Escolaridade', 'Área de formação', 'Matrícula \\(nova\\)', 'Matrícula', 'Graduação', 'Lotação', 'Banco', 'Ag', 'C/C', 'Endereço', 'N°', 'Nº', 'Bairro', 'Cidade', 'CEP', 'Telefone', 'Celular', 'E-mail', 'Dependentes'];

function limpar(v?: string) {
  return (v ?? '').replace(/[_|]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.:–-]+|[\s.:–-]+$/g, '').trim();
}

function graduacao(v: string) {
  const g = v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  if (!g) return undefined;
  const n = g.match(/^([123])/)?.[1];
  if (/^(st|subten|subtenente)/.test(g)) return 'ST';
  if (/sgt|sargento/.test(g)) return n ? `${n}º Sgt` : 'Sgt';
  if (/^(cb|cabo)/.test(g)) return 'Cb';
  if (/^(sd|soldado)/.test(g)) return /temp/.test(g) ? 'Sd Temp' : 'Sd';
  if (/ten(ente)?cel|tc/.test(g)) return 'Ten Cel';
  if (/ten/.test(g)) return n === '1' ? '1º Ten' : '2º Ten';
  if (/^cap/.test(g)) return 'Cap';
  if (/^maj/.test(g)) return 'Maj';
  if (/^cel|coronel/.test(g)) return 'Cel';
  return undefined;
}

export function lerCampos(texto: string): { campos: Partial<Associado>; extras: string[] } {
  const ini = texto.search(/coletivo\.?/i);
  const t = (ini >= 0 ? texto.slice(ini + 9) : texto).replace(/\r/g, '');
  const fim = t.search(/Campo Grande\s*[–-]\s*MS\s*,/i);
  const corpo = fim > 0 ? t.slice(0, fim) : t;
  const re = new RegExp(`(${ROTULOS.join('|')})\\s*\\.?\\s*:?`, 'gi');
  const marcas = [...corpo.matchAll(re)].map((m) => ({ rot: m[1].toLowerCase().replace(/\\/g, ''), ini: m.index!, fim: m.index! + m[0].length }));
  const v: Record<string, string> = {};
  marcas.forEach((m, i) => {
    const prox = marcas[i + 1]?.ini ?? corpo.length;
    const chave = m.rot.startsWith('matrícula') ? 'matricula' : m.rot === 'nº' ? 'n°' : m.rot;
    if (!v[chave]) v[chave] = corpo.slice(m.fim, prox);
  });
  const nasc = (v['data nasc'] ?? '').match(/(\d{1,2})\D{1,3}(\d{1,2})\D{1,3}(\d{2,4})/);
  const ano = nasc ? (nasc[3].length === 2 ? (Number(nasc[3]) > 30 ? '19' : '20') + nasc[3] : nasc[3]) : '';
  const cpfBruto = onlyDigits(v['cpf'] ?? '').slice(0, 11) || (corpo.match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/)?.[0] ?? '');
  const cpf = onlyDigits(cpfBruto);
  const deps: Dependente[] = [];
  const depTxt = v['dependentes'] ?? '';
  for (const m of depTxt.matchAll(/(?:^|\n|\s)[1-3]\s*[–\-.)]\s*([^\n]+)/g)) {
    const nome = limpar(m[1]);
    if (nome.length > 3) deps.push({ nome, parentesco: 'Outro' });
  }
  const endereco = [limpar(v['endereço']), limpar(v['n°']) && 'nº ' + limpar(v['n°']), limpar(v['bairro']), limpar(v['cep']) && 'CEP ' + limpar(v['cep'])].filter(Boolean).join(', ');
  const campos: Partial<Associado> = {
    nome: limpar(v['nome']).toUpperCase() || undefined,
    cpf: cpf || undefined,
    nascimento: nasc ? `${ano}-${nasc[2].padStart(2, '0')}-${nasc[1].padStart(2, '0')}` : undefined,
    matricula: onlyDigits(limpar(v['matricula'])) || limpar(v['matricula']) || undefined,
    graduacao: graduacao(limpar(v['graduação'])),
    nome_guerra: limpar(v['nome de guerra']).toUpperCase() || undefined,
    unidade: limpar(v['lotação']) || undefined,
    endereco: endereco || undefined,
    cidade: limpar(v['cidade']) || undefined,
    telefone: onlyDigits(limpar(v['celular']) || limpar(v['telefone'])) || undefined,
    email: (() => { const e = limpar(v['e-mail']).replace(/\s/g, '').toLowerCase(); return (e.includes('@') ? e : e.replace(/&|\(a\)/, '@')) || undefined; })(),
    dependentes: deps.length ? deps : undefined,
  };
  const extras = [['Estado civil', v['estado civil']], ['RG', v['rg']], ['Escolaridade', v['escolaridade']], ['Área de formação', v['área de formação']], ['Banco', v['banco']], ['Agência', v['ag']], ['Conta', v['c/c']]]
    .map(([k, x]) => [k, limpar(x)]).filter(([, x]) => x).map(([k, x]) => `${k}: ${x}`);
  return { campos, extras };
}

