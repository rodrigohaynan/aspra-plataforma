// Datas da Diretoria de Mulheres. Só entra data com fonte conferida (lei ou trabalho acadêmico); nunca completar de memória.

export type DataMulher = {
  id: string;
  nome: string;
  /** MM-DD de início. */
  ini: string;
  /** MM-DD de fim, quando é período. */
  fim?: string;
  /** Só o mês é conhecido: mostrar "julho", sem inventar o dia. */
  soMes?: boolean;
  militar?: boolean;
  sobre: string;
  fonte: string;
  url: string;
};

const UFMS = 'https://repositorio.ufms.br/server/api/core/bitstreams/a3edd81c-3da3-4a88-8558-420e9d894a07/content';
const BARROS = 'Marlise de Barros, UFMS, 2024';

export const DATAS_MULHERES: DataMulher[] = [
  { id: 'mulher', nome: 'Dia Internacional e Nacional da Mulher', ini: '03-08', sobre: 'Data nacional e internacional da mulher.', fonte: 'Lei 6.791/1980, alterada pela Lei 15.261/2025', url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15261.htm' },
  { id: 'feminicidio-ms', nome: 'Dia Estadual de Combate ao Feminicídio (MS)', ini: '06-01', sobre: 'Abre a Semana Estadual de Combate ao Feminicídio em Mato Grosso do Sul.', fonte: 'Lei Estadual 5.202/2018, conforme o Correio do Estado', url: 'https://correiodoestado.com.br/cidades/ms-chega-ao-dia-estadual-de-combate-ao-feminicidio-com-13-vitimas/467452/' },
  { id: 'militares', nome: 'Dia Nacional do Policial e do Bombeiro Militares', ini: '06-24', militar: true, sobre: 'Vale para homens e mulheres: boa data para homenagear as policiais e bombeiras militares.', fonte: 'Lei 13.449/2017', url: 'https://www12.senado.leg.br/noticias/materias/2017/06/19/dia-nacional-do-policial-e-do-bombeiro-militares-sera-em-24-de-junho' },
  { id: 'cbmms-1999', nome: 'Primeira turma com mulheres no CBMMS (1999)', ini: '07-01', fim: '07-31', soMes: true, militar: true, sobre: 'Marco histórico: a primeira turma aprovada em concurso com vagas para mulheres começou em julho de 1999. A fonte não informa o dia.', fonte: BARROS, url: UFMS },
  { id: 'benguela', nome: 'Dia Nacional de Tereza de Benguela e da Mulher Negra', ini: '07-25', sobre: 'Homenagem à líder quilombola e às mulheres negras.', fonte: 'Lei 12.987/2014', url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/L12987.htm' },
  { id: 'lilas', nome: 'Agosto Lilás', ini: '08-01', fim: '08-31', soMes: true, sobre: 'Mês de proteção à mulher. A Lei Maria da Penha foi sancionada em 7 de agosto de 2006.', fonte: 'Lei 14.448/2022 e Lei Estadual 4.969/2016', url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/Lei/L14448.htm' },
  { id: 'pmms-254', nome: 'Criação do Quadro de Oficiais da Polícia Feminina da PMMS (1981)', ini: '08-21', militar: true, sobre: 'Marco histórico: data da lei que abriu o oficialato às mulheres na PMMS.', fonte: 'Lei Estadual 254/1981, citada por ' + BARROS, url: UFMS },
  { id: 'pmms-turma', nome: 'Primeira turma de mulheres da PMMS (1982)', ini: '09-10', militar: true, sobre: 'Marco histórico: 32 mulheres soldados começaram o curso de formação no CFAP.', fonte: BARROS, url: UFMS },
  { id: 'pmms-270', nome: 'Criação do Quadro Especial de Policiamento Feminino da PMMS (1981)', ini: '09-30', militar: true, sobre: 'Marco histórico: data da lei que permitiu o ingresso das praças femininas.', fonte: 'Lei Estadual 270/1981, citada por ' + BARROS, url: UFMS },
  { id: 'rosa', nome: 'Outubro Rosa', ini: '10-01', fim: '10-31', soMes: true, sobre: 'Mês de conscientização sobre o câncer de mama.', fonte: 'Lei 13.733/2018', url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/L13733.htm' },
  { id: 'luto', nome: 'Dia Nacional de Luto e de Memória às Mulheres Vítimas de Feminicídio', ini: '10-17', sobre: 'Data nacional criada em 2026.', fonte: 'Lei 15.334/2026', url: 'https://planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15334.htm' },
  { id: '21dias', nome: '21 Dias de Ativismo pelo Fim da Violência e do Racismo contra as Mulheres', ini: '11-20', fim: '12-10', sobre: 'Mobilização nacional, de 20 de novembro a 10 de dezembro.', fonte: 'Lei 15.580/2026', url: 'https://www.planalto.gov.br/ccivil_03/_Ato2023-2026/2026/lei/l15580.htm' },
  { id: 'eliminacao', nome: 'Dia Internacional para a Eliminação da Violência contra as Mulheres', ini: '11-25', sobre: 'Incluído no calendário nacional em 2026.', fonte: 'Lei 15.580/2026, art. 9º', url: 'https://www.planalto.gov.br/ccivil_03/_Ato2023-2026/2026/lei/l15580.htm' },
  { id: 'homens', nome: 'Dia Nacional de Mobilização dos Homens pelo Fim da Violência contra as Mulheres', ini: '12-06', sobre: 'Data para envolver os homens da tropa na campanha.', fonte: 'Lei 11.489/2007', url: 'https://www2.camara.leg.br/legin/fed/lei/2007/lei-11489-20-junho-2007-555590-publicacaooriginal-74898-pl.html' },
];

export type Ocorrencia = DataMulher & { de: string; ate: string; emCurso: boolean; faltam: number };

/** Próxima vez de cada data a partir de `hoje` (AAAA-MM-DD), da mais perto para a mais longe. */
export function proximasDatas(hoje: string): Ocorrencia[] {
  const ano = Number(hoje.slice(0, 4));
  return DATAS_MULHERES.map((d) => {
    const a = `${ano}-${d.fim ?? d.ini}` < hoje ? ano + 1 : ano;
    const de = `${a}-${d.ini}`;
    const dias = Math.round((Date.parse(de) - Date.parse(hoje)) / 864e5);
    return { ...d, de, ate: `${a}-${d.fim ?? d.ini}`, emCurso: dias <= 0, faltam: Math.max(0, dias) };
  }).sort((a, b) => a.faltam - b.faltam || a.de.localeCompare(b.de));
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const diaMes = (md: string) => { const [m, d] = md.split('-').map(Number); return `${d === 1 ? '1º' : d} de ${MESES[m - 1]}`; };
export const quandoData = (d: DataMulher) => d.soMes ? 'Mês de ' + MESES[Number(d.ini.slice(0, 2)) - 1] : d.fim ? `${diaMes(d.ini)} a ${diaMes(d.fim)}` : diaMes(d.ini);
export const faltaTexto = (o: Ocorrencia) => o.emCurso ? (o.fim ? 'Acontecendo agora' : 'É hoje') : o.faltam === 1 ? 'Amanhã' : `Faltam ${o.faltam} dias`;
