import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Camera, CheckCircle2, FileText, Plus, Trash2 } from 'lucide-react';
import { Campo } from '../components/ui';
import { ORG } from '../lib/config';
import { compressImage, errMsg, maskCpf, maskPhone, normalizarCelularAssociado, onlyDigits, validCpf } from '../lib/format';
import { href } from '../lib/router';
import { insertPublic, uploadImagem, uploadPdfFiliacao } from '../lib/store';
import type { Dependente, Filiacao } from '../lib/types';
import { PaginaTopo } from './Layout';

const PASSOS = ['Dados pessoais', 'Dados funcionais', 'Contato e dependentes', 'Termo e assinatura'];
export const GRADUACOES = ['Sd', 'Sd Temp', 'Cb', '3º Sgt', '2º Sgt', '1º Sgt', 'Sgt', 'ST', 'Aluno Sd', 'Aluno Cb', 'Aluno Sgt', '2º Ten', '1º Ten', 'Cap', 'Maj', 'Ten Cel', 'Cel'];
const TERMO = "Ao Presidente da ASPRA-MS: Eu, abaixo qualificado, requeiro minha inclusão e a dos dependentes informados no quadro de sócios da Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul – ASPRA-MS. Comprometo-me a cumprir as normas estatutárias e regimentais, sob pena das sanções nelas previstas. Autorizo o desconto em minha folha de pagamento dos valores referentes à mensalidade, nos termos das normas estatutárias, e autorizo a associação a representar-me judicial e extrajudicialmente nas causas de interesse individual e coletivo, observados os requisitos legais aplicáveis. Declaro que sou o próprio requerente e que as informações fornecidas são verdadeiras. Estou ciente de que os dados, o documento funcional e a assinatura serão tratados para análise, formalização e gestão da filiação e que o pedido depende de conferência e aprovação da ASPRA-MS.";
const LGPD = 'Proteção de dados (Lei 13.709/2018 – LGPD): autorizo o tratamento dos meus dados pessoais e dos meus dependentes pela ASPRA-MS para a filiação, a gestão do quadro social, a cobrança da mensalidade, a representação e a concessão de benefícios e convênios, com compartilhamento apenas com o órgão consignante e os parceiros necessários a esses fins. Posso pedir acesso, correção ou eliminação dos dados, nos limites legais, pelos canais da associação.';
const IMAGEM = 'Direito de imagem: autorizo, de forma gratuita, o uso da minha imagem e voz em fotos e vídeos de eventos e ações da ASPRA-MS, no site, redes sociais e materiais institucionais, sem fins comerciais, podendo revogar a qualquer momento.';
type F = Omit<Filiacao, 'id' | 'criado_em' | 'status'>;
const VAZIO: F = {
  nome: '', cpf: '', rg: '', nascimento: '', estado_civil: '', escolaridade: '', area_formacao: '',
  corporacao: 'PMMS', graduacao: 'Sd', matricula: '', nome_guerra: '', unidade: '', situacao_funcional: 'ativa',
  telefone: '', email: '', cidade: '', endereco: '', numero_endereco: '', bairro: '', cep: '', uf: '', complemento: '',
  telefone_alternativo: '', dependentes: [], forma_pagamento: 'econsig', aceite_estatuto: false, aceite_lgpd: false, autoriza_imagem: null, indicado_por: '',
};

function Assinatura({ onChange }: { onChange: (valor: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const distancia = useRef(0);
  const ultimo = useRef({ x: 0, y: 0 });
  const limpar = () => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#142b20';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    distancia.current = 0;
    pointer.current = null;
    onChange('');
  };
  useEffect(() => { limpar(); }, []);
  const ponto = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * c.width / r.width, y: (e.clientY - r.top) * c.height / r.height };
  };
  return <div className="grade filiacao-assinatura">
    <canvas ref={canvas} width={900} height={320} aria-label="Área para desenhar a assinatura com o dedo ou mouse"
      onPointerDown={(e) => {
        if (pointer.current !== null || e.button !== 0) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        ultimo.current = ponto(e);
      }}
      onPointerMove={(e) => {
        if (pointer.current !== e.pointerId) return;
        const p = ponto(e), u = ultimo.current, ctx = e.currentTarget.getContext('2d');
        if (!ctx) return;
        ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        distancia.current += Math.hypot(p.x-u.x,p.y-u.y); ultimo.current = p;
      }}
      onPointerUp={(e) => {
        if (pointer.current !== e.pointerId) return;
        pointer.current = null;
        onChange(distancia.current >= 30 ? e.currentTarget.toDataURL('image/jpeg', 0.92) : '');
      }}
      onPointerCancel={() => { pointer.current = null; }}
    />
    <div className="linha entre"><small className="muted">Assine dentro do quadro usando o dedo ou mouse.</small><button type="button" className="btn" onClick={limpar}>Limpar assinatura</button></div>
  </div>;
}

export function FiliacaoPage() {
  // rolagem suave até o formulário (respeita quem prefere menos movimento)
  useEffect(() => {
    const t = window.setTimeout(() => document.querySelector('.filiacao-secao')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 80);
    return () => window.clearTimeout(t);
  }, []);
  const [passo, setPasso] = useState(0);
  const [f, setF] = useState<F>(VAZIO);
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [pdf, setPdf] = useState<File | null>(null);
  const [erroDocumento, setErroDocumento] = useState('');
  const [protocolo, setProtocolo] = useState('');
  const [assinatura, setAssinatura] = useState('');
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [avisoCep, setAvisoCep] = useState('');
  const [retryCep, setRetryCep] = useState(0);
  // etapa nova (ou pedido enviado) começa do alto da ficha: o botão "Continuar" fica no fim da anterior
  const etapa = protocolo ? 'fim' : passo;
  const etapaAnterior = useRef<number | string>(etapa);
  useEffect(() => {
    if (etapaAnterior.current === etapa) return;
    etapaAnterior.current = etapa;
    document.querySelector('.filiacao-secao')?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }, [etapa]);
  const cep = onlyDigits(f.cep ?? '');
  useEffect(() => {
    if (cep.length !== 8) { setBuscandoCep(false); setAvisoCep(''); return; }
    const controller = new AbortController();
    let ativo = true;
    setBuscandoCep(true);
    setAvisoCep('');
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: controller.signal, referrerPolicy: 'no-referrer' })
      .then(async resposta => {
        if (!resposta.ok) throw new Error('Consulta indisponível');
        return resposta.json();
      })
      .then(d => {
        if (!ativo) return;
        if (d.erro || onlyDigits(String(d.cep ?? '')) !== cep) {
          setAvisoCep('CEP não encontrado. Confira o número ou preencha o endereço manualmente.');
          return;
        }
        const rua = String(d.logradouro ?? '');
        const bairro = String(d.bairro ?? '');
        const cidade = String(d.localidade ?? '');
        const uf = String(d.uf ?? '');
        setF(x => onlyDigits(x.cep ?? '') === cep ? { ...x, endereco: rua, bairro, cidade, uf } : x);
        setAvisoCep(rua && bairro && cidade && uf ? 'Endereço localizado! Confira os dados e informe o número e complemento.' : 'CEP localizado. Complete os campos que não vieram na consulta.');
      })
      .catch(() => { if (ativo) setAvisoCep('Não foi possível consultar o CEP. Tente novamente ou preencha manualmente.'); })
      .finally(() => { window.clearTimeout(timeout); if (ativo) setBuscandoCep(false); });
    return () => { ativo = false; window.clearTimeout(timeout); controller.abort(); };
  }, [cep, retryCep]);
  const alterarCep = (valor: string) => {
    const novo = onlyDigits(valor).slice(0,8);
    if (novo === cep) return;
    setBuscandoCep(novo.length === 8);
    setAvisoCep('');
    setF(x => ({ ...x, cep: novo, endereco: '', bairro: '', cidade: '', uf: '', numero_endereco: '', complemento: '' }));
  };
  const up = (p: Partial<F>) => setF((x) => ({ ...x, ...p }));
  const carregarDocumento = async (arquivos: File[], verso = false) => {
    if (!arquivos.length || lendo || busy) return;
    setLendo(true);
    setErroDocumento('');
    try {
      const pdfs = arquivos.filter(a => a.type === 'application/pdf' || /\.pdf$/i.test(a.name));
      if (pdfs.length) {
        if (verso || arquivos.length !== 1) throw new Error('Selecione um único PDF ou até duas imagens.');
        const arquivo = pdfs[0];
        if (arquivo.size > 5 * 1024 * 1024) throw new Error('O PDF deve ter até 5 MB.');
        if (await arquivo.slice(0, 5).text() !== '%PDF-') throw new Error('Arquivo PDF inválido.');
        setPdf(arquivo);
        up({ documento_foto: undefined, documento_verso: undefined });
      } else {
        if (arquivos.length > (verso ? 1 : 2)) throw new Error('Selecione até duas imagens: frente e verso.');
        if (arquivos.some(a => !['image/jpeg','image/png','image/webp'].includes(a.type))) throw new Error('Selecione imagens JPG, PNG ou WEBP.');
        const imagens = await Promise.all(arquivos.map(a => compressImage(a, 1600, 0.9)));
        if (imagens.some(a => a.length * 0.75 > 5 * 1024 * 1024)) throw new Error('Cada imagem deve ter até 5 MB após a compressão.');
        setPdf(null);
        if (verso) up({ documento_verso: imagens[0] });
        else up({ documento_foto: imagens[0], documento_verso: imagens[1] ?? f.documento_verso });
      }
    } catch (err) { setErroDocumento(errMsg(err)); }
    finally { setLendo(false); }
  };
  const deps = f.dependentes ?? [];
  const depUp = (i: number, p: Partial<Dependente>) => up({dependentes: deps.map((d,j) => i===j ? {...d,...p} : d)});
  const validar = (etapa: number) => {
    if (etapa === 0) {
      if (f.nome.trim().split(/\s+/).length < 2) return 'Informe o nome completo.';
      if (!validCpf(f.cpf)) return 'CPF inválido.';
      if (!f.rg?.trim()) return 'Informe o RG.';
      if (!f.nascimento || f.nascimento > new Date().toISOString().slice(0,10)) return 'Informe uma data de nascimento válida.';
      if (!f.estado_civil) return 'Informe o estado civil.';
    }
    if (etapa === 1) {
      if (!f.matricula?.trim()) return 'Informe a matrícula.';
      if (!f.nome_guerra?.trim()) return 'Informe o nome de guerra.';
      if (!f.unidade?.trim()) return 'Informe a lotação ou unidade.';
    }
    if (etapa === 2) {
      if (!/^[1-9]\d9\d{8}$/.test(normalizarCelularAssociado(f.telefone))) return 'Informe um WhatsApp válido. Confira o DDD e o número.';
      if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return 'Informe um e-mail válido.';
      if (!f.cidade?.trim() || !f.endereco?.trim() || !f.numero_endereco?.trim() || !f.bairro?.trim() || !/^[A-Z]{2}$/.test(f.uf ?? '') || onlyDigits(f.cep ?? '').length !== 8) return 'Preencha o endereço completo e o CEP.';
      if (deps.some(d => !d.nome.trim() || !d.parentesco.trim())) return 'Preencha o nome e parentesco dos dependentes ou remova o campo vazio.';
    }
    if (etapa === 3 && (!f.aceite_estatuto || !f.aceite_lgpd || !assinatura)) return 'Confirme o termo, a proteção de dados (LGPD) e desenhe sua assinatura.';
    if (etapa === 3 && f.autoriza_imagem == null) return 'Informe se autoriza ou não o uso da sua imagem.';
    return '';
  };
  const avancar = async () => {
    if (busy || lendo || buscandoCep) return;
    const e = passo < 3 ? validar(passo) : [0,1,2,3].map(validar).find(Boolean) || '';
    setErro(e);
    if (e) return;
    if (passo < 3) { setPasso(passo+1); return; }
    setBusy(true);
    try {
      const foto = pdf ? await uploadPdfFiliacao(pdf) : f.documento_foto ? await uploadImagem(f.documento_foto, 'filiacoes', 'documentos') : undefined;
      const verso = !pdf && f.documento_verso ? await uploadImagem(f.documento_verso, 'filiacoes', 'documentos') : undefined;
      const ass = await uploadImagem(assinatura, 'filiacoes', 'documentos');
      const base = {
        ...f, nome: f.nome.trim(), cpf: onlyDigits(f.cpf), telefone: normalizarCelularAssociado(f.telefone), cep: onlyDigits(f.cep ?? ''),
        documento_foto: foto, documento_verso: verso, assinatura_foto: ass, indicado_por: f.indicado_por?.trim() || null,
        forma_pagamento: 'econsig' as const, status: 'recebida' as const,
      };
      let id: string;
      try {
        id = await insertPublic('filiacoes', { ...base, termo_versao: 'aspra-filiacao-v2', termo_texto: [TERMO, LGPD, f.autoriza_imagem ? IMAGEM : 'Direito de imagem: não autorizo o uso da minha imagem em materiais da ASPRA-MS.'].join(' ') });
      } catch (e) {
        // Banco ainda sem a versão 2 do termo: envia no formato anterior para não perder o pedido.
        if (!/aceite_lgpd|autoriza_imagem|indicado_por|row-level|violates|schema cache/i.test(errMsg(e))) throw e;
        const { aceite_lgpd: _l, autoriza_imagem: _i, indicado_por: _p, ...v1 } = base;
        id = await insertPublic('filiacoes', { ...v1, termo_versao: 'aspra-filiacao-v1', termo_texto: TERMO });
      }
      setProtocolo(id);
    } catch (err) { setErro(errMsg(err)); }
    finally { setBusy(false); }
  };

  return <>
    <PaginaTopo kicker="Associe-se" titulo="Ficha de inclusão no quadro de sócios" texto="Preencha seus dados e assine o pedido. Se desejar, anexe a identidade funcional. A secretaria fará a conferência antes da aprovação." />
    <section className="secao filiacao-secao">
      <div className="cont" style={{maxWidth:760}}>
        <div className="painel-form">
          {protocolo ? <div className="sucesso">
            <span className="ic"><CheckCircle2 size={40}/></span><h2>Pedido de filiação recebido!</h2>
            <p className="muted">Obrigado, {f.nome.split(' ')[0]}. Seu pedido ainda não significa filiação aprovada. A secretaria entrará em contato para conferir sua identidade e confirmar a inclusão.</p>
            <small className="muted">Protocolo: <b style={{overflowWrap:'anywhere'}}>{protocolo}</b></small>
            <div className="linha" style={{justifyContent:'center'}}><a className="btn primario" href={href('/')}>Voltar ao início</a><a className="btn" href={`https://wa.me/${ORG.whatsapp}`} target="_blank" rel="noreferrer">Falar no WhatsApp</a></div>
          </div> : <>
            <div className="passos">{PASSOS.map((p,i)=><div key={p} className={'passo'+(i<passo?' feito':i===passo?' atual':'')}><span>{i<passo?'✓':i+1}</span>{p}</div>)}</div>
            <fieldset disabled={busy || lendo} className="grade filiacao-campos">
              {passo===0 && <>
                <Campo label="Nome completo *"><input value={f.nome} onChange={e=>up({nome:e.target.value})} autoComplete="name"/></Campo>
                <div className="grade g2">
                  <Campo label="CPF *"><input value={maskCpf(f.cpf)} onChange={e=>up({cpf:e.target.value})} inputMode="numeric"/></Campo>
                  <Campo label="RG *"><input value={f.rg} onChange={e=>up({rg:e.target.value})}/></Campo>
                  <Campo label="Data de nascimento *"><input type="date" value={f.nascimento} onChange={e=>up({nascimento:e.target.value})}/></Campo>
                  <Campo label="Gênero (opcional)" dica="Informação declarada pela pessoa."><select value={f.genero??''} onChange={e=>up({genero:(e.target.value||null) as Filiacao['genero']})}><option value="">Não cadastrado</option><option value="mulher">Mulher</option><option value="homem">Homem</option><option value="outro">Outro</option><option value="nao_informado">Prefiro não informar</option></select></Campo>
                  <Campo label="Estado civil *"><select value={f.estado_civil} onChange={e=>up({estado_civil:e.target.value})}><option value="">Selecione</option>{['Solteiro(a)','Casado(a)','União estável','Divorciado(a)','Separado(a)','Viúvo(a)'].map(v=><option key={v}>{v}</option>)}</select></Campo>
                  <Campo label="Escolaridade"><select value={f.escolaridade} onChange={e=>up({escolaridade:e.target.value})}><option value="">Selecione (opcional)</option>{['Fundamental','Médio','Superior incompleto','Superior completo','Pós-graduação','Mestrado','Doutorado'].map(v=><option key={v}>{v}</option>)}</select></Campo>
                  <Campo label="Área de formação"><input value={f.area_formacao} onChange={e=>up({area_formacao:e.target.value})}/></Campo>
                </div>
              </>}
              {passo===1 && <>
                <div className="grade g2">
                  <Campo label="Corporação *"><select value={f.corporacao} onChange={e=>up({corporacao:e.target.value as F['corporacao']})}><option value="PMMS">Polícia Militar (PMMS)</option><option value="CBMMS">Corpo de Bombeiros Militar (CBMMS)</option></select></Campo>
                  <Campo label="Graduação *"><select value={f.graduacao} onChange={e=>up({graduacao:e.target.value})}>{GRADUACOES.map(g=><option key={g}>{g}</option>)}</select></Campo>
                  <Campo label="Matrícula (nova) *"><input value={f.matricula} onChange={e=>up({matricula:e.target.value})} inputMode="numeric"/></Campo>
                  <Campo label="Nome de guerra *"><input value={f.nome_guerra} onChange={e=>up({nome_guerra:e.target.value})}/></Campo>
                  <Campo label="Lotação / unidade *"><input value={f.unidade} onChange={e=>up({unidade:e.target.value})} placeholder="Ex.: 1º BPM"/></Campo>
                  <Campo label="Situação funcional"><select value={f.situacao_funcional} onChange={e=>up({situacao_funcional:e.target.value})}><option value="ativa">Ativa</option><option value="reserva">Reserva remunerada</option><option value="reformado">Reformado</option><option value="pensionista">Pensionista</option></select></Campo>
                </div>
              </>}
              {passo===2 && <>
                <div className="grade g2">
                  <Campo label="Celular / WhatsApp *" dica="Caso não informe DDD, será usado 67."><input value={maskPhone(f.telefone)} onChange={e=>up({telefone:e.target.value})} onBlur={()=>up({telefone:normalizarCelularAssociado(f.telefone)})} inputMode="tel" autoComplete="tel"/></Campo>
                  <Campo label="Telefone alternativo"><input value={maskPhone(f.telefone_alternativo ?? '')} onChange={e=>up({telefone_alternativo:e.target.value})} inputMode="tel"/></Campo>
                  <Campo label="E-mail"><input type="email" value={f.email} onChange={e=>up({email:e.target.value})} autoComplete="email"/></Campo>
                  <Campo label="CEP *" className="col2">
                    <input value={cep.length>5 ? cep.slice(0,5)+'-'+cep.slice(5) : cep} maxLength={9} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" onChange={e=>alterarCep(e.target.value)}/>
                    <small role="status" aria-live="polite">{buscandoCep?'Buscando endereço…':avisoCep || 'Digite os 8 números para localizar seu endereço automaticamente.'}</small>
                  </Campo>
                  {cep.length===8 && !buscandoCep && /Não foi possível|CEP não encontrado/.test(avisoCep) && <button type="button" className="btn col2" onClick={()=>{setBuscandoCep(true);setRetryCep(x=>x+1);}}>Consultar CEP novamente</button>}
                  <Campo label="Logradouro *" className="col2"><input value={f.endereco} disabled={buscandoCep} autoComplete="address-line1" onChange={e=>up({endereco:e.target.value})}/></Campo>
                  <Campo label="Número *"><input value={f.numero_endereco} onChange={e=>up({numero_endereco:e.target.value})} placeholder="Ex.: 100 ou s/n"/></Campo>
                  <Campo label="Complemento (opcional)"><input value={f.complemento} autoComplete="address-line2" onChange={e=>up({complemento:e.target.value})} placeholder="Ex.: apartamento, bloco, casa"/></Campo>
                  <Campo label="Bairro *"><input value={f.bairro} disabled={buscandoCep} onChange={e=>up({bairro:e.target.value})}/></Campo>
                  <Campo label="Cidade *"><input value={f.cidade} disabled={buscandoCep} autoComplete="address-level2" onChange={e=>up({cidade:e.target.value})}/></Campo>
                  <Campo label="UF *"><select value={f.uf} disabled={buscandoCep} autoComplete="address-level1" onChange={e=>up({uf:e.target.value})}><option value="">Selecione</option>{['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map(uf=><option key={uf}>{uf}</option>)}</select></Campo>
                </div>
                <div className="grade filiacao-dependentes"><b>Dependentes (opcional)</b><small className="muted">Informe os dependentes que deseja incluir, sujeitos às regras da associação.</small>
                  {deps.map((d,i)=><div key={i} className="bloco grade">
                    <Campo label={`Nome do dependente ${i+1}`}><input value={d.nome} onChange={e=>depUp(i,{nome:e.target.value})}/></Campo>
                    <Campo label="Parentesco"><input value={d.parentesco} onChange={e=>depUp(i,{parentesco:e.target.value})} placeholder="Ex.: filho(a), cônjuge"/></Campo>
                    <button className="btn" type="button" onClick={()=>up({dependentes:deps.filter((_,j)=>i!==j)})}><Trash2 size={15}/> Remover dependente</button>
                  </div>)}
                  <button className="btn" type="button" style={{justifySelf:'start'}} onClick={()=>up({dependentes:[...deps,{nome:'',parentesco:''}]})}><Plus size={16}/> Adicionar dependente</button>
                </div>
                <div className="grade filiacao-documentos">
                  <b>Identidade funcional (opcional)</b>
                  <small className="muted">Envie um PDF de até 5 MB ou até duas imagens (frente e verso). Você pode continuar sem anexar documentos.</small>
                  <label className="upload">
                    {pdf ? <FileText size={30}/> : f.documento_foto ? <img src={f.documento_foto} alt="Frente do documento"/> : <Camera size={30} className="muted"/>}
                    <b>{lendo ? 'Carregando…' : pdf ? pdf.name : f.documento_foto ? 'Trocar imagem da frente' : 'Anexar PDF ou imagem'}</b>
                    <small className="muted">PDF, JPG, PNG ou WEBP. Selecione até duas imagens de uma vez.</small>
                    <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp,.pdf" multiple hidden onChange={e=>{
                      const arquivos=Array.from(e.target.files??[]);e.target.value='';void carregarDocumento(arquivos);
                    }}/>
                  </label>
                  {(pdf || f.documento_foto) && <button className="btn" type="button" style={{justifySelf:'start'}} onClick={()=>{setPdf(null);up({documento_foto:undefined,documento_verso:undefined});setErroDocumento('');}}><Trash2 size={15}/> Remover documento</button>}
                  {!pdf && f.documento_foto && <>
                    <label className="upload">
                      {f.documento_verso ? <img src={f.documento_verso} alt="Verso do documento"/> : <Camera size={28} className="muted"/>}
                      <b>{f.documento_verso ? 'Trocar imagem do verso' : 'Adicionar verso (opcional)'}</b>
                      <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{
                        const arquivos=Array.from(e.target.files??[]);e.target.value='';void carregarDocumento(arquivos,true);
                      }}/>
                    </label>
                    {f.documento_verso && <button className="btn" type="button" style={{justifySelf:'start'}} onClick={()=>up({documento_verso:undefined})}><Trash2 size={15}/> Remover verso</button>}
                  </>}
                  {erroDocumento && <div className="erro" role="alert">{erroDocumento}</div>}
                  <small className="muted">Os anexos ficam em armazenamento privado, disponível somente à equipe autorizada. Se necessário, a secretaria solicitará o documento posteriormente.</small>
                </div>
              </>}
              {passo===3 && <>
                <div className="bloco filiacao-revisao"><b>Confira seus dados</b><p>{f.nome} · {maskCpf(f.cpf)}<br/>{f.corporacao} · {f.graduacao} · Matrícula {f.matricula}<br/>{maskPhone(f.telefone)}<br/>{[f.endereco,f.numero_endereco,f.complemento,f.bairro,[f.cidade,f.uf].filter(Boolean).join('/'),f.cep ? 'CEP '+f.cep : ''].filter(Boolean).join(', ')}<br/>{deps.length} dependente(s)<br/>{pdf ? 'Documento: PDF anexado' : f.documento_foto ? (f.documento_verso ? 'Documento: frente e verso anexados' : 'Documento: uma imagem anexada') : 'Documento funcional: não anexado (opcional)'}</p></div>
                <div className="bloco filiacao-termo"><h3>Requerimento de inclusão</h3><p>{TERMO}</p><p><b>Mensalidade:</b> desconto em folha via Econsig. Situações excepcionais serão analisadas pela Diretoria Financeira, mediante solicitação.</p></div>
                <label className="check"><input type="checkbox" checked={f.aceite_estatuto} onChange={e=>up({aceite_estatuto:e.target.checked})}/><span>Li o requerimento, confirmo que sou o próprio requerente e concordo com as declarações e autorizações acima.</span></label>
                <div className="bloco filiacao-termo"><h3>Proteção de dados (LGPD)</h3><p>{LGPD}</p></div>
                <label className="check"><input type="checkbox" checked={!!f.aceite_lgpd} onChange={e=>up({aceite_lgpd:e.target.checked})}/><span>Li e autorizo o tratamento dos meus dados conforme a LGPD. *</span></label>
                <div className="bloco filiacao-termo"><h3>Direito de imagem</h3><p>{IMAGEM}</p>
                  <div className="linha" style={{gap:16,flexWrap:'wrap'}}><label className="check"><input type="radio" name="imagem" checked={f.autoriza_imagem===true} onChange={()=>up({autoriza_imagem:true})}/><span>Autorizo</span></label><label className="check"><input type="radio" name="imagem" checked={f.autoriza_imagem===false} onChange={()=>up({autoriza_imagem:false})}/><span>Não autorizo</span></label></div>
                </div>
                <Campo label="Algum diretor indicou você? (opcional)"><input value={f.indicado_por ?? ''} onChange={e=>up({indicado_por:e.target.value})} placeholder="Nome do diretor"/></Campo>
                <b>Assinatura do requerente *</b><Assinatura onChange={setAssinatura}/>
                <small className="muted">A assinatura desenhada não comprova sozinha sua identidade. A ASPRA-MS confirmará sua identidade e o pedido antes de aprovar, podendo solicitar o documento funcional posteriormente.</small>
              </>}
              {erro&&<div className="erro" role="alert">{erro}</div>}
              <div className="linha entre" style={{marginTop:6}}>
                <button className="btn" type="button" disabled={passo===0||busy} onClick={()=>{setErro('');setAssinatura('');up({aceite_estatuto:false,aceite_lgpd:false});setPasso(Math.max(0,passo-1));}}>Voltar</button>
                <button className="btn primario grande" type="button" onClick={avancar} disabled={busy||lendo||buscandoCep}>{passo<3?'Continuar':busy?'Enviando…':'Assinar e enviar pedido'}</button>
              </div>
            </fieldset>
          </>}
        </div>
      </div>
    </section>
  </>;
}
