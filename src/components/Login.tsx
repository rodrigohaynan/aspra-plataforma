import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Campo } from './ui';
import { EsqueciSenha } from './Senha';
import { PrimeiroAcesso } from './PrimeiroAcesso';
import { BRASAO_GRANDE, ORG } from '../lib/config';
import { entrar, SENHA_DEMO } from '../lib/auth';
import { errMsg, maskCpf } from '../lib/format';
import { go, href, irAoTopo } from '../lib/router';
import { DEMO } from '../lib/store';
import { CONTAS_DEMO } from '../lib/seed';

export function Login({ destino }: { destino: 'painel' | 'associado' }) {
  const [ativacao, setAtivacao] = useState(false);
  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const [lembrar, setLembrar] = useState(true);
  const [verSenha, setVerSenha] = useState(false);
  const [esqueci, setEsqueci] = useState(false);
  const campoSenha = useRef<HTMLInputElement>(null);
  // entrou: o painel ou a Área do Associado começa do topo, mesmo com a tela de login rolada pelo teclado
  useLayoutEffect(() => irAoTopo, []);
  // no celular, mantém o campo visível acima do teclado
  const aoFocar = (e: React.FocusEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  };
  const enviar = async (e?: React.FormEvent, c = cpf, s = senha) => {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setErro('');
    try {
      const sessao = await entrar(c, s);
      // na Área do Associado o endereço já é o certo: mantém o ?ir=, que abre o que a pessoa veio pedir
      if (destino === 'painel') go(sessao.tipo === 'equipe' ? '/painel' : '/associado');
    } catch (err) {
      setErro(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-tela">
      <div className="login-lado">
        <div className="login-lado-conteudo">
          <img src={BRASAO_GRANDE} alt="Brasão ASPRA-MS" />
          <div>
            <h1>{destino === 'painel' ? 'Painel de gestão' : 'Área do Associado'}</h1>
            <p className="login-lado-texto" style={{ color: '#cfe3d6' }}>Um só login para associados e equipe: CPF e senha.</p>
            <p className="slogan">{ORG.slogan.toUpperCase()}.</p>
          </div>
        </div>
      </div>
      <div className="login-form">
        {ativacao ? <PrimeiroAcesso cpfInicial={cpf} onVoltar={()=>{setAtivacao(false);setSenha('');setVerSenha(false);setErro('');}} /> : <form onSubmit={enviar}>
          <a className="btn link" href={href('/')} style={{ justifySelf: 'start' }}>
            <ArrowLeft size={16} /> Voltar ao site
          </a>
          <h2 style={{ fontSize: 26, fontWeight: 900, margin: 0 }}>Entrar</h2>
          <p className="muted login-explica" style={{ margin: 0 }}>
            O sistema reconhece pelo CPF se você é associado ou da equipe, e mostra só o que você precisa.
          </p>
          <Campo label="CPF">
            <input
              value={maskCpf(cpf)}
              onChange={(e) => setCpf(e.target.value)}
              onFocus={aoFocar}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !senha) {
                  e.preventDefault();
                  campoSenha.current?.focus();
                }
              }}
              inputMode="numeric"
              pattern="[0-9.\-]*"
              enterKeyHint="next"
              autoComplete="username"
              placeholder="000.000.000-00"
              required
            />
          </Campo>
          <Campo label="Senha">
            <span className="senha-caixa">
              <input
                ref={campoSenha}
                type={verSenha ? 'text' : 'password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                onFocus={aoFocar}
                enterKeyHint="go"
                autoComplete="current-password"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                required
              />
              <button
                type="button"
                className="senha-olho"
                onClick={() => setVerSenha((v) => !v)}
                aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'}
                aria-pressed={verSenha}
                title={verSenha ? 'Esconder senha' : 'Mostrar senha'}
              >
                {verSenha ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </span>
          </Campo>
          <label className="check">
            <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} /> Lembrar neste aparelho
          </label>
          {erro && <div className="erro">{erro}</div>}
          <button className="btn primario grande" disabled={busy}>
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
          <button type="button" className="btn link esqueci-link" onClick={() => setEsqueci(true)}>
            Esqueci minha senha
          </button>
          {!DEMO?<><button type="button" className="btn link esqueci-link" disabled={busy} onClick={()=>{setErro('');setAtivacao(true);}}>Primeiro acesso ou nova senha</button><p className="muted peq-txt" style={{margin:0}}>Tenha em mãos o código enviado pela secretaria. Não recebeu? Fale pelo WhatsApp {ORG.telefone}.</p></>:<p className="muted peq-txt" style={{margin:0}}>Primeiro acesso da equipe? Fale com a secretaria pelo WhatsApp {ORG.telefone}.</p>}
          {DEMO && (
            <div className="contas-demo">
              <b>Demonstração: entre com uma conta de exemplo</b>
              {CONTAS_DEMO.map((c) => (
                <button
                  type="button"
                  key={c.cpf}
                  onClick={() => {
                    setCpf(c.cpf);
                    setSenha(SENHA_DEMO);
                    enviar(undefined, c.cpf, SENHA_DEMO);
                  }}
                >
                  <b>{c.rotulo}</b> · CPF {maskCpf(c.cpf)}
                </button>
              ))}
              <small>Senha de todas: {SENHA_DEMO}</small>
            </div>
          )}
        </form>}
        {esqueci && <EsqueciSenha cpfInicial={cpf} onClose={() => setEsqueci(false)} />}
      </div>
    </div>
  );
}
