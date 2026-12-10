import { Pencil } from 'lucide-react';
import type { Associado } from '../lib/types';
import { normName } from '../lib/format';

export function NomeConferencia({nome,existentes,pode,onEdit}:{nome:string;existentes:Associado[];pode:boolean;onEdit:(a:Associado)=>void}){
 const normalizado=normName(nome||'');
 const matches=normalizado?existentes.filter(a=>normName(a.nome)===normalizado):[];
 const a=matches.length===1?matches[0]:null;
 return <div className="importacao-nome">{a&&pode?<button type="button" className="importacao-editar" onClick={()=>onEdit(a)} title="Abrir cadastro existente para edição"><Pencil size={15}/><span>{nome}</span></button>:<b>{nome}</b>}
 {matches.length!==1&&<small className="muted">{matches.length===0?'Cadastro não localizado':'Mais de um cadastro: conferir manualmente'}</small>}
 {a&&pode&&<small className="muted">Editar cadastro</small>}</div>;
}
