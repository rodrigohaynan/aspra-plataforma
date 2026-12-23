# Primeiro acesso e nova senha

1. No painel, a Secretaria (associados) ou o administrador (equipe) toca em **Gerar código de acesso**. A função `gerenciar-acesso` devolve o código uma única vez.
2. A pessoa abre **Primeiro acesso ou nova senha**, informa CPF, código e a senha dela. Esta função confere e cria (ou atualiza) o login.

O código é individual, vale 7 dias, serve uma vez e trava após 5 erros. No banco fica só o hash (`aspra_privado.codigos_acesso`). Não há senha comum.
Publicar com `verify_jwt = false`. Secret opcional: `ASPRA_ATIVACAO_HMAC` (o mesmo nas duas funções).
O envio por e-mail (Resend) não é usado; as RPCs `ativacao_*` da versão anterior ficaram sem uso.
