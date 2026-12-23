import { LigarAvisos } from '../components/AvisosCelular';
import { useEffect, useState } from 'react';
import { Sininho } from '../components/Sininho';
import { useAvisosAssociado, useAvisosEquipe, useSino } from '../lib/sininho';
import { ArrowRight, Bell, Gavel, KeyRound, LayoutDashboard, LogOut, MessageCircle } from 'lucide-react';
import { TrocarSenha } from '../components/Senha';
import { Abertura } from '../components/Abertura';
import { Login } from '../components/Login';
import { Situacao } from '../components/ui';
import { CartaoVirtual } from '../components/CartaoSocio';
import { sair, useSessao, type Sessao } from '../lib/auth';
import { ORG } from '../lib/config';
import { fmtDate } from '../lib/format';
import { href } from '../lib/router';
import { SIMULA_ASSOCIADO, PERFIS_TESTE, urlTeste } from '../lib/preview';
import { useTable } from '../lib/store';
import type { Associado, Aviso, Parceiro, UsuarioEquipe } from '../lib/types';
import { PaginaTopo } from './Layout';
import { CarrosselParceiros } from './Home';
import { MeusDependentes } from './MeusDependentes';
import { ServicosAssociado } from './ServicosAssociado';
import { MeusDados } from './MeusDados';

export function AreaAssociado() {
  const { sessao, pronto } = useSessao();
  if (!pronto) return <Abertura />;
  if (!sessao) return <Login destino="associado" />;
  if (sessao.trocarSenha) return <TrocarSenha obrigatoria onClose={() => {}} />;
  return <AreaDaPessoa sessao={sessao} />;
}

/** Só aparece depois da entrada: o visitante não lê estas tabelas, e a lista precisa vir já com o acesso da pessoa. */
function AreaDaPessoa({ sessao }: { sessao: Sessao }) {
  const [trocar, setTrocar] = useState(false);
  const { rows: avisos, loading: carregandoAvisos, error: erroAvisos } = useTable<Aviso>('avisos');
  const { rows: parceiros } = useTable<Parceiro>('parceiros');
  const { rows: associados, loading: carregandoCadastro } = useTable<Associado>('associados');
  // Quem é da equipe e também é sócio (mesmo CPF) vê o próprio cartão aqui.
  const a =
    sessao.tipo === 'associado'
      ? associados.find((x) => x.id === sessao.associado.id) ?? sessao.associado
      : associados.find((x) => x.cpf && x.cpf === sessao.usuario.cpf);
  // Equipe sem cadastro de sócio vai para o painel.
  const semCadastro = !a && !carregandoCadastro;
  useEffect(() => {
    if (semCadastro) window.location.hash = '/painel';
  }, [semCadastro]);
  if (!a) return <Abertura />;
  const avisosRecentes = avisos.filter((v) => v.publico === 'associados').slice(0, 5);
  return (
    <>
      {SIMULA_ASSOCIADO && (
        <div className="aviso-demo" style={{ margin: 0, borderRadius: 0, justifyContent: 'center' }}>
          <b>DEMONSTRAÇÃO · associado fictício.</b> <span className="so-desk">Nada aqui chega ao sistema real.</span>
          <select className="sim-perfil" aria-label="Trocar perfil de teste" value="associado" onChange={(e) => window.location.assign(urlTeste(e.target.value))}>
            <option value="associado">Associado</option>
            {PERFIS_TESTE.map((p) => <option key={p.id} value={p.id}>{p.cargo}{p.setores_adicionais?.includes('fass') ? ' + FASS' : ''}</option>)}
          </select>
          <a className="btn peq" href="/#/">Sair</a>
        </div>
      )}
      {trocar && <TrocarSenha onClose={() => setTrocar(false)} />}
      <div className="aa-topo"><PaginaTopo kicker="Área do Associado" titulo={`Olá, ${a.nome_guerra || a.nome.split(' ')[0]}!`} texto="Sua carteirinha, avisos e benefícios em um só lugar." /><div className="cont"><SininhoAssociado key={a.id} a={a} equipe={sessao.tipo === 'equipe' ? sessao.usuario : null} /></div></div>
      <section className="secao area-associado-secao">
        <div className="cont area-associado-grid">
          <div className="grade area-associado-coluna">
            <CartaoVirtual a={a} />
            <p className="muted peq-txt aa-dica" style={{ margin: 0 }}>No parceiro, abra o cartão em tela cheia: ele lê o QR Code. Vale enquanto indicar <b>sócio ativo</b>.</p>
          </div>
          <div className="grade area-associado-coluna area-associado-lado">
            <div className="bloco aa-situacao">
              <h2>Minha situação</h2>
              <div className="lista-simples">
                <div><span className="muted" style={{ width: 118, flexShrink: 0 }}>Situação</span> <Situacao s={a.situacao} /></div>

              </div>
            </div>

            <div className="bloco area-associado-avisos" id="aa-avisos">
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
              <LigarAvisos />
            </div>
            <div className="linha area-associado-acoes">
              {sessao.tipo === 'equipe' && <a className="btn" href={href('/painel')}><LayoutDashboard size={16} /> Meu painel de gestão</a>}
              <MeusDados key={'dados-'+a.id} a={a} botao />
              <MeusDependentes key={'dependentes-'+a.id} a={a} botao />
              <a className="btn primario" href={href('/associado?ir=juridico')}><Gavel size={16} /> Jurídico</a>
              <a className="btn" href={`https://wa.me/${ORG.whatsapp}?text=${encodeURIComponent(`Olá! Sou ${a.nome}, associado(a) da ASPRA-MS.`)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> <span className="so-desk">Falar com a secretaria</span><span className="so-mob">Secretaria</span></a>
              <button className="btn" onClick={() => setTrocar(true)}><KeyRound size={16} /> <span className="so-desk">Trocar minha senha</span><span className="so-mob">Trocar senha</span></button>
              <button className="btn perigo" onClick={() => sair()}><LogOut size={16} /> Sair</button>
            </div>
          </div>
        </div>
        <ServicosAssociado key={'servicos-' + a.id} a={a} />
        <div className="cont area-associado-descontos">
          <div className="area-associado-beneficios">
            <div className="area-associado-beneficios-topo">
              <h2>Seus descontos</h2>
              <a className="btn peq" href={href('/parceiros')} aria-label="Ver todos os parceiros">Ver todos <ArrowRight size={15} aria-hidden="true" /></a>
            </div>
            <div className="area-associado-parceiros">
              <CarrosselParceiros parceiros={parceiros.filter((p) => p.ativo)} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** Quem é da equipe abre o app por aqui, então vê também as pendências do painel. */
function SininhoAssociado({ a, equipe }: { a: Associado; equipe: UsuarioEquipe | null }) {
  const doPainel = useAvisosEquipe(equipe);
  const meus = useAvisosAssociado(a);
  return <Sininho sino={useSino(equipe?.id ?? a.id, [...doPainel, ...meus])} />;
}
