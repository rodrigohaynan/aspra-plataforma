// Recuperar senha (tela de login) e trocar a própria senha (já dentro do sistema).
// Os logins usam um e-mail técnico (CPF@login.asprams.com.br), então a recuperação
// passa pela secretaria: o pedido chega em "Fale conosco" e ela define uma senha
// provisória na ficha da pessoa; depois a própria pessoa troca por uma senha dela.
import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, MessageCircle } from 'lucide-react';
import { Campo, flash, Modal } from './ui';
import { ORG } from '../lib/config';
import { errMsg, maskCpf, maskPhone, onlyDigits, validCpf } from '../lib/format';
import { DEMO, insertPublic, supabase } from '../lib/store';
import { SENHA_INICIAL, sair, senhaPessoalCriada } from '../lib/auth';

export function EsqueciSenha({ cpfInicial, onClose }: { cpfInicial?: string; onClose: () => void }) {
  const [cpf, setCpf] = useState(cpfInicial ?? '');
  const [telefone, setTelefone] = useState('');
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const texto = `Olá, ASPRA-MS! Esqueci minha senha de acesso. Nome: ${nome || '—'} · CPF: ${maskCpf(cpf)}. Pode me enviar uma senha provisória?`;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!validCpf(cpf)) return setErro('Confira o CPF.');
    if (onlyDigits(telefone).length < 10) return setErro('Informe um WhatsApp com DDD para receber a senha provisória.');
    setBusy(true);
    setErro('');
    try {
      await insertPublic('contatos_site', {
        nome: nome.trim() || `CPF ${maskCpf(cpf)}`,
        telefone: onlyDigits(telefone),
        assunto: 'Recuperar senha',
        mensagem: `Pedido de nova senha pelo site. CPF ${maskCpf(cpf)}. Conferir o cadastro e definir uma senha provisória na ficha (Associados ou Usuários e acessos), depois avisar pelo WhatsApp informado.`,
        lida: false,
      });
      setEnviado(true);
    } catch (err) {
      setErro(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal titulo="Esqueci minha senha" onClose={onClose}>
      {enviado ? (
        <div className="sucesso" style={{ padding: 0 }}>
          <span className="ic"><CheckCircle2 size={34} /></span>
          <h3 style={{ margin: 0 }}>Pedido enviado à secretaria</h3>
          <p className="muted" style={{ margin: 0 }}>
            Por segurança, a secretaria confere o seu cadastro e envia uma <b>senha provisória</b> no WhatsApp {maskPhone(telefone)}.
            Depois de entrar, troque por uma senha sua em <b>Trocar minha senha</b>.
          </p>
          <a className="btn primario" href={`https://wa.me/${ORG.whatsapp}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
            <MessageCircle size={16} /> Agilizar pelo WhatsApp
          </a>
          <button className="btn link" onClick={onClose}>Voltar ao login</button>
        </div>
      ) : (
        <form className="grade" onSubmit={enviar}>
          <p className="muted" style={{ margin: 0 }}>
            Informe seu CPF e o WhatsApp onde quer receber a senha provisória. A secretaria confere seus dados antes de liberar.
          </p>
          <Campo label="CPF">
            <input value={maskCpf(cpf)} onChange={(e) => setCpf(e.target.value)} inputMode="numeric" autoComplete="username" placeholder="000.000.000-00" required />
          </Campo>
          <Campo label="Nome (opcional)">
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
          </Campo>
          <Campo label="WhatsApp">
            <input value={maskPhone(telefone)} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="(67) 99999-9999" required />
          </Campo>
          {erro && <div className="erro">{erro}</div>}
          <button className="btn primario grande" disabled={busy}><KeyRound size={16} /> {busy ? 'Enviando…' : 'Pedir nova senha'}</button>
        </form>
      )}
    </Modal>
  );
}

export function TrocarSenha({ onClose, obrigatoria = false }: { onClose: () => void; obrigatoria?: boolean }) {
  const [nova, setNova] = useState('');
  const [confirma, setConfirma] = useState('');
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (nova.length < 8) return setErro('Use pelo menos 8 caracteres.');
    if (nova !== confirma) return setErro('As duas senhas não são iguais.');
    if (nova === SENHA_INICIAL) return setErro('Crie uma senha diferente da senha inicial.');
    setBusy(true);
    setErro('');
    try {
      if (!DEMO) {
        const { error } = await supabase!.auth.updateUser(obrigatoria ? { password: nova, data: { trocar_senha: false } } : { password: nova });
        if (error) throw error;
      }
      flash(DEMO ? 'Na demonstração a senha não é alterada.' : obrigatoria ? 'Senha criada. Use-a nos próximos acessos.' : 'Senha alterada. Use a nova senha no próximo acesso.');
      if (obrigatoria) senhaPessoalCriada();
      onClose();
    } catch (err) {
      const m = errMsg(err);
      setErro(/different from the old/i.test(m) ? 'A nova senha precisa ser diferente da atual.' : /weak|short/i.test(m) ? 'Senha fraca: use letras e números, com pelo menos 8 caracteres.' : m);
    } finally {
      setBusy(false);
    }
  };
  const tipo = ver ? 'text' : 'password';
  return (
    <Modal titulo={obrigatoria ? 'Crie sua senha pessoal' : 'Trocar minha senha'} onClose={obrigatoria ? () => void sair() : onClose}>
      <form className="grade" onSubmit={salvar}>
        {obrigatoria && <p className="muted" style={{ margin: 0 }}>Este é seu primeiro acesso com a senha inicial. Para continuar, crie uma senha só sua. Ela vale para o painel e para a Área do Associado.</p>}
        <Campo label="Nova senha" dica="Pelo menos 8 caracteres, com letras e números">
          <span className="senha-caixa">
            <input type={tipo} value={nova} onChange={(e) => setNova(e.target.value)} autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} required />
            <button type="button" className="senha-olho" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Esconder senha' : 'Mostrar senha'} aria-pressed={ver}>
              {ver ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </span>
        </Campo>
        <Campo label="Repita a nova senha">
          <input type={tipo} value={confirma} onChange={(e) => setConfirma(e.target.value)} autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} required />
        </Campo>
        {erro && <div className="erro">{erro}</div>}
        <button className="btn primario grande" disabled={busy}><KeyRound size={16} /> {busy ? 'Salvando…' : 'Salvar nova senha'}</button>
      </form>
    </Modal>
  );
}
