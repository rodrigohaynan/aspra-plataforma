# Plataforma ASPRA-MS — CRM da diretoria + site do associado

Site novo da ASPRA-MS e painel de gestão em um só sistema, com **login único por CPF e senha**.
O sistema reconhece se a pessoa é associada ou da equipe (e de qual setor) e mostra só o que ela precisa.
O jurídico continua no sistema próprio (`aspra-juridico`); o site e o painel apenas apontam para ele.

Mesma base do jurídico: **React + Vite + TypeScript + Supabase**, publicado no **Netlify**.

## O que já está pronto (etapa 1)

**Site (associado e público)**
- Início, A ASPRA, Benefícios, Parceiros, Notícias por categoria, Agenda e Contato, no visual da ASPRA (verde, dourado, brasão com contorno branco e “ASPRA somos todos nós”).
- Notícia com botões de compartilhar (WhatsApp, Facebook, copiar link).
- **Filiação online em 4 passos**, com foto do documento pelo celular e escolha Econsig/Pix/boleto.
- **Cartão de Sócio virtual** no layout oficial (frente e verso): o associado envia a foto, posiciona e aproxima; o cartão pode ser virado, mostrado em tela cheia no parceiro, baixado e compartilhado.
- **QR Code ligado ao quadro de sócios**: o parceiro lê e vê, ao vivo, “SÓCIO ATIVO” ou “NÃO ATIVO”, com foto e relógio andando (print não vale). O cartão vale enquanto o QR indicar sócio ativo. O QR usa um código aleatório; em Associados → cartão, “Reemitir QR Code” invalida cartões antigos.
- Botão “Entrar” com Sou associado / Equipe ASPRA / Jurídico; WhatsApp flutuante; instala como app (PWA).

**Painel (diretoria e setores)**
- Visão geral: ativos, inadimplentes, filiações pendentes, aniversariantes, agenda do dia, contratos e ofícios com prazo.
- **Associados**: cadastro único com dependentes, busca por nome/CPF/matrícula/batalhão, carteirinha, exportar Excel.
- **Importar planilhas** (prioridade nº 1): lê sócios + desconto em folha + Pix/boleto, junta pelo CPF, aponta repetidos, divergências, sem CPF, quem paga sem ser sócio e quem é sócio sem pagar. Botão “Testar com planilhas de exemplo”.
- **Filiações do site**: aprovar (vira associado e abre o WhatsApp com boas-vindas) ou recusar.
- **Notícias e redes**: escreve uma vez, publica no site e gera a **arte no padrão do Instagram da ASPRA** (feed 4:5, quadrado e story) + legenda pronta com hashtags. No celular, “Compartilhar” abre Instagram/WhatsApp com a imagem.
- **Agendas** (diretoria, secretaria, jurídico, eventos) com pauta e ata; marcar “aparece no site”.
- **Ofícios** com número automático (149/2026, 150/2026…), timbre e impressão em PDF, prazo de resposta.
- **Parceiros** com vigência e alerta 60/30/15 dias; vitrine no site e no app.
- **Mensagens prontas** (aniversário, cobrança, boas-vindas) abrindo o WhatsApp da ASPRA, sem custo de disparo; avisos para a Área do Associado.
- **Usuários e acessos**: 9 setores, edita/consulta por módulo, administrador, registro de quem fez o quê.

**Próximas etapas:** Financeiro (importação do arquivo Econsig, baixa de Pix/boleto, conciliação e “Fechar o mês”), relatórios, migração das notícias do site atual, agendamento com o jurídico pelo app.

## Rodar

```bash
npm install
npm run dev
```

Sem variáveis do Supabase o sistema abre em **modo demonstração** (dados fictícios no navegador).
Contas de exemplo aparecem na tela de login; senha `aspra2026`.

## Banco em produção

Projeto Supabase **aspra-plataforma** (organização ASPRA, região São Paulo), separado do jurídico.
Migrações 0001 a 0004 já aplicadas; função `gerenciar-acesso` publicada; 345 associados copiados do jurídico
(sem CPF/telefone, a completar pela importação das planilhas, que reconhece esses cadastros pelo nome).

## Ligar o Supabase (instalação do zero)

1. No projeto Supabase da ASPRA (organização asprams1@gmail.com, região São Paulo), abra o SQL Editor e rode os arquivos de `supabase/migrations/` em ordem (0001 a 0004).
   Pode ser o mesmo projeto do jurídico (as tabelas têm nomes próprios) ou um projeto novo.
2. Publique a função de acessos: `supabase functions deploy gerenciar-acesso`.
3. Crie o primeiro administrador seguindo o bloco comentado no final da migração.
4. Em Authentication, **desligue o cadastro público** (sign-up). Os logins são criados pelo painel.
5. Copie `.env.example` para `.env.local` (ou cadastre no Netlify) com a URL e a chave **pública** do projeto.

O login usa um e-mail técnico `CPF@login.asprams.com.br`; o e-mail real fica no cadastro. As fotos de identidade das filiações vão para um bucket **privado** e abrem só por link temporário.

## Publicar no Netlify e no domínio

Crie um site novo ligado a este repositório (o `netlify.toml` já está pronto), cadastre as variáveis e aponte `www.asprams.com.br` para ele.
As rotas usam `#/` (ex.: `asprams.com.br/#/noticias`), então funcionam em qualquer hospedagem.

## Estrutura

```
src/
├── lib/        config (dados da ASPRA), store (Supabase ou demonstração), auth (login e permissões),
│               social (gerador das artes), seed (exemplos), format, router, types
├── site/       páginas públicas, filiação e Área do Associado
├── crm/        telas do painel
└── components/ login e componentes de interface
supabase/
├── migrations/0001_plataforma.sql   tabelas, RLS por setor, buckets, numeração de ofícios, auditoria
└── functions/gerenciar-acesso       cria/atualiza logins por CPF
```
