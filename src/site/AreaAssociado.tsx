import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Bell, Gavel, LogOut, MessageCircle } from 'lucide-react';
import { Login } from '../components/Login';
import { Situacao } from '../components/ui';
import { sair, useSessao } from '../lib/auth';
import { BRASAO, JURIDICO_URL, ORG, SITE_URL } from '../lib/config';
import { fmtDate, fmtMoney, maskCpf } from '../lib/format';
import { DEMO, list, supabase, useTable } from '../lib/store';
import type { Associado, Aviso, Parceiro } from '../lib/types';
import { ParceiroCard } from './Paginas';
import { PaginaTopo } from './Layout';

export function Carteirinha({ a }: { a: Associado }) {
  const [qr, setQr] = useState('');
  useEffect(() => {
    QRCode.toDataURL(`${SITE_URL}#/validar/${a.numero_carteirinha ?? a.id}`, { margin: 0, width: 220, color: { dark: '#042a14' } }).then(setQr);
  }, [a]);
  return (
    <div className="carteirinha">
      <div className="topo">
        <img src={BRASAO} alt="" />
        <span>
          <b>ASPRA-MS</b>
          <small>Carteira do Associado · {ORG.lema}</small>
        </span>
      </div>
      <div className="meio">
        <div>
          <small style={{ color: '#cfe3d6', fontSize: 11 }}>
            {a.graduacao} · {a.corporacao} · {a.unidade}
          </small>
          <div className="nome">{a.nome}</div>
          <div style={{ marginTop: 6 }}>
            <span className={'tag ' + (a.situacao === 'ativo' ? 'verde' : 'vermelho')}>{a.situacao === 'ativo' ? '● Em dia' : '● Pendente'}</span>
          </div>
        </div>
        {qr && <img className="qr" src={qr} alt="QR Code de validação" />}
      </div>
      <div className="base">
        <span>Nº {a.numero_carteirinha ?? '—'}</span>
        <span>CPF {maskCpf(a.cpf).replace(/^\d{3}\.\d{3}/, '***.***')}</span>
      </div>
    </div>
  );
}

export function AreaAssociado() {
  const { sessao, pronto } = useSessao();
  const { rows: avisos } = useTable<Aviso>('avisos');
  const { rows: parceiros } = useTable<Parceiro>('parceiros');
  const { rows: associados } = useTable<Associado>('associados');
  if (!pronto) return null;
  if (!sessao) return <Login destino="associado" />;
  if (sessao.tipo === 'equipe') {
    window.location.hash = '/painel';
    return null;
  }
  const a = associados.find((x) => x.id === sessao.associado.id) ?? sessao.associado;
  return (
    <>
      <PaginaTopo kicker="Área do Associado" titulo={`Olá, ${a.nome_guerra || a.nome.split(' ')[0]}!`} texto="Sua carteirinha, avisos e benefícios em um só lugar." />
      <section className="secao">
        <div className="cont grade g2" style={{ gap: 28, alignItems: 'start' }}>
          <div className="grade" style={{ gap: 18 }}>
            <Carteirinha a={a} />
            <div className="bloco">
              <h2>Minha situação</h2>
              <div className="lista-simples">
                <div><span className="muted" style={{ width: 150 }}>Situação</span> <Situacao s={a.situacao} /></div>
                <div><span className="muted" style={{ width: 150 }}>Pagamento</span> <b>{a.forma_pagamento === 'econsig' ? 'Desconto em folha' : a.forma_pagamento?.toUpperCase()}</b></div>
                <div><span className="muted" style={{ width: 150 }}>Mensalidade</span> <b>{fmtMoney(a.mensalidade)}</b></div>
                <div><span className="muted" style={{ width: 150 }}>Associado desde</span> <b>{fmtDate(a.filiado_em)}</b></div>
                <div><span className="muted" style={{ width: 150 }}>Dependentes</span> <b>{a.dependentes?.length ? a.dependentes.map((d) => d.nome).join(', ') : 'Nenhum'}</b></div>
              </div>
            </div>
            <div className="linha">
              <a className="btn primario" href={JURIDICO_URL} target="_blank" rel="noreferrer"><Gavel size={16} /> Jurídico</a>
              <a className="btn" href={`https://wa.me/${ORG.whatsapp}?text=${encodeURIComponent(`Olá! Sou ${a.nome}, associado(a) da ASPRA-MS.`)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Falar com a secretaria</a>
              <button className="btn perigo" onClick={() => sair()}><LogOut size={16} /> Sair</button>
            </div>
          </div>
          <div className="grade" style={{ gap: 18 }}>
            <div className="bloco">
              <h2><Bell size={16} style={{ verticalAlign: -2 }} /> Avisos</h2>
              <div className="lista-simples">
                {avisos.filter((v) => v.publico === 'associados').slice(0, 5).map((v) => (
                  <div key={v.id} style={{ display: 'block' }}>
                    <b>{v.titulo}</b> <span className="data">· {fmtDate(v.criado_em)}</span>
                    <p className="peq-txt" style={{ margin: '4px 0 0' }}>{v.texto}</p>
                  </div>
                ))}
              </div>
            </div>
            <h2 style={{ fontWeight: 900, margin: '6px 0 0' }}>Seus descontos</h2>
            <div className="grade g2">
              {parceiros.filter((p) => p.ativo).slice(0, 4).map((p) => <ParceiroCard key={p.id} p={p} />)}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** Página aberta pelo QR Code: o parceiro confere se o associado está em dia. */
export function ValidarCarteirinha({ numero }: { numero: string }) {
  const [a, setA] = useState<Pick<Associado, 'nome_guerra' | 'nome' | 'graduacao' | 'numero_carteirinha' | 'situacao'> | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      if (DEMO) {
        const rows = await list<Associado>('associados');
        setA(rows.find((x) => x.numero_carteirinha === numero || x.id === numero) ?? null);
      } else {
        const { data } = await supabase!.rpc('validar_carteirinha', { numero });
        setA(data ? { ...(data as Associado), nome: (data as Associado).nome_guerra ?? '' } : null);
      }
    })().finally(() => setLoading(false));
  }, [numero]);
  return (
    <section className="secao">
      <div className="cont" style={{ maxWidth: 520 }}>
        <div className="painel-form" style={{ textAlign: 'center' }}>
          <img src={BRASAO} alt="" style={{ width: 90, margin: '0 auto 10px' }} />
          <h2 style={{ fontWeight: 900 }}>Validação de carteirinha</h2>
          {loading ? <p>Consultando…</p> : a ? (
            <>
              <p style={{ fontSize: 18, margin: '6px 0' }}><b>{a.graduacao} {a.nome_guerra || a.nome.split(' ')[0]}</b></p>
              <p className="muted">Carteirinha nº {a.numero_carteirinha}</p>
              <span className={'tag ' + (a.situacao === 'ativo' ? 'verde' : 'vermelho')} style={{ fontSize: 15, padding: '8px 16px' }}>
                {a.situacao === 'ativo' ? '✔ Associado em dia' : '✖ Situação pendente'}
              </span>
            </>
          ) : <p className="erro">Carteirinha não encontrada.</p>}
        </div>
      </div>
    </section>
  );
}
