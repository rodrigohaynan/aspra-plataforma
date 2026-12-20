# Plataforma ASPRA-MS: orientações para quem altera o código

Site público + painel de gestão (CRM) + Área do Associado da Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul.
React 19 + Vite + TypeScript, rotas por hash (`#/...`), Supabase (banco/arquivos) e Netlify (publicação automática a cada push na `main`).

## Identidade visual (não mudar)
- Verde institucional `#06401f` (e tons próximos), dourado/ouro e o **brasão oficial** (`public/brand/brasao-contorno-*.png`, com contorno branco fino).
- Nome por extenso: "Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul". Lema: **União e Justiça**.

## Movimento no site público (GSAP + ScrollTrigger, gratuito)
- Código em `src/site/animacoes.ts`, ligado só no `SiteLayout` (páginas públicas).
- **Não** animar o painel (`src/crm`), a Área do Associado, o login nem mexer em dados.
- Estado inicial das animações é aplicado pelo GSAP (nunca esconder conteúdo só com CSS): se o JS falhar, tudo continua visível.
- Respeitar `prefers-reduced-motion` (desliga tudo) e usar animações mais curtas no celular (`max-width: 640px`).
- Entradas em sequência: lista `ENTRADAS` em `animacoes.ts`. Hover leve só em dispositivos com mouse.
- A faixa de números com brasão e lema foi removida a pedido (achou com "cara de IA"); não recolocar sem pedido.
- Carteirinha girando: `src/site/CarteiraGirando.tsx` usa os mesmos desenhos de `src/lib/cartao.ts` com dados fictícios.

## Imagens dos parceiros
- `src/lib/parceirosArtes.ts` + `scripts/baixar-parceiros.mjs` (baixa no build) e arquivos fixos em `public/artes-parceiros/`.
- Prioridade: arte definida em `parceirosArtes.ts` > imagem do cadastro (painel ou antiga). Se a arte falhar ao carregar, usa a do cadastro. Para um parceiro usar a imagem do painel, tirar ele da lista `ARTES`.

## Regras gerais
- Não contratar nem instalar nada pago sem autorização do Rodrigo.
- Usar o mínimo do Supabase (cache de leitura em `store.ts`, imagens reduzidas, nada de consultas desnecessárias).
- Imagens: WebP/JPEG reduzidos e `loading="lazy"` fora do topo.
- Testar no desktop (1440px) e no celular (390px), sem erros no console, antes de publicar.
- Antes de mudanças grandes, criar branch de backup (ex.: `backup-antes-animacoes`).
- Migrações novas ficam em `supabase/migrations/` e precisam ser aplicadas no Supabase; `20261212170000_implantacao_diretoria.sql` é de **futuras implantações** (não aplicar até a contratação).
- Commits com autor `rodrigohaynan <rodrigo_haynan@hotmail.com>`.

## Inclusão, desfiliação e leitura de ficha
- Trâmites em `tramites` (`src/crm/Tramites.tsx`, regras no gatilho `tg_tramites`): inclusão → Presidente assina + Financeiro inclui no Econsig; desfiliação → Jurídico confere demandas → Presidente assina (sócio vira desligado) → Financeiro exclui do Econsig.
- "Ler ficha" (`src/crm/LerFicha.tsx` + `src/lib/fichaInclusao.ts`): PDF digital lê o texto; foto/PDF escaneado usa Tesseract no navegador, servido de `public/tesseract` (copiado no build por `scripts/copiar-ocr.mjs`, sem CDN e sem custo).

## Semana de mídias da Cotidiana (Aprovação de mídia)
- A Cotidiana Soluções (agência que cuida de parte da mídia) monta no painel dela a semana de stories e reels (seg a sáb, 3 opções de horário/estilo por peça) e abre `#/painel/aprovacoes` com `?receber=cotidiana`.
- `src/crm/PacoteCotidiana.tsx`: a tela avisa que está pronta (`postMessage`), recebe o pacote só de `cotidianasolucoes.com.br` / `*cotidianasolucoes.netlify.app`, mostra para conferir e só grava depois do clique de quem está logado (Comunicação, Presidência, Secretaria ou admin). Também aceita o pacote em `.json` (botão "Importar pacote").
- Cada peça vira uma linha em `aprovacoes_midia` com `dados.opcoes` (3 imagens), `dados.cotidiana` (pacote/ref) e `dados.origem`. Quem aprova escolhe a opção (`dados.escolhida`) antes de aprovar. A Cotidiana pode pedir o retorno (status e opção) dos pacotes que ela mandou.
- Aviso no topo da tela quando há peça para hoje/amanhã ainda aguardando aprovação.
