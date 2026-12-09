import { useState } from 'react';
import { Camera, CheckCircle2, CreditCard, Landmark, QrCode } from 'lucide-react';
import { Campo } from '../components/ui';
import { ORG } from '../lib/config';
import { compressImage, errMsg, maskCpf, maskPhone, onlyDigits, validCpf } from '../lib/format';
import { href } from '../lib/router';
import { insertPublic, uploadImagem } from '../lib/store';
import type { Filiacao, FormaPagamento } from '../lib/types';
import { PaginaTopo } from './Layout';

const PASSOS = ['Seus dados', 'Dados funcionais', 'Contato e documento', 'Pagamento'];
export const GRADUACOES = ['Sd', 'Sd Temp', 'Cb', '3º Sgt', '2º Sgt', '1º Sgt', 'Sgt', 'ST', 'Aluno Sd', 'Aluno Cb', 'Aluno Sgt', '2º Ten', '1º Ten', 'Cap', 'Maj', 'Ten Cel', 'Cel'];

type F = Omit<Filiacao, 'id' | 'criado_em' | 'status'>;
const VAZIO: F = {
  nome: '',
  cpf: '',
  nascimento: '',
  corporacao: 'PMMS',
  graduacao: 'Sd',
  matricula: '',
  unidade: '',
  situacao_funcional: 'ativa',
  telefone: '',
  email: '',
  cidade: 'Campo Grande',
  endereco: '',
  forma_pagamento: 'econsig',
  aceite_estatuto: false,
};

export function FiliacaoPage() {
  const [passo, setPasso] = useState(0);
  const [f, setF] = useState<F>(VAZIO);
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const up = (p: Partial<F>) => setF((x) => ({ ...x, ...p }));

  const validar = () => {
    if (passo === 0) {
      if (f.nome.trim().split(/\s+/).length < 2) return 'Informe o nome completo.';
      if (!validCpf(f.cpf)) return 'CPF inválido.';
      if (!f.nascimento) return 'Informe a data de nascimento.';
    }
    if (passo === 1 && !f.matricula?.trim()) return 'Informe a matrícula.';
    if (passo === 2 && onlyDigits(f.telefone).length < 10) return 'Informe um WhatsApp válido com DDD.';
    if (passo === 3 && !f.aceite_estatuto) return 'É preciso aceitar o estatuto e a autorização de desconto.';
    return '';
  };
  const avancar = async () => {
    const e = validar();
    setErro(e);
    if (e) return;
    if (passo < 3) return setPasso(passo + 1);
    setBusy(true);
    try {
      const foto = f.documento_foto ? await uploadImagem(f.documento_foto, 'filiacoes', 'documentos') : undefined;
      await insertPublic('filiacoes', { ...f, cpf: onlyDigits(f.cpf), telefone: onlyDigits(f.telefone), documento_foto: foto, status: 'recebida' });
      setOk(true);
    } catch (err) {
      setErro(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PaginaTopo kicker="Associe-se" titulo="Filiação online em 4 passos" texto="Sem papel e sem sair de casa. A secretaria confere seus dados e confirma pelo WhatsApp." />
      <section className="secao">
        <div className="cont" style={{ maxWidth: 760 }}>
          <div className="painel-form">
            {ok ? (
              <div className="sucesso">
                <span className="ic"><CheckCircle2 size={40} /></span>
                <h2 style={{ fontWeight: 900 }}>Pedido de filiação enviado!</h2>
                <p className="muted" style={{ maxWidth: 480 }}>
                  Obrigado, {f.nome.split(' ')[0]}. A secretaria da ASPRA-MS vai conferir seus dados e confirmar pelo
                  WhatsApp {f.telefone}. Depois da aprovação, entre na Área do Associado com seu CPF para ver a carteirinha digital.
                </p>
                <div className="linha" style={{ justifyContent: 'center' }}>
                  <a className="btn primario" href={href('/')}>Voltar ao início</a>
                  <a className="btn" href={`https://wa.me/${ORG.whatsapp}`} target="_blank" rel="noreferrer">Falar no WhatsApp</a>
                </div>
              </div>
            ) : (
              <>
                <div className="passos">
                  {PASSOS.map((p, i) => (
                    <div key={p} className={'passo' + (i < passo ? ' feito' : i === passo ? ' atual' : '')}>
                      <span>{i < passo ? '✓' : i + 1}</span>
                      {p}
                    </div>
                  ))}
                </div>
                <div className="grade">
                  {passo === 0 && (
                    <>
                      <Campo label="Nome completo"><input value={f.nome} onChange={(e) => up({ nome: e.target.value })} autoComplete="name" /></Campo>
                      <div className="grade g2">
                        <Campo label="CPF"><input value={maskCpf(f.cpf)} onChange={(e) => up({ cpf: e.target.value })} inputMode="numeric" /></Campo>
                        <Campo label="Data de nascimento"><input type="date" value={f.nascimento} onChange={(e) => up({ nascimento: e.target.value })} /></Campo>
                      </div>
                    </>
                  )}
                  {passo === 1 && (
                    <>
                      <div className="grade g2">
                        <Campo label="Corporação">
                          <select value={f.corporacao} onChange={(e) => up({ corporacao: e.target.value as F['corporacao'] })}>
                            <option value="PMMS">Polícia Militar (PMMS)</option>
                            <option value="CBMMS">Corpo de Bombeiros Militar (CBMMS)</option>
                          </select>
                        </Campo>
                        <Campo label="Graduação">
                          <select value={f.graduacao} onChange={(e) => up({ graduacao: e.target.value })}>
                            {GRADUACOES.map((g) => <option key={g}>{g}</option>)}
                          </select>
                        </Campo>
                        <Campo label="Matrícula"><input value={f.matricula} onChange={(e) => up({ matricula: e.target.value })} inputMode="numeric" /></Campo>
                        <Campo label="Unidade / batalhão"><input value={f.unidade} onChange={(e) => up({ unidade: e.target.value })} placeholder="Ex.: 1º BPM, 2º GBM" /></Campo>
                      </div>
                      <Campo label="Situação funcional">
                        <select value={f.situacao_funcional} onChange={(e) => up({ situacao_funcional: e.target.value })}>
                          <option value="ativa">Ativa</option>
                          <option value="reserva">Reserva remunerada</option>
                          <option value="reformado">Reformado</option>
                          <option value="pensionista">Pensionista</option>
                        </select>
                      </Campo>
                    </>
                  )}
                  {passo === 2 && (
                    <>
                      <div className="grade g2">
                        <Campo label="WhatsApp"><input value={maskPhone(f.telefone)} onChange={(e) => up({ telefone: e.target.value })} inputMode="tel" /></Campo>
                        <Campo label="E-mail (opcional)"><input type="email" value={f.email} onChange={(e) => up({ email: e.target.value })} /></Campo>
                        <Campo label="Cidade"><input value={f.cidade} onChange={(e) => up({ cidade: e.target.value })} /></Campo>
                        <Campo label="Endereço"><input value={f.endereco} onChange={(e) => up({ endereco: e.target.value })} /></Campo>
                      </div>
                      <label className="upload">
                        {f.documento_foto ? (
                          <img src={f.documento_foto} alt="Documento enviado" style={{ maxHeight: 180, borderRadius: 10 }} />
                        ) : (
                          <Camera size={30} className="muted" />
                        )}
                        <b>{f.documento_foto ? 'Trocar foto' : 'Foto da identidade funcional'}</b>
                        <small className="muted">Tire uma foto pelo celular ou envie um arquivo (opcional agora, a secretaria pode pedir depois)</small>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          hidden
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) up({ documento_foto: await compressImage(file, 1400) });
                          }}
                        />
                      </label>
                    </>
                  )}
                  {passo === 3 && (
                    <>
                      <b>Como prefere pagar a mensalidade?</b>
                      {(
                        [
                          ['econsig', <Landmark key="i" />, 'Desconto em folha (Econsig)', 'Mais prático: desconta direto no contracheque.'],
                          ['pix', <QrCode key="i" />, 'Pix mensal', 'Você recebe o lembrete com a chave todo mês.'],
                          ['boleto', <CreditCard key="i" />, 'Boleto', 'Enviado por WhatsApp ou e-mail.'],
                        ] as [FormaPagamento, React.ReactNode, string, string][]
                      ).map(([v, ic, t, d]) => (
                        <button type="button" key={v} className={'opcao-pag' + (f.forma_pagamento === v ? ' sel' : '')} onClick={() => up({ forma_pagamento: v })}>
                          <span style={{ color: 'var(--verde)' }}>{ic}</span>
                          <span>
                            <b>{t}</b>
                            <br />
                            <small className="muted">{d}</small>
                          </span>
                        </button>
                      ))}
                      <label className="check">
                        <input type="checkbox" checked={f.aceite_estatuto} onChange={(e) => up({ aceite_estatuto: e.target.checked })} />
                        <span>
                          Declaro que as informações são verdadeiras, concordo com o Estatuto Social da ASPRA-MS e autorizo o
                          tratamento dos meus dados para fins associativos (LGPD){f.forma_pagamento === 'econsig' ? ' e o desconto da mensalidade em folha' : ''}.
                        </span>
                      </label>
                    </>
                  )}
                  {erro && <div className="erro">{erro}</div>}
                  <div className="linha entre" style={{ marginTop: 6 }}>
                    <button className="btn" type="button" onClick={() => setPasso(Math.max(0, passo - 1))} disabled={passo === 0}>Voltar</button>
                    <button className="btn primario grande" type="button" onClick={avancar} disabled={busy}>
                      {passo < 3 ? 'Continuar' : busy ? 'Enviando…' : 'Enviar pedido de filiação'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
