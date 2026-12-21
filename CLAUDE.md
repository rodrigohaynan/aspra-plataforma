# Plataforma ASPRA-MS: instruções permanentes

Site público + painel (CRM) + Área do Associado da ASPRA-MS. React 19 + Vite + TS, rotas por hash (`#/...`), Supabase, Netlify (push na `main` publica).

## Onde ler antes de trabalhar (não varrer o repositório)
- `STATUS.md`: o que está pronto, pendências e migrações. Ler primeiro.
- `ARCHITECTURE.md`: mapa de pastas, rotas, tabelas e integrações. Ir direto ao arquivo da tarefa.
- `PROJECT.md` (regras de negócio), `ROADMAP.md` (próximos passos), `CHANGELOG.md` (histórico).
- **Não ler**: `node_modules/`, `dist/`, `package-lock.json`, `tsconfig.tsbuildinfo`, `public/tesseract/`, `public/artes-parceiros/` (baixadas no build), `netlify/generated/`, imagens/fontes/`.docx` de `public/`, `supabase/migrations/` antigas (ler só a migração da tabela envolvida, via `grep`).
- `src/styles.css` (~1.700 linhas) e `src/lib/seed.ts` (dados de demonstração): usar `grep`, nunca ler inteiros.

## Forma de trabalhar
- Contexto enxuto: abrir só os arquivos da tarefa; alterações pontuais com Edit; não reescrever arquivos inteiros nem colar código completo na resposta.
- Respostas curtas, em português, sem repetir o que já foi dito.
- Ao terminar uma mudança relevante: atualizar `STATUS.md` e `CHANGELOG.md` (e `ARCHITECTURE.md`/`PROJECT.md` se mudar estrutura ou regra).
- Antes de excluir qualquer arquivo, listar os candidatos e esperar autorização do Rodrigo.
- Preservar funcionalidades, integrações, dados e regras de segurança (RLS, chave pública apenas no front, nunca `service_role` no repositório).

## Identidade visual (não mudar)
- Verde `#06401f` (e tons próximos), dourado e o **brasão oficial** (`public/brand/brasao-contorno-*.png`, contorno branco fino).
- Nome por extenso: "Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul". Lema: **União e Justiça**.

## Movimento no site público (GSAP + ScrollTrigger)
- Só em `src/site/animacoes.ts`, ligado no `SiteLayout`. **Não** animar painel, Área do Associado nem login.
- Estado inicial aplicado pelo GSAP (nunca esconder conteúdo só com CSS). Respeitar `prefers-reduced-motion`; mais curto em `max-width: 640px`; hover só com mouse.
- A faixa de números com brasão e lema foi removida a pedido; não recolocar sem pedido.

## Regras gerais
- Nada pago sem autorização do Rodrigo. Usar o mínimo do Supabase (cache em `store.ts`, imagens reduzidas, sem consultas desnecessárias).
- Imagens WebP/JPEG reduzidas; `loading="lazy"` fora do topo.
- Testar em 1440px e 390px, sem erros no console, antes de publicar. `npm run build` precisa passar.
- Antes de mudanças grandes, criar branch de backup (ex.: `backup-antes-x`).
- Migrações novas em `supabase/migrations/` precisam ser aplicadas no Supabase. `20261212170000_implantacao_diretoria.sql` **não aplicar** até a contratação.
- Commits com autor `rodrigohaynan <rodrigo_haynan@hotmail.com>`.
