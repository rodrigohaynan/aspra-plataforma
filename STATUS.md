# STATUS (atualizado em 21/12/2026)

## Em produção
- Site: aspra-plataforma.netlify.app (push na `main` publica). Domínio `www.asprams.com.br` ainda não apontado.
- Banco: Supabase `aspra-plataforma` (ref `hxvyrqbjjmtnruwbndvt`). ~345 associados importados do jurídico.
- Logins dos 9 diretores criados em 17/12/2026 (senha inicial com troca obrigatória). Envio dos acessos depende de autorização da diretoria.

## Funcionalidades prontas
**Site**: início com animações, A ASPRA, benefícios, parceiros (página própria `/parceiros/:id`), notícias por categoria (`/noticias/:slug` com prévia para redes), agenda, contato, filiação online em 4 passos, PWA, WhatsApp flutuante.
**Área do Associado**: cartão virtual frente/verso com foto ajustável, QR ao vivo, validação pelo parceiro, meus dados, dependentes, descontos em carrossel.
**Painel**: visão geral; tela Hoje; pastas por setor com competências estatutárias; associados (cartões no celular, Excel, maiúsculas); importar planilhas (junta por CPF) e complementar QDS; filiações do site; notícias + artes Instagram; agendas e agenda setorial/do Presidente; ofícios no timbrado oficial (PDF e .docx); parceiros com vigência; mensagens prontas com registro de envio; fale conosco; usuários e acessos com auditoria; "ver como" (admin).
**Financeiro**: gestão financeira, despesas e fornecedores (lança/aprova), relatórios contábeis, relatório mensal, delegação à Secretaria com aval do Presidente, Conselho Fiscal em leitura, bonificação por indicação.
**Secretaria/Adm.**: trâmites de inclusão e desfiliação, inclusão pela ficha (OCR local), aniversários com arte e WhatsApp Web, patrimônio (importar de planilha/Word/PDF, foto), alojamento, rol de mulheres (triagem, colaboradoras), aprovação de mídia.
**Prévia não contratada**: Futuras implantações (convites, captação, sorteios com Pix, álbuns).

## Migrações
- Todas em `supabase/migrations/` até `20261219220000_oficios_endereco_destinatario.sql`.
- **Não aplicar**: `20261212170000_implantacao_diretoria.sql` (só após contratação).
- Situação no Supabase **não conferida nesta revisão** (o conector do Supabase recusou a consulta). Conferir com `list_migrations` antes de criar novas.

## Pendências conhecidas
- `ativar-associado` (código por e-mail) depende de conta Resend e secrets; não ativado.
- Apontar o domínio `www.asprams.com.br` para o Netlify.
- Completar CPF/telefone dos associados vindos do jurídico (via importação de planilhas).
- Limpeza de 21/12 feita (duplicata do hero, cache tsbuildinfo, NUMEROS_SITE, SQL e zip antigos da pasta do projeto).
