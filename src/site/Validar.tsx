// Página aberta pelo QR Code do cartão. O parceiro vê, ao vivo, se a pessoa é sócia ativa.
import { useEffect, useState } from 'react';
import { CheckCircle2, UserRound, XCircle } from 'lucide-react';
import { BRASAO, ORG } from '../lib/config';
import { DEMO, list, supabase } from '../lib/store';
import type { Associado } from '../lib/types';

interface Resultado {
  nome: string;
  nome_guerra?: string;
  graduacao?: string;
  corporacao?: string;
  unidade?: string;
  numero_carteirinha?: string;
  foto?: string;
  ativo: boolean;
}

export async function consultarCartao(token: string): Promise<Resultado | null> {
  if (DEMO) {
    const a = (await list<Associado>('associados')).find((x) => x.token_carteirinha === token || x.id === token);
    return a ? { ...a, ativo: a.situacao === 'ativo' } : null;
  }
  const { data, error } = await supabase!.rpc('validar_carteirinha', { codigo: token });
  if (error) throw error;
  return (data as Resultado) ?? null;
}

export function ValidarCartao({ token }: { token: string }) {
  const [r, setR] = useState<Resultado | null>(null);
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'erro'>('carregando');
  const [agora, setAgora] = useState(new Date());
  useEffect(() => {
    consultarCartao(token)
      .then((x) => {
        setR(x);
        setEstado('ok');
      })
      .catch(() => setEstado('erro'));
  }, [token]);
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const hora = agora.toLocaleString('pt-BR', { timeZone: 'America/Campo_Grande', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <div className="verif">
      <div className="verif-card">
        <div className="verif-topo">
          <img src={BRASAO} alt="Brasão ASPRA-MS" />
          <span>
            <b>Verificação de Sócio</b>
            <small>{ORG.sigla} · {ORG.lema}</small>
          </span>
        </div>
        {estado === 'carregando' ? (
          <div className="verif-status" style={{ background: 'var(--verde-escuro)' }}><p>Consultando o quadro de sócios…</p></div>
        ) : estado === 'erro' ? (
          <div className="verif-status nao"><h1>Sem conexão</h1><p>Não foi possível consultar agora. Tente de novo.</p></div>
        ) : !r ? (
          <div className="verif-status nao">
            <div className="ic"><XCircle size={40} /></div>
            <h1>QR Code inválido</h1>
            <p>Cartão não encontrado ou substituído por um novo.</p>
          </div>
        ) : (
          <>
            <div className={'verif-status ' + (r.ativo ? 'ok' : 'nao')}>
              <div className="ic">{r.ativo ? <CheckCircle2 size={42} /> : <XCircle size={42} />}</div>
              <h1>{r.ativo ? 'SÓCIO ATIVO' : 'NÃO ATIVO'}</h1>
              <p>{r.ativo ? 'Pode conceder os descontos de parceiro.' : 'Benefícios suspensos. Oriente a procurar a ASPRA-MS.'}</p>
            </div>
            <div className="verif-pessoa">
              {r.foto ? <img src={r.foto} alt={'Foto de ' + r.nome} /> : <div className="sem-foto" style={{ display: 'grid', placeItems: 'center' }}><UserRound size={40} color="#9aa7a0" /></div>}
              <div>
                <b>{r.nome}</b>
                <div className="muted peq-txt" style={{ marginTop: 6 }}>
                  {[r.graduacao, r.nome_guerra].filter(Boolean).join(' ')}
                  {r.corporacao && <><br />{r.corporacao}{r.unidade ? ' · ' + r.unidade : ''}</>}
                  {r.numero_carteirinha && <><br />Sócio nº {r.numero_carteirinha}</>}
                </div>
              </div>
            </div>
          </>
        )}
        <div className="verif-relogio"><i /> Consulta ao vivo · {hora}</div>
        <div className="verif-aviso">
          Confira se a foto é da pessoa e se o relógio acima está andando: <b>print ou foto desta tela não valem</b>. O cartão vale enquanto esta
          verificação indicar sócio ativo. Dúvidas: WhatsApp {ORG.telefone}.
        </div>
      </div>
    </div>
  );
}
