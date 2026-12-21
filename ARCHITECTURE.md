# ARCHITECTURE

## Stack
React 19 + Vite 6 + TypeScript 5. Ícones `lucide-react`, animação `gsap` (só site), planilhas `xlsx`, PDF `pdfjs-dist`, OCR `tesseract.js`, QR `qrcode`. Sem router de terceiros: hash (`src/lib/router.ts`).

## Pastas (o que abrir para cada assunto)
```
src/App.tsx          roteamento: site | #/associado | #/validar/:token | #/painel/*
src/lib/             regras e dados, sem tela
  store.ts           acesso ao Supabase (list/save/remove/useTable, cache de leitura, uploads); modo demo
  auth.ts            login CPF, sessão, permissões por setor/módulo
  types.ts           tipos, SETORES e MODULOS
  config.ts          dados fixos da ASPRA (contatos, brasão)
  preview.ts         ?simular=<perfil>|associado: perfis fictícios, sem Supabase
  seed.ts            dados de demonstração (grande: usar grep)
  cartao.ts          desenho do cartão de sócio (canvas)
  social.ts          artes de notícia para Instagram
  arteAniversario.ts, aniversarios.ts, feriados.ts   aniversários
  financas.ts, mensalidade.ts, competencias (crm)   financeiro
  tramites.ts, fichaInclusao.ts   inclusão/desfiliação e leitura de ficha
  oficioDocx.ts, tratamento.ts    ofícios (.docx e pronomes de tratamento)
  parceirosArtes.ts  artes fixas dos parceiros
  verComo.ts         admin vendo como outro usuário
src/site/            páginas públicas, Filiacao, AreaAssociado, MeusDados, MeusDependentes, Validar, animacoes.ts
src/crm/             telas do painel (Layout = menu; Pastas = pasta do setor; Gestao = ofícios+parceiros;
                     Especializados = financeiro/agenda setorial/rol de mulheres; Implantacao = mídia + futuras)
src/components/      Login, PrimeiroAcesso, Senha, CartaoSocio, ui (componentes base)
src/styles.css       todo o CSS (grande: usar grep)
public/brand/        brasão, ícones PWA, fundo do cartão, timbrado (jpg + docx)
public/sw.js         service worker (cache do app e das imagens públicas do Storage)
scripts/             tarefas de build (abaixo)
netlify/functions/compartilhamento.mjs   prévia (Open Graph) de /noticias/:slug e /parceiros/:id
supabase/migrations/ esquema do banco (ordem cronológica)
supabase/functions/  gerenciar-acesso (cria logins), ativar-associado (código por e-mail, depende do Resend)
```

## Rotas do painel
`#/painel/<rota>`: associados, filiacoes, importar, oficios, mensagens, contatos, agenda, noticias, parceiros, usuarios (módulos com permissão) e pastas, minha-agenda, financeiro, despesas, aniversarios, tramites, aprovacoes, implantacao, mulheres (com checagem própria `veX(u)`). Mapa em `src/App.tsx` e menu em `src/crm/Layout.tsx`.

## Banco (Supabase `aspra-plataforma`, ref `hxvyrqbjjmtnruwbndvt`, sa-east-1)
Tabelas públicas: associados, usuarios_equipe, filiacoes, contatos_site, noticias, parceiros, eventos, agenda_setorial, oficios, modelos, mensagens_envios, avisos, auditoria, crm_operacoes, demandas_setoriais, despesas, fornecedores, financeiro_config, financeiro_lancamentos, financeiro_econsig, financeiro_relatorios, tramites, aprovacoes_midia, implantacao_itens, colaboradoras.
Schema `aspra_privado`: ativacao_associado, rol_mulheres_triagem.
RLS por setor em todas as tabelas; buckets `midia` (público) e `documentos` (privado, link temporário). Para achar a definição: `grep -l "<tabela>" supabase/migrations/*`.

## Build e publicação
- `prebuild`: `scripts/baixar-parceiros.mjs` (baixa artes para `public/artes-parceiros/`) e `scripts/copiar-ocr.mjs` (copia Tesseract para `public/tesseract/`).
- Netlify: `npm run build` → `scripts/preparar-compartilhamento.mjs` (gera `netlify/generated/`) → teste `scripts/compartilhamento.test.mjs`.
- Variáveis (Netlify): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (só chave pública), `VITE_JURIDICO_URL`, `VITE_SITE_URL`.
- Sem variáveis → modo demonstração (dados fictícios, senha `aspra2026`).

## Integrações
Supabase (Auth, Postgres, Storage, Edge Functions) · Netlify (hosting + function) · WhatsApp por link `wa.me` (sem API paga) · Econsig por arquivo/planilha (sem API) · Resend (só para `ativar-associado`, se configurado).
