import type { UsuarioEquipe,SetorId } from './types';
// A prévia usa apenas dados fictícios locais, nunca sessões ou registros do Supabase.
const PERFIS: {id:string;nome:string;cargo:string;setor:SetorId;setores_adicionais?:SetorId[]}[]=[
 {id:'presidente',nome:'Perfil de teste · Presidente',cargo:'Presidente',setor:'presidencia'},
 {id:'vice',nome:'Perfil de teste · Vice-presidente',cargo:'Vice-presidente',setor:'vice'},
 {id:'administrativo',nome:'Perfil de teste · Administrativo',cargo:'Diretora Administrativa',setor:'administrativo'},
 {id:'financeiro',nome:'Perfil de teste · Financeiro',cargo:'Diretor Financeiro',setor:'financeiro'},
 {id:'juridico',nome:'Perfil de teste · Jurídico',cargo:'Diretor Jurídico',setor:'juridico'},
 {id:'eventos',nome:'Perfil de teste · Eventos',cargo:'Diretor de Eventos',setor:'eventos'},
 {id:'mulheres',nome:'Perfil de teste · Mulheres',cargo:'Diretora de Mulheres',setor:'mulheres'},
 {id:'fiscal-presidente',nome:'Perfil de teste · Conselho Fiscal (presidente)',cargo:'Presidente do Conselho Fiscal',setor:'conselho_fiscal'},
 {id:'fiscal-vice',nome:'Perfil de teste · Conselho Fiscal (vice)',cargo:'Vice-presidente do Conselho Fiscal',setor:'conselho_fiscal'},
 {id:'fiscal-secretaria',nome:'Perfil de teste · Conselho Fiscal (secretaria)',cargo:'Secretária do Conselho Fiscal',setor:'conselho_fiscal'},
 {id:'secretaria',nome:'Perfil de teste · Secretaria',cargo:'Secretaria',setor:'secretaria'},
 {id:'comunicacao',nome:'Perfil de teste · Comunicação',cargo:'Comunicação Social',setor:'comunicacao'},
 {id:'fass',nome:'Perfil de teste · FASS',cargo:'FASS',setor:'fass'},
 {id:'consultivo',nome:'Perfil de teste · Conselho Consultivo',cargo:'Conselho Consultivo',setor:'conselho_consultivo'},
 {id:'regionais',nome:'Perfil de teste · Regionais',cargo:'Coordenadoria Regional',setor:'regionais'},
 {id:'recursos',nome:'Perfil de teste · Conselho de Recursos',cargo:'Conselho de Recursos',setor:'conselho_recursos'},
];
export const PERFIS_TESTE:UsuarioEquipe[]=PERFIS.map(p=>({...p,id:'sim-'+p.id,cpf:'',admin:false,ativo:true,permissoes:{},criado_em:'2026-01-01T00:00:00Z'}));
/** A simulação só existe no desenvolvimento e nas prévias (VITE_SIMULACAO=1 no netlify.toml). Em produção o endereço ?simular= não faz nada. */
export const TEM_SIMULACAO=import.meta.env.DEV||import.meta.env.VITE_SIMULACAO==='1';
const chave=TEM_SIMULACAO?new URLSearchParams(window.location.search).get('simular'):null;
export const PERFIL_TESTE=PERFIS_TESTE.find(p=>p.id===chave);
/** ?simular=associado abre a Área do Associado com um sócio fictício. */
export const SIMULA_ASSOCIADO=chave==='associado';
export const SIMULACAO=!!PERFIL_TESTE||SIMULA_ASSOCIADO;
export const urlTesteAssociado='/?simular=associado#/associado';
export const urlTeste=(id:string)=>id==='associado'?urlTesteAssociado:'/?simular='+encodeURIComponent(id)+'#/painel/pastas';
export const usuarioTeste=(u:UsuarioEquipe)=>TEM_SIMULACAO?PERFIS_TESTE.find(p=>p.setor===u.setor):undefined;
