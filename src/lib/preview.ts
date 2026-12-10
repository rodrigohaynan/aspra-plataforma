import type { UsuarioEquipe,SetorId } from './types';
// A prévia usa apenas dados fictícios locais, nunca sessões ou registros do Supabase.
const PERFIS: {id:string;nome:string;cargo:string;setor:SetorId;setores_adicionais?:SetorId[]}[]=[
 {id:'presidente',nome:'Eduardo Ferreira dos Santos',cargo:'Presidente',setor:'presidencia'},
 {id:'vice',nome:'Albertino Antonio Neves Junior',cargo:'Vice-presidente',setor:'vice'},
 {id:'administrativo',nome:'Zenilza Sampaio de Oliveira',cargo:'Diretora Administrativa',setor:'administrativo',setores_adicionais:['fass']},
 {id:'financeiro',nome:'Claudionor Narciso Roa',cargo:'Diretor Financeiro',setor:'financeiro'},
 {id:'juridico',nome:'Rodrigo Haynan Passos Amaral',cargo:'Diretor Jurídico',setor:'juridico'},
 {id:'eventos',nome:'Cláudio Benites da Silva',cargo:'Diretor de Eventos',setor:'eventos'},
 {id:'mulheres',nome:'Nathalia Teixeira Ferreira',cargo:'Diretora de Mulheres',setor:'mulheres'},
 {id:'fiscal-presidente',nome:'Nilson Vera da Silva',cargo:'Presidente do Conselho Fiscal',setor:'conselho_fiscal'},
 {id:'fiscal-vice',nome:'Paulo Rodrigo Rodrigues dos Santos',cargo:'Vice-presidente do Conselho Fiscal',setor:'conselho_fiscal'},
 {id:'fiscal-secretaria',nome:'Sinaya Raphaela Holsbach',cargo:'Secretária do Conselho Fiscal',setor:'conselho_fiscal'},
 {id:'secretaria',nome:'Perfil de teste · Secretaria',cargo:'Secretaria',setor:'secretaria'},
 {id:'comunicacao',nome:'Perfil de teste · Comunicação',cargo:'Comunicação Social',setor:'comunicacao'},
 {id:'fass',nome:'Perfil de teste · FASS',cargo:'FASS',setor:'fass'},
 {id:'consultivo',nome:'Perfil de teste · Conselho Consultivo',cargo:'Conselho Consultivo',setor:'conselho_consultivo'},
 {id:'regionais',nome:'Perfil de teste · Regionais',cargo:'Coordenadoria Regional',setor:'regionais'},
 {id:'recursos',nome:'Perfil de teste · Conselho de Recursos',cargo:'Conselho de Recursos',setor:'conselho_recursos'},
];
export const PERFIS_TESTE:UsuarioEquipe[]=PERFIS.map(p=>({...p,id:'sim-'+p.id,cpf:'',admin:false,ativo:true,permissoes:{},criado_em:'2026-01-01T00:00:00Z'}));
const chave=new URLSearchParams(window.location.search).get('simular');
export const PERFIL_TESTE=PERFIS_TESTE.find(p=>p.id===chave);
/** ?simular=associado abre a Área do Associado com um sócio fictício. */
export const SIMULA_ASSOCIADO=chave==='associado';
export const SIMULACAO=!!PERFIL_TESTE||SIMULA_ASSOCIADO;
export const urlTesteAssociado='/?simular=associado#/associado';
export const urlTeste=(id:string)=>id==='associado'?urlTesteAssociado:'/?simular='+encodeURIComponent(id)+'#/painel/pastas';
export const usuarioTeste=(u:UsuarioEquipe)=>PERFIS_TESTE.find(p=>p.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()===u.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase());
