import { ArrowRight, Bell, Gavel, LayoutDashboard, LogOut, MessageCircle } from 'lucide-react';
import { Login } from '../components/Login';
import { Situacao } from '../components/ui';
import { CartaoVirtual } from '../components/CartaoSocio';
import { sair, useSessao } from '../lib/auth';
import { JURIDICO_URL, ORG } from '../lib/config';
import { fmtDate, fmtMoney } from '../lib/format';
import { href } from '../lib/router';
import { useTable } from '../lib/store';
import type { Associado, Aviso, Parceiro } from '../lib/types';
import { ParceiroCard } from './Paginas';
import { PaginaTopo } from './Layout';

export function AreaAssociado() {
  const { sessao, pronto } = useSessao();
  const { rows: avisos, loading: carregandoAvisos, error: erroAvisos } = useTable<Aviso>('avisos');
  const { rows: parceiros } = useTable<Parceiro>('parceiros');
  const { rows: associados } = useTable<Associado>('associados');
  if (!pronto) return null;
  if (!sessao) return <Login destino="associado" />;
  // Quem é da equipe e também é sócio (mesmo CPF) vê o próprio cartão aqui.
  const a =
    sessao.tipo === 'associado'
      ? associados.find((x) => x.id === sessao.associado.id) ?? sessao.associado
      : associados.find((x) => x.cpf && x.cpf === sessao.usuario.cpf);
  if (!a) {
    if (associados.length || sessao.tipo === 'associado') window.location.hash = '/painel';
    return null;
  }
  const avisosRecentes = avisos.filter((v) => v.publico === 'associados').slice(0, 5);
  return (
    <>
      <PaginaTopo kicker="Área do Associado" titulo={`Olá, ${a.nome_guerra || a.nome.split(' ')[0]}!`} texto="Sua carteirinha, avisos e benefícios em um só lugar." />
      <section className="secao area-associado-secao">
        <div className="cont area-associado-grid">
          <div className="grade area-associado-coluna">
            <CartaoVirtual a={a} />
            <p className="muted peq-txt" style={{ margin: 0 }}>Apresente o verso do cartão nos parceiros. O cartão vale enquanto o QR Code indicar <b>sócio ativo</b>.</p>
            <div className="bloco">
              <h2>Minha situação</h2>
              <div className="lista-simples">
                <div><span className="muted" style={{ width: 118, flexShrink: 0 }}>Situação</span> <Situacao s={a.situacao} /></div>
                <div><span className="muted" style={{ width: 118, flexShrink: 0 }}>Pagamento</span> <b>{a.forma_pagamento === 'econsig' ? 'Desconto em folha' : a.forma_pagamento?.toUpperCase()}</b></div>
                <div><span className="muted" style={{ width: 118, flexShrink: 0 }}>Mensalidade</span> <b>{fmtMoney(a.mensalidade)}</b></div>
                <div><span className="muted" style={{ width: 118, flexShrink: 0 }}>Associado desde</span> <b>{fmtDate(a.filiado_em)}</b></div>
                <div><span className="muted" style={{ width: 118, flexShrink: 0 }}>Dependentes</span> <b>{a.dependentes?.length ? a.dependentes.map((d) => d.nome).join(', ') : 'Nenhum'}</b></div>
              </div>
            </div>
            <div className="bloco area-associado-avisos">
              <h2><Bell size={18} aria-hidden="true" /> Avisos</h2>
              <div className="lista-simples">
                {avisosRecentes.map((v) => (
                  <div key={v.id} style={{ display: 'block' }}>
                    <b>{v.titulo}</b> <span className="data">· {fmtDate(v.criado_em)}</span>
                    <p className="peq-txt" style={{ margin: '4px 0 0' }}>{v.texto}</p>
                  </div>
                ))}
              </div>
              {!avisosRecentes.length && <p className="muted peq-txt" role="status">{carregandoAvisos ? 'Carregando avisos…' : erroAvisos ? 'Não foi possível carregar os avisos.' : 'Nenhum aviso no momento.'}</p>}
            </div>
            <div className="linha area-associado-acoes">
              {sessao.tipo === 'equipe' && <a className="btn" href={href('/painel')}><LayoutDashboard size={16} /> Meu painel de gestão</a>}
              <a className="btn primario" href={JURIDICO_URL} target="_blank" rel="noreferrer"><Gavel size={16} /> Jurídico</a>
              <a className="btn" href={`https://wa.me/${ORG.whatsapp}?text=${encodeURIComponent(`Olá! Sou ${a.nome}, associado(a) da ASPRA-MS.`)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Falar com a secretaria</a>
              <button className="btn perigo" onClick={() => sair()}><LogOut size={16} /> Sair</button>
            </div>
          </div>
          <div className="grade area-associado-coluna area-associado-beneficios">
            <div className="area-associado-beneficios-topo">
              <h2>Seus descontos</h2>
              <a className="btn peq" href={href('/parceiros')} aria-label="Ver todos os parceiros">Ver todos <ArrowRight size={15} aria-hidden="true" /></a>
            </div>
            <div className="grade area-associado-parceiros">
              {parceiros.filter((p) => p.ativo).slice(0, 4).map((p) => <ParceiroCard key={p.id} p={p} />)}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

