# Ativação de associados

A senha inicial é um código de entrada no fluxo, não uma credencial Auth. Configurar em Edge Functions > Secrets: RESEND_API_KEY e ASPRA_EMAIL_REMETENTE (remetente de domínio verificado no Resend). Opcional: ASPRA_ATIVACAO_HMAC (segredo aleatório). A função é pública apenas para iniciar e confirmar desafio; RPCs são restritas a service_role. Não altere senhas existentes. Testar com cadastro de teste e e-mail autorizado antes de divulgar. Não adicionar chaves ao repositório.
