import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Campo } from './ui';
import { PrimeiroAcesso } from './PrimeiroAcesso';
import { BRASAO_GRANDE, ORG } from '../lib/config';
import { entrar, SENHA_DEMO } from '../lib/auth';
import { errMsg, maskCpf } from '../lib/format';
import { go, href } from '../lib/router';
import { DEMO } from '../lib/store';
import { CONTAS_DEMO } from '../lib/seed';

export function Login({ destino }: { destino: 'painel' | 'associado' }) {
  const [ativacao,setAtivacao]=useState(false);
  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const [lembrar, setLembrar] = useState(true);
  const enviar = async (e?: React.FormEvent, c = cpf, s = senha) => {
    e?.preventDefault();
    setBusy(true);
    setErro('');
    try {
      const sessao = await entrar(c, s);
      go(sessao.tipo === 'equipe' && destino === 'painel' ? '/painel' : '/associado');
    } catch (err) {
      if(!DEMO&&destino==='associado'&&s==='asprams123'){setAtivacao(true);setErro('');}else setErro(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-tela">
      <div className="login-lado">
        <div>
          <img src={BRASAO_GRANDE} alt="Brasão ASPRA-MS" />
          <h1>{destino === 'painel' ? 'Painel de gestão' : 'Área do Associado'}</h1>
          <p style={{ color: '#cfe3d6' }}>Um só login para associados e equipe: CPF e senha.</p>
          <p className="slogan">{ORG.slogan.toUpperCase()}.</p>
        </div>
      </div>
      <div className="login-form">
        {ativacao ? <PrimeiroAcesso cpfInicial={cpf} senhaInicial={senha==='asprams123'?senha:''} onVoltar={()=>{setAtivacao(false);setSenha('');setErro('');}}/> : <form onSubmit={enviar}>
          <a className="btn link" href={href('/')} style={{ justifySelf: 'start' }}>
            <ArrowLeft size={16} /> Voltar ao site
          </a>
          <h2 style={{ fontSize: 26, fontWeight: 900, margin: 0 }}>Entrar</h2>
          <p className="muted" style={{ margin: 0 }}>
            O sistema reconhece pelo CPF se você é associado ou da equipe, e mostra só o que você precisa.
          </p>
          <Campo label="CPF">
            <input value={maskCpf(cpf)} onChange={(e) => setCpf(e.target.value)} inputMode="numeric" autoComplete="username" required />
          </Campo>
          <Campo label="Senha">
            <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
          </Campo>
          <label className="check">
            <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} /> Lembrar neste aparelho
          </label>
          {erro && <div className="erro">{erro}</div>}
          <button className="btn primario grande" disabled={busy}>
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
          <p className="muted peq-txt" style={{ margin: 0 }}>
            Esqueceu a senha? Fale com a secretaria pelo WhatsApp {ORG.telefone}.
          </p>
          {!DEMO&&destino==='associado'&&<button type="button" className="btn" onClick={()=>{setAtivacao(true);setErro('');}}>Primeiro acesso · Ativar minha conta</button>}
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
      </div>
    </div>
  );
}
