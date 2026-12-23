// Dados de EXEMPLO do modo demonstração. Nomes de associados, CPFs e números são fictícios.
import type {
  Associado,
  Evento,
  Filiacao,
  Modelo,
  Noticia,
  Oficio,
  Parceiro,
  UsuarioEquipe,
  Aviso,
  ContatoSite,
} from './types';
import { isoMS, slugify, todayIso } from './format';

/** Gera um CPF válido e fictício a partir de um número-base. */
export function cpfFicticio(n: number) {
  const base = String(100000000 + n * 7919).slice(0, 9).split('').map(Number);
  const dv = (arr: number[]) => {
    const s = arr.reduce((acc, d, i) => acc + d * (arr.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  const d2 = dv([...base, d1]);
  return [...base, d1, d2].join('');
}

const hoje = new Date();
// datas de exemplo sempre no horário de Campo Grande (UTC-4), qualquer que seja o fuso do aparelho
const diaMS = (n: number) => { const [a, b, c] = todayIso().split('-').map(Number); return new Date(Date.UTC(a, b - 1, c + n, 12)).toISOString().slice(0, 10); };
const diasAtras = (n: number, h = 10) => isoMS(diaMS(-n), h);
const diasFrente = (n: number, h = 9, m = 0) => isoMS(diaMS(n), h, m);
const dataFrente = (n: number) => diaMS(n);
const nascHoje = (anos: number) => {
  const d = new Date(hoje);
  d.setFullYear(d.getFullYear() - anos);
  return d.toISOString().slice(0, 10);
};

const NOMES = [
  ['Carlos Henrique Souza', 'Souza', '3º Sgt', 'PMMS', '1º BPM'],
  ['Juliana Pereira Lima', 'Lima', 'Cb', 'PMMS', '10º BPM'],
  ['Marcos Antônio Rocha', 'Rocha', 'Sd', 'PMMS', 'BPChoque'],
  ['Rafael Duarte Nunes', 'Nunes', 'Cb', 'CBMMS', '1º GBM'],
  ['Aline Teixeira Campos', 'Teixeira', 'Sd', 'CBMMS', '2º GBM'],
  ['Bruno Cardoso Melo', 'Cardoso', 'Sd', 'PMMS', '9º BPM'],
  ['Fernanda Alves Ribeiro', 'Fernanda', '2º Sgt', 'PMMS', 'BPTran'],
  ['Diego Martins Costa', 'Martins', 'Cb', 'PMMS', '5º BPM'],
  ['Patrícia Gomes Silva', 'Patrícia', '1º Sgt', 'CBMMS', '3º GBM'],
  ['Anderson Luiz Barbosa', 'Barbosa', 'ST', 'PMMS', '1º BPM'],
  ['Thiago Ramos Freitas', 'Ramos', 'Sd', 'PMMS', 'BPMA'],
  ['Camila Moreira Dias', 'Moreira', 'Cb', 'PMMS', '6º BPM'],
  ['Leandro Batista Pires', 'Batista', '3º Sgt', 'CBMMS', '1º GBM'],
  ['Vanessa Cristina Rocha', 'Vanessa', 'Sd', 'PMMS', 'BPChoque'],
  ['Rodrigo Fernandes Lopes', 'Fernandes', '2º Sgt', 'PMMS', '2º BPM'],
  ['Eduardo Santos Araújo', 'Araújo', 'Cb', 'CBMMS', '4º GBM'],
  ['Gabriela Nascimento', 'Gabriela', 'Sd', 'PMMS', '3º BPM'],
  ['Paulo Roberto Vieira', 'Vieira', 'ST', 'PMMS', 'BPRv'],
  ['Luciana Farias Mendes', 'Farias', '1º Sgt', 'PMMS', '1º BPM'],
  ['Marcelo Tavares Cunha', 'Tavares', 'Cb', 'PMMS', '7º BPM'],
  ['Simone Andrade Prado', 'Simone', 'Sd', 'CBMMS', '2º GBM'],
  ['José Carlos Monteiro', 'Monteiro', '3º Sgt', 'PMMS', '4º BPM'],
] as const;

function associados(): Associado[] {
  return NOMES.map(([nome, guerra, grad, corp, unid], i) => {
    const situacao: Associado['situacao'] = i === 5 || i === 13 ? 'inadimplente' : i === 17 ? 'licenciado' : 'ativo';
    const nasc = i === 1 ? nascHoje(34) : i === 9 ? nascHoje(48) : `19${80 + (i % 18)}-0${(i % 9) + 1}-${10 + (i % 18)}`;
    return {
      id: `a${i + 1}`,
      nome,
      nome_guerra: guerra,
      cpf: cpfFicticio(i + 11),
      matricula: String(100200 + i * 37),
      graduacao: grad,
      corporacao: corp,
      unidade: unid,
      situacao_funcional: i === 17 ? 'reserva' : 'ativa',
      nascimento: nasc,
      telefone: `679${String(91000000 + i * 12345).slice(0, 8)}`,
      email: `${slugify(nome).split('-')[0]}${i}@exemplo.com`,
      cidade: i % 4 === 0 ? 'Dourados' : i % 5 === 0 ? 'Três Lagoas' : 'Campo Grande',
      forma_pagamento: i % 9 === 0 ? 'pix' : 'econsig',
      mensalidade: 89.18,
      situacao,
      filiado_em: `20${15 + (i % 11)}-0${(i % 8) + 1}-15`,
      numero_carteirinha: String(2026000 + i + 1),
      token_carteirinha: `demo-${(i + 1) * 7919}-${cpfFicticio(i + 11).slice(-4)}`,
      dependentes:
        i % 3 === 0
          ? [
              { nome: `Ana ${nome.split(' ').pop()}`, parentesco: 'Cônjuge' },
              { nome: `Pedro ${nome.split(' ').pop()}`, parentesco: 'Filho(a)', nascimento: '2015-03-10' },
            ]
          : [],
      criado_em: diasAtras(300 - i * 10),
    };
  });
}

function filiacoes(): Filiacao[] {
  return [
    {
      id: 'f1',
      nome: 'Lucas Martins Oliveira',
      cpf: cpfFicticio(91),
      matricula: '108771',
      graduacao: 'Sd',
      corporacao: 'PMMS',
      unidade: '5º BPM',
      situacao_funcional: 'ativa',
      nascimento: '1998-04-22',
      telefone: '67991230011',
      email: 'lucas@exemplo.com',
      cidade: 'Campo Grande',
      forma_pagamento: 'econsig',
      documento_foto: undefined,
      aceite_estatuto: true,
      status: 'recebida',
      criado_em: diasAtras(0, 9),
    },
    {
      id: 'f2',
      nome: 'Aline Souza Teixeira',
      cpf: cpfFicticio(92),
      matricula: '108802',
      graduacao: 'Cb',
      corporacao: 'CBMMS',
      unidade: '2º GBM',
      situacao_funcional: 'ativa',
      nascimento: '1993-11-02',
      telefone: '67991230022',
      cidade: 'Campo Grande',
      forma_pagamento: 'pix',
      aceite_estatuto: true,
      status: 'recebida',
      criado_em: diasAtras(1, 15),
    },
    {
      id: 'f3',
      nome: 'Bruno Henrique Cardoso',
      cpf: cpfFicticio(93),
      graduacao: 'Sd',
      corporacao: 'PMMS',
      unidade: 'BPChoque',
      situacao_funcional: 'ativa',
      telefone: '67991230033',
      cidade: 'Corumbá',
      forma_pagamento: 'econsig',
      aceite_estatuto: true,
      status: 'recebida',
      criado_em: diasAtras(1, 18),
    },
  ];
}

const N = (
  titulo: string,
  categoria: Noticia['categoria'],
  dias: number,
  resumo: string,
  corpo: string,
  destaque = false,
): Noticia => ({
  id: slugify(titulo).slice(0, 24) + dias,
  titulo,
  slug: slugify(titulo),
  categoria,
  resumo,
  corpo,
  destaque,
  publicada: true,
  publicada_em: diasAtras(dias, 11),
  autor: 'Comunicação ASPRA-MS',
  criado_em: diasAtras(dias, 11),
});

function noticias(): Noticia[] {
  return [
    N(
      'Nova parceria: até 50% de desconto no Colégio CR Resultados',
      'Parceiros',
      1,
      'Associados e dependentes têm desconto nas matrículas 2027. Basta apresentar a carteirinha digital.',
      'A ASPRA-MS firmou nova parceria com o Colégio CR Resultados, com desconto de até 50% nas matrículas de 2027 para associados e dependentes.\n\nPara usar o benefício, apresente a carteirinha digital da ASPRA-MS na secretaria do colégio. As condições completas estão na página de Parceiros.\n\nTexto de exemplo do modo demonstração.',
      true,
    ),
    N(
      'Vitória do Jurídico: recurso deferido em concurso da PMMS',
      'Jurídico',
      3,
      'A assessoria jurídica da ASPRA-MS obteve o deferimento de recurso administrativo de associado candidato.',
      'A equipe jurídica da ASPRA-MS acompanhou o caso desde a primeira fase e apresentou recurso administrativo, que foi deferido.\n\nO associado que precisar de orientação pode agendar atendimento pelo aplicativo ou pelo WhatsApp da associação.\n\nTexto de exemplo do modo demonstração.',
      true,
    ),
    N(
      '4º Sorteio Semanal: concorra a cortesias para o Eco Park Campo Grande',
      'Eventos',
      5,
      'Curta, compartilhe e marque amigos policiais ou bombeiros militares para participar do sorteio exclusivo para associados.',
      'Mais uma semana de sorteio de cortesias para o Eco Park Campo Grande, parceiro da ASPRA-MS.\n\nComo participar: curta a publicação, compartilhe e marque nos comentários amigos policiais ou bombeiros militares. Quanto mais comentários, maiores as chances.\n\nTexto de exemplo do modo demonstração.',
    ),
    N(
      'ASPRA-MS apresenta demandas dos Bombeiros Militares Temporários ao Comando-Geral',
      'Representação',
      12,
      'Diretoria levou ao Comando-Geral do CBMMS as principais reivindicações da categoria.',
      'Em reunião no Comando-Geral do Corpo de Bombeiros Militar, a diretoria da ASPRA-MS apresentou as demandas dos bombeiros militares temporários.\n\nA associação seguirá acompanhando o tema e informará os associados sobre cada avanço.\n\nTexto de exemplo do modo demonstração.',
    ),
    N(
      'Você já conhece o Wellhub? Benefício para associados ASPRA-MS',
      'Parceiros',
      18,
      'Academias, estúdios e aplicativos de bem-estar com condições especiais para associados e dependentes.',
      'O Wellhub dá acesso a uma rede de academias, estúdios e aplicativos de saúde e bem-estar.\n\nAssociados da ASPRA-MS têm condições especiais. Procure a secretaria para ativar o benefício.\n\nTexto de exemplo do modo demonstração.',
    ),
    N(
      'Governo autoriza seletivo interno para o Curso de Habilitação de Oficiais',
      'Concursos e cursos',
      25,
      'Processo seletivo interno do CHO da PMMS e do CBMMS foi autorizado. Veja os próximos passos.',
      'Foi autorizado o processo seletivo interno para o Curso de Habilitação de Oficiais da PMMS e do CBMMS.\n\nA ASPRA-MS vai divulgar o edital e as datas assim que forem publicados no Diário Oficial.\n\nTexto de exemplo do modo demonstração.',
    ),
    N(
      '6º Arraiaspra Social reúne associados e famílias em Campo Grande',
      'Eventos',
      40,
      'Festa junina da associação teve comidas típicas, música e ação social com a comunidade.',
      'O 6º Arraiaspra Social reuniu associados, familiares, autoridades e a comunidade na sede da ASPRA-MS.\n\nAgradecemos a todos que participaram e aos parceiros que apoiaram o evento.\n\nTexto de exemplo do modo demonstração.',
    ),
    N(
      'Nota oficial da ASPRA-MS',
      'Nota oficial',
      45,
      'Posicionamento da diretoria sobre tema de interesse dos praças da Polícia Militar e do Corpo de Bombeiros Militar de MS.',
      'A diretoria da ASPRA-MS torna público seu posicionamento institucional.\n\nTexto de exemplo do modo demonstração.',
    ),
  ];
}

function eventos(): Evento[] {
  return [
    { id: 'e1', titulo: 'Reunião de diretoria', inicio: diasFrente(0, 9), local: 'Sede', descricao: 'Pauta com 4 itens', agenda: 'diretoria', publico: false, criado_em: diasAtras(3) },
    { id: 'e2', titulo: 'Audiência no Comando-Geral', inicio: diasFrente(0, 14), local: 'QCG PMMS', descricao: 'Pauta: revisão geral anual', agenda: 'diretoria', publico: false, criado_em: diasAtras(3) },
    { id: 'e3', titulo: 'Visita ao parceiro Wellhub', inicio: diasFrente(0, 16, 30), local: 'Campo Grande', descricao: 'Renovação do convênio', agenda: 'secretaria', publico: false, criado_em: diasAtras(2) },
    { id: 'e4', titulo: 'Plantão jurídico na sede', inicio: diasFrente(2, 8), fim: diasFrente(2, 12), local: 'Sede da ASPRA-MS', descricao: 'Atendimento por ordem de chegada.', agenda: 'juridico', publico: true, criado_em: diasAtras(2) },
    { id: 'e5', titulo: 'Assembleia Geral Ordinária', inicio: diasFrente(9, 19), local: 'Sede da ASPRA-MS', descricao: 'Prestação de contas e assuntos gerais. Edital publicado em Notícias.', agenda: 'diretoria', publico: true, criado_em: diasAtras(5) },
    { id: 'e6', titulo: 'Confraternização de fim de ano', inicio: diasFrente(12, 18), local: 'Sede da ASPRA-MS', descricao: 'Associados e familiares. Confirme presença pelo WhatsApp.', agenda: 'eventos', publico: true, criado_em: diasAtras(5) },
  ];
}

function parceiros(): Parceiro[] {
  return [
    { id: 'p1', nome: 'Wellhub', categoria: 'Saúde e bem-estar', desconto: 'Condições especiais', descricao: 'Rede de academias, estúdios e apps de bem-estar.', cidade: 'Todo o MS', ativo: true, contrato_inicio: '2025-12-01', contrato_fim: dataFrente(25), criado_em: diasAtras(200) },
    { id: 'p2', nome: 'Tênis Clube', categoria: 'Lazer', desconto: 'Até 50% nos planos', descricao: 'Planos associativos para associados e dependentes.', cidade: 'Campo Grande', ativo: true, contrato_inicio: '2026-04-11', contrato_fim: dataFrente(120), criado_em: diasAtras(240) },
    { id: 'p3', nome: 'Eco Park Campo Grande', categoria: 'Lazer', desconto: 'Cortesias e sorteios', descricao: 'Parque aquático com sorteios semanais para associados.', cidade: 'Campo Grande', ativo: true, contrato_inicio: '2026-10-01', contrato_fim: dataFrente(55), criado_em: diasAtras(60) },
    { id: 'p4', nome: 'Colégio CR Resultados', categoria: 'Educação', desconto: 'Até 50% na matrícula', descricao: 'Base cívico-militar e metodologia Estudante Líder.', cidade: 'Campo Grande', ativo: true, contrato_inicio: '2026-12-01', contrato_fim: dataFrente(365), criado_em: diasAtras(2) },
    { id: 'p5', nome: 'Clínica Odontológica Nacional', categoria: 'Saúde', desconto: 'Até 50% em procedimentos', descricao: 'Limpeza e avaliação gratuitas, com mais de 30 dentistas. Av. Mato Grosso, 2630, esquina com a Rua Sergipe.', cidade: 'Campo Grande', ativo: true, contrato_inicio: '2025-11-14', contrato_fim: dataFrente(180), criado_em: diasAtras(20) },
    { id: 'p6', nome: 'A Martinica Trajes de Festa', categoria: 'Moda', desconto: '20% no Pix', descricao: 'Vestidos do PP ao Plus Size e ternos, inclusive aluguel. 10% em vestidos e ternos pretos em até 3x. Rua Cassilândia, 310, Autonomista.', cidade: 'Campo Grande', telefone: '67991299373', ativo: true, contrato_inicio: '2025-11-14', contrato_fim: dataFrente(200), criado_em: diasAtras(21) },
    { id: 'p7', nome: 'A Minha Lavanderia', categoria: 'Serviços', desconto: '15% de desconto', descricao: '15% nas demais peças e 14% em capas de incêndio. Rua Rui Barbosa, 4705, Monte Castelo.', cidade: 'Campo Grande', ativo: true, contrato_inicio: '2025-11-14', contrato_fim: dataFrente(220), criado_em: diasAtras(22) },
    { id: 'p8', nome: 'Maranatha Pet Shop', categoria: 'Pet', desconto: '10% em serviços', descricao: '10% em serviços, medicamentos e acessórios e 5% em toda a linha de rações. 7 lojas em Campo Grande.', cidade: 'Campo Grande', telefone: '6722000022', site: 'maranathapetshop.com.br', ativo: true, contrato_inicio: '2025-11-14', contrato_fim: dataFrente(240), criado_em: diasAtras(23) },
    { id: 'p9', nome: 'Escola Amarelinha e Colégio Yellow', categoria: 'Educação', desconto: 'Até 45% na mensalidade', descricao: 'Isenção de matrícula, de taxa de almoço no integral e da lista de material. Do Maternal ao 5º ano.', cidade: 'Campo Grande', ativo: true, contrato_inicio: '2025-11-14', contrato_fim: dataFrente(260), criado_em: diasAtras(24) },
    { id: 'p10', nome: 'Barbearia A Banca', categoria: 'Beleza', desconto: '15% de desconto', descricao: 'Corte, barba e estilo em todas as unidades de MS, incluindo Shopping Norte Sul, Shopping Campo Grande e Comper.', cidade: 'Campo Grande', ativo: true, contrato_inicio: '2025-11-14', contrato_fim: dataFrente(280), criado_em: diasAtras(25) },
    { id: 'p11', nome: 'Óticas + Visão', categoria: 'Saúde', desconto: '30% de desconto', descricao: 'Vale também na Ótica Margarida, Ótica Nova Visão, Ótica Noroeste e Ótica Mais Nova Visão.', cidade: 'Campo Grande', ativo: true, contrato_inicio: '2025-11-14', contrato_fim: dataFrente(300), criado_em: diasAtras(26) },
  ];
}

function oficios(): Oficio[] {
  const ano = hoje.getFullYear();
  return [
    { id: 'o1', numero: 148, ano, destinatario: 'Comandante-Geral do CBMMS', assunto: 'Demandas dos Bombeiros Militares Temporários', corpo: 'Senhor Comandante,\n\nA ASPRA-MS vem, respeitosamente, apresentar as demandas...', setor: 'presidencia', assinante: 'Presidente Ferreira', status: 'enviado', prazo_resposta: dataFrente(4), criado_em: diasAtras(12) },
    { id: 'o2', numero: 147, ano, destinatario: 'Diretoria de Pessoal da PMMS', assunto: 'Publicação de edital complementar do CFS', corpo: 'Senhor Diretor,\n\n...', setor: 'secretaria', assinante: 'Presidente Ferreira', status: 'respondido', criado_em: diasAtras(30) },
  ];
}

function modelos(): Modelo[] {
  return [
    { id: 'm1', tipo: 'aniversario', nome: 'Aniversário', texto: 'Olá, {nome}! 🎉 A ASPRA-MS deseja a você um feliz aniversário, com muita saúde, paz e conquistas. Conte sempre com a gente! ASPRA somos todos nós.' },
    { id: 'm2', tipo: 'cobranca', nome: 'Mensalidade em aberto', texto: 'Olá, {nome}! Tudo bem? Aqui é a secretaria da ASPRA-MS. Identificamos a mensalidade de {mes} em aberto. Para manter seus benefícios (jurídico e parceiros), você pode pagar pelo Pix da associação. Qualquer dúvida, estamos à disposição.' },
    { id: 'm3', tipo: 'boas_vindas', nome: 'Boas-vindas', texto: 'Seja bem-vindo(a) à ASPRA-MS, {nome}! Sua filiação foi aprovada. Acesse a Área do Associado com seu CPF para ver a carteirinha digital e os parceiros. ASPRA somos todos nós.' },
    { id: 'm4', tipo: 'evento', nome: 'Convite para evento', texto: 'Olá, {nome}! A ASPRA-MS convida você para {evento}. Confirme sua presença respondendo esta mensagem.' },
  ];
}

function usuarios(): UsuarioEquipe[] {
  const c = diasAtras(100);
  return [
    { id: 'u1', nome: 'Presidente (exemplo)', cpf: cpfFicticio(1), cargo: 'Presidente', setor: 'presidencia', admin: true, ativo: true, criado_em: c },
    { id: 'u2', nome: 'Vice-presidente (exemplo)', cpf: cpfFicticio(2), cargo: 'Vice-Presidente', setor: 'vice', admin: false, ativo: true, criado_em: c },
    { id: 'u3', nome: 'Jurídico (exemplo)', cpf: cpfFicticio(3), cargo: 'Diretor Jurídico', setor: 'juridico', admin: true, ativo: true, criado_em: c },
    { id: 'u4', nome: 'Secretaria ASPRA', cpf: cpfFicticio(4), cargo: 'Secretária', setor: 'secretaria', admin: false, ativo: true, criado_em: c },
    { id: 'u5', nome: 'Tesouraria ASPRA', cpf: cpfFicticio(5), cargo: 'Diretor Financeiro', setor: 'financeiro', admin: false, ativo: true, criado_em: c },
    { id: 'u6', nome: 'Conselho Fiscal', cpf: cpfFicticio(6), cargo: 'Conselheiro', setor: 'conselho_fiscal', admin: false, ativo: true, criado_em: c },
  ];
}

function avisos(): Aviso[] {
  return [
    { id: 'av1', titulo: 'Assembleia Geral Ordinária', texto: 'Participe! Prestação de contas e assuntos gerais na sede.', publico: 'associados', criado_em: diasAtras(1) },
    { id: 'av2', titulo: 'Plantão jurídico', texto: 'Nesta semana, plantão jurídico presencial na sede, das 8h às 12h.', publico: 'associados', criado_em: diasAtras(2) },
  ];
}

function contatos(): ContatoSite[] {
  return [
    { id: 'c1', nome: 'Sd. Ricardo Alves', telefone: '67991112233', assunto: 'Filiação', mensagem: 'Gostaria de saber se dependente pode usar o Tênis Clube.', lida: false, criado_em: diasAtras(0, 8) },
  ];
}

function operacoes() {
  const mes = (n: number) => diaMS(-30 * n).slice(0, 7);
  const o = (id: string, ferramenta: string, dados: Record<string, unknown>, n = 3) => ({ id, ferramenta, dados, criado_em: diasAtras(n) });
  return [
    o('op1', 'protocolos', { codigo: '2026/0412', titulo: 'Requerimento de declaração de filiação', origem: '9º BPM', data: dataFrente(-6), destino: 'Secretaria', prazo: dataFrente(4), referencia: 'Ofício 88/2026', status: 'Recebido' }),
    o('op2', 'protocolos', { codigo: '2026/0409', titulo: 'Convite para audiência pública na ALEMS', origem: 'ALEMS', data: dataFrente(-9), destino: 'Presidência', prazo: dataFrente(-1), status: 'Encaminhado' }),
    o('op3', 'protocolos', { codigo: '2026/0401', titulo: 'Pedido de apoio para evento esportivo', origem: '2º GBM', data: dataFrente(-15), destino: 'Eventos', prazo: dataFrente(10), status: 'Recebido' }),
    o('op4', 'relatorio_juridico', { mes: mes(1), servico: 34, familia: 12, administrativo: 21, outros: 6, orientacoes: 3, referencia: 'Relatório mensal enviado à Presidência', status: 'Encaminhado' }),
    o('op5', 'relatorio_juridico', { mes: mes(0), servico: 18, familia: 7, administrativo: 11, outros: 2, orientacoes: 1, status: 'Em preparação' }),
    o('op6', 'fiscalizacao', { mes: mes(1), titulo: 'Balancete e extratos de novembro', data: dataFrente(-8), prazo: dataFrente(7), referencia: 'Balancete mensal enviado pelo Financeiro', resultado: 'Em análise', status: 'Em análise' }),
    o('op7', 'fiscalizacao', { mes: mes(2), titulo: 'Balancete e extratos de outubro', data: dataFrente(-38), referencia: 'Pasta outubro', resultado: 'Regular', parecer: 'Parecer 10/2026', status: 'Parecer emitido' }),
    o('op8', 'deliberacoes', { titulo: 'Aprovação do calendário de eventos 2027', data: dataFrente(-5), orgao: 'Diretoria Executiva', referencia: 'Ata 23/2026', resultado: 'Aprovado por unanimidade', destino: 'Eventos', prazo: dataFrente(20), status: 'Em execução' }),
    o('op9', 'deliberacoes', { titulo: 'Reajuste do convênio com a Contábil Pantanal', data: dataFrente(3), orgao: 'Diretoria Executiva', status: 'Em pauta' }),
    o('op10', 'editorial', { titulo: 'Convite para a confraternização de fim de ano', canal: 'Instagram', data: dataFrente(2), responsavel: 'Comunicação', status: 'Em produção' }),
    o('op11', 'editorial', { titulo: 'Resultado do recurso do concurso PMMS', canal: 'Site', data: dataFrente(-3), responsavel: 'Jurídico', alcance: 2840, status: 'Publicado' }),
    o('op12', 'projetos_sociais', { titulo: 'Confraternização de fim de ano', tipo: 'Integração', data: dataFrente(12), local: 'Sede da ASPRA-MS', vagas: 300, inscritos: 186, orcamento: 18000, status: 'Em organização' }),
    o('op13', 'patrimonio', { codigo: 'PAT-0031', titulo: 'Notebook da secretaria', tipo: 'Equipamento', local: 'Secretaria', responsavel: 'Secretaria', data: '2024-03-10', valor: 4200, conservacao: 'Bom', status: 'Em uso' }),
    o('op14', 'patrimonio', { codigo: 'PAT-0012', titulo: 'Ar-condicionado do auditório', tipo: 'Equipamento', local: 'Auditório', data: '2021-11-04', valor: 3100, conservacao: 'Necessita manutenção', status: 'Em manutenção' }),
    o('op15', 'acoes_mulheres', { titulo: 'Roda de conversa: carreira e maternidade', tipo: 'Protagonismo', data: dataFrente(15), local: 'Sede', meta: 60, status: 'Planejada' }),
    o('op16', 'fass_programas', { titulo: 'Campanha de vacinação na sede', mes: mes(0), tipo: 'Programa de saúde', atendimentos: 74, orcamento: 1500, gasto: 980, status: 'Em execução' }),
  ];
}

function implantacao() {
  // fotos de exemplo desenhadas (não são fotos reais)
  const foto = (txt: string, c1: string, c2: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><text x="400" y="310" font-family="Arial" font-size="40" fill="#fff" text-anchor="middle">${txt}</text></svg>`);
  const it = (id: string, modulo: string, status: string, dados: Record<string, unknown>, n = 2) => ({ id, modulo, status, dados, criado_por: 'Exemplo', criado_em: diasAtras(n) });
  return [
    it('im1', 'aprovacoes', 'aguardando', { tipo: 'Post', canal: 'Instagram', titulo: 'Convite: confraternização de fim de ano', texto: 'Dia 20/12, a partir das 19h, na sede da ASPRA-MS. Traga sua família! #ASPRAsomostodosnós', data: dataFrente(2), imagem: foto('Arte do convite (exemplo)', '#0b5d2e', '#c9a227'), historico: [] }, 1),
    it('im2', 'aprovacoes', 'aguardando', { tipo: 'Vídeo', canal: 'Instagram', titulo: 'Reels: resultado do recurso no concurso PMMS', texto: 'Vídeo de 40s com o Diretor Jurídico explicando a decisão.', data: dataFrente(1), link: 'https://drive.google.com/', historico: [] }, 1),
    it('im3', 'aprovacoes', 'aprovado', { tipo: 'Mensagem / comunicado', canal: 'WhatsApp', titulo: 'Comunicado: horário especial da sede', texto: 'Nos dias 24 e 31/12 a sede atende das 8h às 12h.', data: dataFrente(-1), historico: [{ status: 'aprovado', por: 'Presidência (exemplo)', em: diasAtras(1), obs: '' }] }, 3),
    it('im4', 'convites', 'ativo', { titulo: 'Festa de fim de ano da ASPRA-MS', data: dataFrente(8), hora: '19:00', local: 'Sede da ASPRA-MS', texto: 'Olá, {nome}! A ASPRA-MS convida você e sua família para a {evento}, dia {data} às {hora}, em {local}. Confirme sua presença respondendo esta mensagem.', imagem: foto('Festa de fim de ano', '#0b5d2e', '#1f8a4c'), enviados: { a1: diasAtras(1), a2: diasAtras(1), a3: diasAtras(1), a4: diasAtras(0) }, respostas: { a1: 'sim', a2: 'sim', a3: 'nao' } }, 2),
    it('im5', 'captacao', 'novo', { nome: 'Rafael Gomes Nunes', graduacao: 'Sd', corporacao: 'PMMS', unidade: '1º BPM', origem: 'Indicação de associado', indicado_por: 'Cb Lima', consentimento: true }, 1),
    it('im6', 'captacao', 'contato', { nome: 'Priscila Antunes', graduacao: 'Cb', corporacao: 'CBMMS', unidade: '1º GBM', origem: 'Formulário do site', consentimento: true }, 3),
    it('im7', 'captacao', 'interessado', { nome: 'Diego Ramos Vieira', graduacao: '3º Sgt', corporacao: 'PMMS', unidade: '9º BPM', origem: 'Evento / QR Code', consentimento: true }, 6),
    it('im8', 'captacao', 'filiado', { nome: 'Fernanda Lopes', graduacao: 'Sd', corporacao: 'PMMS', unidade: 'BPChoque', origem: 'Ex-associado (reativação)', consentimento: true }, 12),
    it('im9', 'sorteios', 'ativo', { titulo: 'Sorteio da festa de fim de ano', premio: 'Smart TV 50"', valor: 10, quantidade: 100, data: dataFrente(8), chave: 'financeiro@asprams.com.br', cidade: 'Campo Grande', autorizacao: 'Exemplo: SPA/MF nº 0000/2026', numeros: { 7: { nome: 'Sd Cardoso', pago: true, conferido_por: 'Financeiro (exemplo)' }, 13: { nome: 'Cb Lima', pago: true, conferido_por: 'Financeiro (exemplo)' }, 21: { nome: 'ST Barbosa', pago: false }, 42: { nome: 'Sd Vanessa', pago: true, conferido_por: 'Financeiro (exemplo)' } } }, 4),
    it('im10', 'albuns', 'ativo', { titulo: 'Festa da Garrucha 2026', data: dataFrente(-40), link: 'https://drive.google.com/', fotos: [foto('Foto 1 (exemplo)', '#7a4b1c', '#c9a227'), foto('Foto 2 (exemplo)', '#0b5d2e', '#7a4b1c'), foto('Foto 3 (exemplo)', '#1c4f7a', '#0b5d2e'), foto('Foto 4 (exemplo)', '#c9a227', '#7a1c1c')] }, 40),
  ];
}

function folhasEconsig() {
  // resumo da folha Econsig dos últimos 6 meses (valores fictícios)
  return [6, 5, 4, 3, 2, 1, 0].map((n, i) => {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - n, 1);
    const qtd = 318 + i * 3;
    return { id: 'ec' + n, competencia: d.toLocaleDateString('sv-SE').slice(0, 8) + '01', arquivo: `econsig-${d.toLocaleDateString('sv-SE').slice(0, 7)}.xlsx`, quantidade: qtd, valor: Math.round(qtd * 82.5 * 100) / 100, criado_em: diasAtras(n * 30) };
  });
}
function lancamentosFinanceiros() {
  const lista: Record<string, unknown>[] = [];
  for (const n of [2, 1, 0]) {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - n, 1);
    const ym = d.toLocaleDateString('sv-SE').slice(0, 7);
    const mes = d.toLocaleDateString('pt-BR', { month: 'long' });
    const qtd = 318 + (6 - n) * 3;
    const atual = n === 0;
    lista.push(
      { id: 'rl' + n + 'a', tipo: 'receita', titulo: `Repasse Econsig · ${mes}`, categoria: 'Mensalidades (Econsig)', valor: Math.round(qtd * 82.5 * 100) / 100, vencimento: ym + '-10', realizado_em: atual && Number(todayIso().slice(8, 10)) < 10 ? null : ym + '-10', status: atual && Number(todayIso().slice(8, 10)) < 10 ? 'previsto' : 'realizado', observacao: 'Conciliado com o resumo da folha.', criado_em: diasAtras(n * 30) },
      { id: 'rl' + n + 'b', tipo: 'receita', titulo: `Mensalidades via Pix · ${mes}`, categoria: 'Mensalidades (Pix)', valor: 1980 + n * 165, vencimento: ym + '-05', realizado_em: ym + '-05', status: 'realizado', observacao: 'Associados mantenedores e fora da folha.', criado_em: diasAtras(n * 30) },
      { id: 'rl' + n + 'c', tipo: 'receita', titulo: `Repasse de convênios parceiros · ${mes}`, categoria: 'Convênios', valor: 650, vencimento: ym + '-15', realizado_em: atual ? null : ym + '-15', status: atual ? 'previsto' : 'realizado', observacao: '', criado_em: diasAtras(n * 30) },
    );
  }
  return lista;
}

function relatoriosContabeis() {
  const hoje = new Date();
  const comp = (n: number) => new Date(hoje.getFullYear(), hoje.getMonth() - n, 1).toLocaleDateString('sv-SE').slice(0, 8) + '01';
  const csv = (m: string) => 'data:text/csv;charset=utf-8,' + encodeURIComponent(`Balancete de exemplo (fictício);${m}\nConta;Débito;Crédito\nReceita de mensalidades;;48.750,00\nDespesas com pessoal;5.490,00;\nOcupação da sede;1.179,90;\nServiços de terceiros;1.500,00;\nTarifas bancárias;64,50;\n`);
  return [1, 2].map((n) => {
    const c = comp(n);
    const m = new Date(c + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return { id: 'rc' + n, competencia: c, tipo: 'Balancete mensal', titulo: 'Balancete mensal · ' + m, arquivo: csv(m), nome_arquivo: `balancete-${c.slice(0, 7)}.csv`, tamanho: 2300, observacao: 'Enviado pela Contábil Pantanal (exemplo)', ativo: true, enviado_por: 'Diretor Financeiro (exemplo)', criado_em: diasAtras(n * 30 - 8) };
  });
}

function fornecedores() {
  const f = (id: string, tipo: string, nome: string, categoria: string, extra: Record<string, unknown> = {}) => ({ id, tipo, nome, categoria, ativo: true, criado_em: diasAtras(200), ...extra });
  return [
    f('f1', 'orgao', 'Energisa MS', 'Energia elétrica'),
    f('f2', 'orgao', 'Águas Guariroba', 'Água e esgoto'),
    f('f3', 'fornecedor', 'Papelaria Centro Oeste', 'Material de escritório', { documento: '12.345.678/0001-90', telefone: '6733334444' }),
    f('f4', 'prestador', 'Contábil Pantanal', 'Contabilidade', { documento: '23.456.789/0001-01', contato: 'Marcos' }),
    f('f5', 'funcionario', 'Ana Paula Souza (fictícia)', 'Auxiliar administrativa'),
    f('f6', 'funcionario', 'Carlos Henrique Dias (fictício)', 'Serviços gerais'),
    f('f7', 'prestador', 'Net Fibra MS', 'Telefone e internet'),
    f('f8', 'fornecedor', 'Gráfica Ipê', 'Comunicação e marketing'),
  ];
}
function despesas() {
  const hoje = new Date();
  const comp = (n: number) => { const d = new Date(hoje.getFullYear(), hoje.getMonth() - n, 1); return d.toLocaleDateString('sv-SE').slice(0, 8) + '01'; };
  const dia = (n: number, d: number) => comp(n).slice(0, 8) + String(d).padStart(2, '0');
  const fixas: [string, string, string, number, number][] = [
    ['Salário · auxiliar administrativa', 'Salários', 'f5', 2350, 5],
    ['Salário · serviços gerais', 'Salários', 'f6', 1850, 5],
    ['Encargos sobre a folha (INSS e FGTS)', 'Encargos (INSS, FGTS, IRRF)', '', 1290, 20],
    ['Energia elétrica da sede', 'Energia elétrica', 'f1', 780, 12],
    ['Água e esgoto da sede', 'Água e esgoto', 'f2', 210, 15],
    ['Internet e telefone', 'Telefone e internet', 'f7', 189.9, 10],
    ['Honorários contábeis', 'Contabilidade', 'f4', 1500, 10],
  ];
  const grupo = (c: string) => ({ 'Salários': 'Pessoal', 'Encargos (INSS, FGTS, IRRF)': 'Pessoal', 'Energia elétrica': 'Ocupação da sede', 'Água e esgoto': 'Ocupação da sede', 'Telefone e internet': 'Ocupação da sede', 'Contabilidade': 'Serviços de terceiros', 'Material de escritório': 'Administrativas', 'Eventos e confraternizações': 'Atividades associativas', 'Brindes e materiais': 'Atividades associativas', 'Tarifas bancárias': 'Financeiras e tributárias' } as Record<string, string>)[c] ?? 'Outras despesas';
  const lista: Record<string, unknown>[] = [];
  let k = 0;
  for (const n of [2, 1, 0]) {
    for (const [descricao, categoria, forn, valor, d] of fixas) {
      const pago = n > 0 || d <= Number(todayIso().slice(8, 10));
      lista.push({ id: 'dp' + ++k, tipo: 'despesa', descricao, categoria, grupo: grupo(categoria), fornecedor_id: forn || null, valor: Math.round(valor * (1 + n * 0.01) * 100) / 100, competencia: comp(n), vencimento: dia(n, d), forma_pagamento: 'Pix', setor_solicitante: 'secretaria', status: pago ? 'paga' : 'aprovada', solicitado_por: 'Secretaria (exemplo)', solicitado_em: dia(n, 1), aprovado_por: 'Diretor Financeiro (exemplo)', aprovado_em: dia(n, 2), pago_em: pago ? dia(n, d) : null, criado_em: dia(n, 1) });
    }
    lista.push({ id: 'dp' + ++k, tipo: 'despesa', descricao: 'Tarifa de manutenção de conta', categoria: 'Tarifas bancárias', grupo: grupo('Tarifas bancárias'), valor: 64.5, competencia: comp(n), vencimento: dia(n, 2), status: 'paga', solicitado_por: 'Financeiro (exemplo)', pago_em: dia(n, 2), criado_em: dia(n, 1) });
  }
  lista.push(
    { id: 'dp' + ++k, tipo: 'compra', descricao: '10 resmas de papel A4 e toners', categoria: 'Material de escritório', grupo: 'Administrativas', fornecedor_id: 'f3', valor: 486.4, competencia: comp(0), vencimento: dia(0, 18), forma_pagamento: 'Boleto', documento_ref: 'Orçamento 2291', setor_solicitante: 'secretaria', justificativa: 'Estoque para emissão de ofícios e fichas de filiação.', status: 'aguardando', solicitado_por: 'Secretaria (exemplo)', solicitado_em: dia(0, 3), criado_em: dia(0, 3) },
    { id: 'dp' + ++k, tipo: 'compra', descricao: 'Faixas e banners da confraternização de fim de ano', categoria: 'Brindes e materiais', grupo: 'Atividades associativas', fornecedor_id: 'f8', valor: 1240, competencia: comp(0), vencimento: dia(0, 20), forma_pagamento: 'Pix', setor_solicitante: 'eventos', justificativa: 'Confraternização de 22/12 na sede.', status: 'aguardando', solicitado_por: 'Secretaria (exemplo)', solicitado_em: dia(0, 4), criado_em: dia(0, 4) },
    { id: 'dp' + ++k, tipo: 'despesa', descricao: 'Buffet da confraternização', categoria: 'Eventos e confraternizações', grupo: 'Atividades associativas', valor: 6800, competencia: comp(0), vencimento: dia(0, 21), setor_solicitante: 'eventos', status: 'recusada', motivo_recusa: 'Falta o segundo orçamento.', solicitado_por: 'Secretaria (exemplo)', aprovado_por: 'Diretor Financeiro (exemplo)', criado_em: dia(0, 2) },
    { id: 'dp' + ++k, tipo: 'despesa', descricao: 'Reforma do telhado da sede', categoria: 'Manutenção e reparos', grupo: grupo('Manutenção e reparos'), valor: 8900, competencia: comp(0), vencimento: dia(0, 26), forma_pagamento: 'Transferência', documento_ref: 'Orçamento 118', setor_solicitante: 'administrativo', justificativa: 'Infiltração na sala de reuniões.', status: 'aprovada', solicitado_por: 'Administrativo (exemplo)', aprovado_por: 'Financeiro (exemplo)', aval_status: 'pendente', aval_pedido_por: 'Financeiro (exemplo)', aval_pedido_em: dia(0, 3), criado_em: dia(0, 2) },
  );
  return lista;
}

/** Contas mensais fictícias. As descrições iguais às de despesas() já aparecem como lançadas; limpeza e sistema ficam para lançar. */
function despesasMensais() {
  const inicio = new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1, 12).toLocaleDateString('sv-SE');
  const c = (id: string, descricao: string, grupo: string, categoria: string, fornecedor_id: string | null, valor: number, dia_vencimento: number, variavel = false) => ({ id, descricao, grupo, categoria, fornecedor_id, valor, variavel, dia_vencimento, vence_mes_seguinte: false, forma_pagamento: 'Pix', inicio, fim: null, ativo: true, criado_por: 'Secretaria (exemplo)', criado_em: diasAtras(60) });
  return [
    c('dm1', 'Salário · auxiliar administrativa', 'Pessoal', 'Salários', 'f5', 2350, 5),
    c('dm2', 'Salário · serviços gerais', 'Pessoal', 'Salários', 'f6', 1850, 5),
    c('dm3', 'Encargos sobre a folha (INSS e FGTS)', 'Pessoal', 'Encargos (INSS, FGTS, IRRF)', null, 1290, 20, true),
    c('dm4', 'Energia elétrica da sede', 'Ocupação da sede', 'Energia elétrica', 'f1', 780, 12, true),
    c('dm5', 'Água e esgoto da sede', 'Ocupação da sede', 'Água e esgoto', 'f2', 210, 15, true),
    c('dm6', 'Internet e telefone', 'Ocupação da sede', 'Telefone e internet', 'f7', 189.9, 10),
    c('dm7', 'Honorários contábeis', 'Serviços de terceiros', 'Contabilidade', 'f4', 1500, 10),
    c('dm8', 'Insumos de limpeza e copa', 'Administrativas', 'Limpeza e copa', null, 350, 28, true),
    c('dm9', 'Licença do sistema de escritório', 'Administrativas', 'Sistemas e softwares', null, 120, 30),
  ];
}

/** Mensalidades fictícias: três meses para todos, com situações variadas. */
function mensalidades() {
  const mes = (n: number) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - n, 1, 12).toLocaleDateString('sv-SE').slice(0, 7); };
  return [0, 1, 2].flatMap((n) => associados().filter((a) => n > 0 || a.id !== 'a9').map((a, i) => {
    const forma = a.id === 'a2' ? 'boleto' : a.forma_pagamento;
    const paga = n > 0 && !(n === 1 && i % 6 === 5);
    return { id: `ms${n}-${a.id}`, associado_id: a.id, competencia: mes(n) + '-01', valor: a.mensalidade, forma, situacao: paga ? 'paga' : 'em_aberto', vencimento: forma === 'econsig' ? null : mes(n) + '-28', pago_em: paga ? mes(n) + '-10' : null, boleto: a.id === 'a2' && !n ? 'data:application/pdf;base64,JVBERi0xLjQKJSBleGVtcGxvCg==' : null, criado_em: mes(n) + '-01T12:00:00Z' };
  }));
}

export function seed(): Record<string, unknown[]> {
  return {
    associados: associados(),
    filiacoes: filiacoes(),
    noticias: [
      ...noticias(),
      { ...noticias()[0], id: 'np1', slug: 'exemplo-aguardando-aprovacao', titulo: 'Exemplo: notícia aguardando as duas aprovações', destaque: false, publicada: false, enviada_aprovacao: true },
      { ...noticias()[0], id: 'np2', slug: 'exemplo-falta-presidente', titulo: 'Exemplo: notícia que só falta o Presidente aprovar', destaque: false, publicada: false, enviada_aprovacao: true, aprov_comunicacao_id: 'sim-comunicacao', aprov_comunicacao_por: 'Perfil de teste · Comunicação', aprov_comunicacao_em: diasAtras(1) },
    ],
    eventos: eventos(),
    parceiros: parceiros(),
    oficios: oficios(),
    modelos: modelos(),
    implantacao_itens: implantacao().filter((i) => i.modulo !== 'aprovacoes'),
    aprovacoes_midia: implantacao().filter((i) => i.modulo === 'aprovacoes'),
    mensagens_envios: [{ id: 'me1', associado_id: 'a14', tipo: 'cobranca', referencia: todayIso().slice(0, 7), com_imagem: false, enviado_por: 'Secretaria (exemplo)', enviado_em: diasAtras(2) }],
    usuarios_equipe: usuarios(),
    avisos: avisos(),
    contatos_site: contatos(),
    fornecedores: fornecedores(),
    crm_operacoes: operacoes(),
    financeiro_lancamentos: lancamentosFinanceiros(),
    financeiro_econsig: folhasEconsig(),
    financeiro_relatorios: relatoriosContabeis(),
    despesas: [
      ...despesas(),
      { id: 'pd0', tipo: 'compra', descricao: '20 garrafões de água mineral', categoria: 'Limpeza e copa', grupo: 'Administrativas', valor: 240, competencia: dataFrente(-40).slice(0, 7) + '-01', setor_solicitante: 'secretaria', justificativa: 'Consumo da sede (exemplo).', status: 'paga', solicitado_por: 'Secretaria (exemplo)', pago_em: dataFrente(-38), criado_em: diasAtras(40) },
      { id: 'pd1', tipo: 'compra', descricao: 'Bolas de futebol para o torneio', categoria: 'Eventos e confraternizações', grupo: 'Atividades associativas', valor: 360, competencia: todayIso().slice(0, 7) + '-01', setor_solicitante: 'eventos', justificativa: 'Torneio entre as unidades (exemplo).', status: 'recusada', motivo_recusa: 'Falta o orçamento.', solicitado_por: 'Diretor de Eventos (exemplo)', solicitante_id: 'sim-eventos', criado_em: diasAtras(2) },
      { id: 'pd2', tipo: 'reembolso', descricao: 'Combustível da visita às unidades', categoria: 'Combustível e transporte', grupo: 'Administrativas', valor: 180, competencia: todayIso().slice(0, 7) + '-01', gasto_em: todayIso(), chave_pix: 'exemplo@simulacao.invalid', comprovante: 'data:text/plain;charset=utf-8,' + encodeURIComponent('Recibo de exemplo da simulação.'), setor_solicitante: 'eventos', justificativa: 'Visita às unidades (exemplo).', forma_pagamento: 'Pix', status: 'aguardando', solicitado_por: 'Diretor de Eventos (exemplo)', solicitante_id: 'sim-eventos', criado_em: diasAtras(1) },
    ],
    financeiro_config: [{ id: 1, secretaria_ver: true, secretaria_lancar: true, secretaria_fornecedores: true, secretaria_relatorios: false, aval_acima: 5000 }],
    despesas_mensais: despesasMensais(),
    caixa_config: [{ id: 1, saldo: 18500, saldo_em: dataFrente(-1), receita_mensal: 28000, receita_dia: 10, reserva: 10000, atualizado_por: 'Diretor Financeiro (exemplo)', atualizado_em: diasAtras(1) }],
    auditoria: [],
    mensalidades: mensalidades(),
    pagamento_config: [{ id: 1, pix_chave: 'exemplo@simulacao.invalid', pix_titular: 'Chave de exemplo (simulação)', instrucao: '' }],
    juridico_pedidos: [
      { id: 'jp1', associado_id: 'a2', assunto: 'Orientação sobre sindicância', descricao: 'Texto de exemplo da simulação.', preferencia: 'Terça à tarde', status: 'agendado', agendado_para: diasFrente(3, 14), atendente: 'Advogada (exemplo)', resposta: 'Leve os documentos que você recebeu.', criado_em: diasAtras(4) },
      { id: 'jp2', associado_id: 'a4', assunto: 'Recurso de concurso interno', descricao: 'Texto de exemplo da simulação.', preferencia: '', status: 'solicitado', criado_em: diasAtras(1) },
    ],
    advogados: [1, 2, 3].map((n) => ({ id: 'adv' + n, nome: `Advogado(a) ${n} (exemplo)`, oab: 'OAB/MS 00000', area: 'Área de atuação', ordem: n, ativo: true, criado_em: diasAtras(30) })),
    sugestoes: [
      { id: 'sg1', associado_id: 'a2', tipo: 'elogio', texto: 'Atendimento muito bom da secretaria.', lida: true, resposta: 'Obrigado pelo carinho!', respondido_por: 'Presidente (exemplo)', criado_em: diasAtras(6) },
      { id: 'sg2', associado_id: 'a7', tipo: 'sugestao', texto: 'Seria bom ter um torneio de futebol entre as unidades.', lida: false, criado_em: diasAtras(1) },
    ],
    contatos_historico: [],
    sugestoes_midia: [
      { id: 'sm1', autor_id: 'sim-eventos', autor_nome: 'Diretor de Eventos (exemplo)', tipo: 'noticia', titulo: 'Torneio de futebol entre as unidades', texto: 'Divulgar as inscrições do torneio. Texto de exemplo da simulação.', link: '', status: 'nova', criado_em: diasAtras(1) },
      { id: 'sm2', autor_id: 'sim-mulheres', autor_nome: 'Diretora de Mulheres (exemplo)', tipo: 'alteracao', titulo: 'Trocar a foto da campanha', texto: 'A foto atual é do ano passado. Texto de exemplo da simulação.', link: '', status: 'atendida', resposta: 'Foto trocada.', respondido_por: 'Comunicação (exemplo)', criado_em: diasAtras(6) },
    ],
    alojamento_config: [{ id: 1, aberto: true, modo: 'vaga', aceita_acompanhante: true, max_diarias: null, antecedencia_dias: null, regras: 'Texto de exemplo: aqui entram as regras que a diretoria definir.' }],
    alojamento_quartos: [
      { id: 'aq1', nome: 'Quarto de exemplo A', descricao: 'Exemplo da simulação', vagas: 2, valor_diaria: null, ativo: true, criado_em: diasAtras(30) },
      { id: 'aq2', nome: 'Quarto de exemplo B', descricao: 'Exemplo da simulação', vagas: 4, valor_diaria: null, ativo: true, criado_em: diasAtras(30) },
    ],
    alojamento_bloqueios: [{ id: 'ab1', quarto_id: 'aq1', inicio: dataFrente(9), fim: dataFrente(10), motivo: 'Manutenção (exemplo)', criado_em: diasAtras(1) }],
    alojamento_reservas: [
      { id: 'ar1', quarto_id: 'aq2', quarto_nome: 'Quarto de exemplo B', associado_id: 'a3', hospede: NOMES[2][0], telefone: '', entrada: dataFrente(3), saida: dataFrente(5), pessoas: 1, acompanhantes: '', observacao: 'Chego à noite.', valor_total: null, status: 'solicitada', criado_em: diasAtras(0) },
      { id: 'ar2', quarto_id: 'aq1', quarto_nome: 'Quarto de exemplo A', associado_id: 'a7', hospede: NOMES[6][0], telefone: '', entrada: dataFrente(-1), saida: dataFrente(2), pessoas: 2, acompanhantes: 'Acompanhante de exemplo', observacao: '', valor_total: null, status: 'hospedada', respondido_por: 'Secretaria (exemplo)', criado_em: diasAtras(6) },
      { id: 'ar3', quarto_id: 'aq2', quarto_nome: 'Quarto de exemplo B', associado_id: 'a5', hospede: NOMES[4][0], telefone: '', entrada: dataFrente(4), saida: dataFrente(7), pessoas: 2, acompanhantes: 'Acompanhante de exemplo', observacao: '', valor_total: null, status: 'confirmada', respondido_por: 'Secretaria (exemplo)', criado_em: diasAtras(3) },
    ],
    fass_materiais: [
      { id: 'fm1', nome: 'Cadeira de rodas', codigo: 'FASS-01', quantidade: 3, observacao: 'Exemplo', ativo: true, criado_em: diasAtras(90) },
      { id: 'fm2', nome: 'Par de muletas', codigo: 'FASS-02', quantidade: 5, observacao: 'Exemplo', ativo: true, criado_em: diasAtras(90) },
      { id: 'fm3', nome: 'Bota ortopédica', codigo: '', quantidade: 1, observacao: 'Exemplo', ativo: true, criado_em: diasAtras(90) },
    ],
    fass_cautelas: [
      { id: 'fc1', material_id: 'fm1', quantidade: 1, associado_id: 'a3', associado_nome: NOMES[2][0], telefone: '', retirado_por: '', retirado_em: dataFrente(-40), devolver_ate: dataFrente(-10), observacao: '', entregue_por: 'FASS (exemplo)', devolucao_obs: '', criado_em: diasAtras(40) },
      { id: 'fc2', material_id: 'fm3', quantidade: 1, associado_id: 'a7', associado_nome: NOMES[6][0], telefone: '', retirado_por: '', retirado_em: dataFrente(-5), devolver_ate: dataFrente(25), observacao: '', entregue_por: 'FASS (exemplo)', devolucao_obs: '', criado_em: diasAtras(5) },
    ],
  };
}

/** Contas de exemplo mostradas na tela de login da demonstração. */
export const CONTAS_DEMO = [
  { rotulo: 'Presidente (admin)', cpf: cpfFicticio(1) },
  { rotulo: 'Secretaria', cpf: cpfFicticio(4) },
  { rotulo: 'Financeiro', cpf: cpfFicticio(5) },
  { rotulo: 'Associado', cpf: cpfFicticio(12) },
];
