import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Campo } from './ui';
import { erroFuncao } from '../lib/auth';
import { errMsg, maskCpf, onlyDigits, senhaBoa, validCpf } from '../lib/format';
import { supabase } from '../lib/store';

/** Primeiro acesso ou nova senha: CPF + código individual enviado pela secretaria + senha escolhida pela pessoa. */
export function PrimeiroAcesso({ cpfInicial = '', onVoltar }: { cpfInicial?: string; onVoltar: () => void }) {
  const [cpf, setCpf] = useState(cpfInicial);
  const [codigo, setCodigo] = useState('');
  const [nova, setNova] = useState('');
  const [confirma, setConfirma] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const [pronto, setPronto] = useState(false);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!validCpf(onlyDigits(cpf))) return setErro('Confira o CPF.');
    if (codigo.length !== 8) return setErro('O código tem 8 letras e números.');
    if (!senhaBoa(nova)) return setErro('Use pelo menos 8 caracteres, com letras e números.');
    if (nova !== confirma) return setErro('As duas senhas não são iguais.');
    setErro('');
    setBusy(true);
    try {
      const { data, error } = await supabase!.functions.invoke('ativar-associado', { body: { acao: 'usar_codigo', cpf: onlyDigits(cpf), codigo, novaSenha: nova } });
      if (error || !data?.ok) throw new Error(await erroFuncao(error, 'Não foi possível concluir. Fale com a secretaria.'));
      setPronto(true);
    } catch (err) {
      setErro(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  if (pronto) return <div className="grade"><h2 style={{ fontSize: 26, fontWeight: 900, margin: 0 }}>Senha criada</h2><p role="status" style={{ margin: 0 }}>Agora entre com seu CPF e a senha que você escolheu.</p><button type="button" className="btn primario grande" onClick={onVoltar}>Entrar</button></div>;
  return (
    <form onSubmit={enviar}>
      <button type="button" className="btn link" disabled={busy} onClick={onVoltar} style={{ justifySelf: 'start' }}><ArrowLeft size={16} /> Voltar ao login</button>
      <h2 style={{ fontSize: 26, fontWeight: 900, margin: 0 }}>Primeiro acesso ou nova senha</h2>
      <p className="muted" style={{ margin: 0 }}>Use o código que a secretaria enviou só para você.</p>
      <Campo label="CPF"><input value={maskCpf(cpf)} disabled={busy} onChange={(e) => setCpf(e.target.value)} inputMode="numeric" autoComplete="username" required /></Campo>
      <Campo label="Código de acesso"><input value={codigo} disabled={busy} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} required /></Campo>
      <Campo label="Nova senha" dica="Pelo menos 8 caracteres, com letras e números"><input type="password" value={nova} disabled={busy} onChange={(e) => setNova(e.target.value)} autoComplete="new-password" maxLength={72} required /></Campo>
      <Campo label="Repita a nova senha"><input type="password" value={confirma} disabled={busy} onChange={(e) => setConfirma(e.target.value)} autoComplete="new-password" maxLength={72} required /></Campo>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <button className="btn primario grande" disabled={busy}>{busy ? 'Salvando…' : 'Criar minha senha'}</button>
      <p className="muted peq-txt" style={{ margin: 0 }}>O código vale 7 dias e uma única vez. Depois de 5 erros ele trava e é preciso pedir outro.</p>
    </form>
  );
}
