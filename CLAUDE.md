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
- Vantagens em destaque na página inicial: `src/site/CarrosselVantagens.tsx` (1 Wellhub, 2 Jurídico conforme a arte enviada pelo Rodrigo em 22/12: verde-escuro, divisas e o punho com a balança do brasão em `public/brand/juridico-punho.svg`; o slide de Notícias foi removido a pedido). **Sem fotos no banner** (pedido do Rodrigo em 28/12): as fotos da equipe também não ficam soltas na página inicial; aparecem na janela "Diretoria Jurídica" (`src/site/EquipeJuridica.tsx`), aberta ao tocar em "Assessoria jurídica" (página inicial e Benefícios), antes do pedido de atendimento. Ela lê a tabela `advogados`, cadastrada em `src/crm/TimeJuridico.tsx`. As três primeiras (Dra. Sandra Mariano, Dra. Katiussa Jara e o Diretor Jurídico Rodrigo Haynan) são arquivos fixos `public/brand/juridico-*.webp`, e trocar pelo painel funciona normalmente; sem ninguém com foto, o toque vai direto ao pedido (não usar silhuetas nem foto de gente que não seja da equipe). No celular o carrossel é baixo e horizontal, na altura da notícia principal. Nunca inventar nome ou OAB.
- Carteirinha girando: `src/site/CarteiraGirando.tsx` mostra as imagens `public/brand/carteirinha-verde-exemplo-*.webp` (modelo da diretoria, sem dados de associado). A carteirinha real usa o mesmo modelo em `src/lib/cartao.ts`: fundo em `public/brand/cartao-verde-*.webp` e os dados desenhados por cima. Modelo verde ("02 Verde"), vencedor da votação da diretoria em 23/12/2026; mudar só com nova aprovação. O QR do cartão é sempre o de verificação do sócio, não o do site. Mudou o fundo, mudar também o nome do arquivo: o app guarda `/brand/` no aparelho.
- Tela cheia da carteirinha (`src/components/CartaoSocio.tsx`): tocar na carteirinha vira sobre o próprio eixo (frente e verso), igual ao cartão fora da tela cheia (pedido do Rodrigo em 31/12; mudar de deitada para reta foi reprovado); fecha no botão Fechar, tocando fora dela ou com Esc.

## Troca de página começa do topo
- Regra única em `src/lib/router.ts` (`useAbrirNoTopo`, ligado no `App`): salto imediato, nunca suave. A rolagem suave era cortada pelo ScrollTrigger e a página abria no fim. Tocar no link da página atual também volta ao topo.
- Tela que troca inteira sem mudar o endereço (pasta, login) chama `irAoTopo()`. Exceções de propósito: Associe-se desce até a ficha e `?ir=juridico` até o Jurídico.

## Textos justificados (site público)
- Textos corridos justificados no computador **e no celular**, com divisão de sílabas (pedido do Rodrigo em 30/12): regra única em `src/styles.css` ("textos corridos do site público justificados"). Texto corrido novo: acrescentar o seletor nela. Títulos, endereço, contatos e textos centralizados ficam de fora.

## Escala única no celular (site público)
- Bloco "Escala única do site público no celular" no fim de `src/styles.css`: variáveis `--m-*` (página 20, seção 18, cartão 15, texto 14, legenda 12, canto 14). Vale só em `main.site` e no rodapé (`SiteLayout`), até 640px.
- A Área do Associado e o app instalado (abre em `#/associado`) foram aprovados como estão: não aplicar esta escala lá sem pedido.

## Abertura do app instalado (PWA)
- Fundo branco do começo ao fim: `background_color` do manifest, `#abertura-inicial` no `index.html` e `src/components/Abertura.tsx` têm o mesmo desenho (mudou um, mude o outro). Com fundo verde o Android mostrava o ícone num quadrado branco e o nome em preto.
- Enquanto espera a sessão ou os dados no app e no painel, mostrar `<Abertura />`, nunca `return null` (tela vazia). O site público não tem tela de abertura.
- `public/sw.js`: `/assets/` vem do aparelho; `/brand/` e `/artes-parceiros/` mostram a cópia e atualizam para a próxima abertura; a página vem da internet primeiro. Mudou a regra, subir o número do `CACHE`.
- Convite para instalar: `src/lib/instalar.ts` + `src/components/ConviteApp.tsx`, no topo do site, do login e da Área do Associado, só no celular e fora do app. "Agora não" esconde por 7 dias.
- Tela minúscula no celular (980 px) é o modo "Site para computador" do navegador, que ignora a etiqueta `viewport`. `src/lib/telaCelular.ts` devolve o tamanho do celular (zoom + `@media` e vw/vh refeitos). Por isso: larguras no CSS só com `max-width`/`min-width` em px, nada de vw/vh em `style=` no TSX, e sem animação nesse modo.

## Imagens dos parceiros
- `src/lib/parceirosArtes.ts` + `scripts/baixar-parceiros.mjs` (baixa no build) e arquivos fixos em `public/artes-parceiros/`.
- Prioridade: arte definida em `parceirosArtes.ts` > imagem do cadastro (painel ou antiga). Se a arte falhar ao carregar, usa a do cadastro. Para um parceiro usar a imagem do painel, tirar ele da lista `ARTES`.
- Wellhub: `wellhub-militar.webp` (homem de corte militar treinando, pessoa fictícia criada por IA, com a logo no alto), pedida pelo Rodrigo em 30/12. Arte fixa nova precisa de exceção no `.gitignore`.
- Ordem dos cartões: lista `ORDEM` em `parceirosArtes.ts` (Wellhub, Tênis Clube, Resultados, Eco Park, Maranatha, Óticas + Visão; os demais em ordem alfabética). Vale na página Parceiros, na página inicial e na Área do Associado.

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

## Acesso e segurança
- O Financeiro edita a ficha de quem já é sócio (`editaFicha` em `src/lib/auth.ts`, pedido do Rodrigo em 01/01/2027), sem incluir, desfiliar, anexar PDF, reemitir QR Code nem gerar código de acesso. O banco já permitia pelo módulo Importar.
- Não existe senha inicial comum. O painel gera um código individual (`src/crm/CodigoAcesso.tsx` + função `gerenciar-acesso`) e a pessoa cria a senha em `PrimeiroAcesso.tsx` (função `ativar-associado`).
- Quem não tem o módulo Associados lê só `associados_contato()` (sem CPF). Tabela nova: RLS por setor e nada para `anon`.
- Simulação (`?simular=`) só no desenvolvimento e nas prévias do Netlify (`VITE_SIMULACAO`), com nomes fictícios.

## Mensalidades, jurídico, notícias e Fale conosco (dez/2026)
- Regras no servidor: `supabase/migrations/20261222110000_entrega_associado_e_diretoria.sql`. No navegador, `src/lib/atendimento.ts` repete a regra só para a simulação.
- Notícia só vai ao site com a aprovação do Presidente **e** da Comunicação (pessoas diferentes; o administrador não passa por cima). Mudar o conteúdo pede nova aprovação. "Ocultar" não exclui.
- Mensalidades em `src/crm/Mensalidades.tsx`: o Financeiro lança o mês, dá baixa, anexa boleto (bucket privado `boletos`) e cadastra a chave Pix. Nunca colocar a chave no código.
- O associado usa `src/site/ServicosAssociado.tsx`; `#/associado?ir=juridico` abre o pedido. Links públicos do Jurídico apontam para lá (exceção: o botão do carrossel abre o WhatsApp, a pedido, até o Rodrigo liberar a troca), nunca para o painel dos advogados.
- O número de sócio é gerado no banco e não muda depois.

## Pedidos dos diretores, sugestões de mídia e FASS (dez/2026)
- Regras no servidor: `supabase/migrations/20261223090000_pedidos_dos_diretores.sql` (aplicar depois das `20261222*`). No navegador, `src/lib/pedidos.ts`.
- Pedido de despesa e reembolso (`src/crm/MeusPedidos.tsx`) são linhas de `despesas` com `solicitante_id`: o Financeiro aprova na mesma fila. Reembolso exige recibo (bucket privado `comprovantes`) e, por ora, é só para diretores. Reembolso do próprio Financeiro precisa do aval do Presidente.
- A busca de produtos (`produtos_ja_lancados`) devolve só nome e categoria de compras: diretor não vê valores nem salários.
- Sugestões (`src/crm/SugestoesMidia.tsx`): Comunicação, Presidência e Secretaria respondem; "Criar notícia" abre o editor preenchido e segue a aprovação dupla.
- Materiais ortopédicos (`src/crm/Cautelas.tsx`): só o FASS e o administrador leem. O estoque é conferido no banco. Não guardar dado de saúde.
- Para mudar só alguns campos de uma linha, usar `atualizar`, nunca `save` (o upsert falha no banco real quando falta campo obrigatório).

## Despesas mensais e caixa futuro (dez/2026)
- Abas "Segurança Cassems" e "Diretoria" em Despesas e compras (pedido do Financeiro em 01/01/2027): mesma `ListaDespesas`, filtrada pelo grupo do plano de contas (`GrupoComAba` em `financas.ts`). Continuam na lista geral, na aprovação e no Relatório. Pedido de diretor não oferece as categorias do grupo Diretoria.
- `src/crm/DespesasMensais.tsx`, `src/crm/CaixaFuturo.tsx` e a conta em `src/lib/caixa.ts`; regras no servidor em `20261224090000_despesas_mensais_e_caixa.sql` (aplicar depois de `20261223090000`).
- `despesas_mensais` guarda só o modelo da conta. "Lançar o mês" cria linhas comuns em `despesas` (`mensal_id`), na fila de aprovação de sempre; o banco impede lançar a mesma conta duas vezes no mês.
- Saldo, receita mensal e reserva (`caixa_config`) só o Financeiro informa e começam vazios. Nunca colocar valor presumido no código.
- Receita do mês na previsão = o maior entre a receita mensal e as receitas lançadas, nunca a soma.

## Importar Econsig (planilha ou PDF)
- Janela `FolhaForm` em `src/crm/Especializados.tsx`; o PDF é lido no navegador por `src/lib/econsigPdf.ts` (modelo real: "Relatório de Movimento Financeiro"). Salva só mês, total, quantidade e nome do arquivo. Nunca colocar um relatório real no repositório: tem nome e CPF.
- O valor que vale é "VLR. ADE" (R$ 89,18), confirmado pelo Rodrigo em 28/12; "VLR. PARC." vem em dobro. A soma e a quantidade são conferidas com o total impresso no PDF para a coluna escolhida.

## Avisos no celular (dez/2026)
- Web Push gratuito, sem serviço de terceiros: `src/lib/avisosCelular.ts`, `src/components/AvisosCelular.tsx`, fim de `public/sw.js`, função `avisar-celular` e migração `20261223100000_avisos_no_celular.sql`.
- A pessoa liga na Área do Associado. No iPhone só funciona com o app na Tela de Início (iOS 16.4 ou mais novo).
- O envio é sempre manual, pelo botão "Avisar no celular" da parceria ou do evento salvo; o texto sai do cadastro e cada item é avisado no máximo uma vez por dia.
- O par de chaves é criado no banco no primeiro uso. Não trocar: quem já ligou os avisos deixaria de receber.

## Diário Oficial (dez/2026)
- `src/crm/DiarioOficial.tsx` + `src/lib/diarioOficial.ts`: a pessoa escolhe o PDF do dia e o navegador procura os associados pelo nome e confere a matrícula. Nada é enviado nem guardado; vê quem tem o módulo Associados.
- A leitura automática diária não foi feita: o site do Diário Oficial ainda não foi testado. A função gratuita do Supabase (2 s de CPU) provavelmente não dá conta do PDF.

## Sininho de avisos (painel e Área do Associado)
- `src/lib/sininho.ts` (o que conta) + `src/components/Sininho.tsx` (botão e lista). No painel aparece no topo do celular e na `Barra` do computador; quem é da equipe vê as pendências também na Área do Associado, por onde o app abre.
- Pendência (com `n`) conta até ser resolvida; novidade conta até a pessoa abrir o sininho. O que foi visto fica só no aparelho (`localStorage`). Cobranças de mensalidade e despesas mensais a lançar ficam de fora de propósito, para não inflar o número.
- Módulo novo com fila de trabalho: acrescentar um `poe(...)` em `useAvisosEquipe`, com a mesma regra de quem resolve.
- Aviso com público "Diretoria e equipe" sai só no sininho; o de associados sai também no bloco Avisos.

## Obrigações do Estatuto nas pastas (dez/2026)
- `src/crm/Obrigacoes.tsx`: cada atribuição de `competencias.ts` com atalho (`ONDE`), registro curto (grava em `demandas_setoriais`) e relatório da pasta. Atribuição nova precisa entrar também em `ONDE`.
- `PRAZOS` só tem o que o texto do Estatuto no sistema diz com periodicidade. Não inventar prazo; o único dia fixo é o balancete (dia 15).
- O que já foi concluído na ferramenta conta como feito (balancete enviado, relatório jurídico encaminhado, parecer emitido).

## Diretoria de Mulheres (dez/2026)
- Rol em `src/crm/RolMulheres.tsx`: só entra quem tem `genero = 'mulher'` no cadastro. **Nunca deduzir pelo nome.** Quem está sem o dado aparece em "Sexo não informado" e a diretora preenche (funções `associados_sem_genero` e `informar_genero_associado`, migração `20261229090000`). Sem a migração, a tela funciona e só esconde esse cartão.
- Datas em `src/lib/datasMulheres.ts`, com fonte e link em cada uma. Data nova só com fonte conferida; se a fonte só traz o mês, usar `soMes`. "Planejar ação" grava em `crm_operacoes` (`acoes_mulheres`).

## Colunas nas janelas do painel
- `.g2`, `.g3` e `.g4` viram uma coluna (ou duas) no celular pelo `@media` no alto de `src/styles.css`. Não criar regra geral como `.grade.g3 {…}` fora de `@media`: ela vence o ajuste do celular e espreme as janelas (erro corrigido em 01/01/2027). Para uma tela só, usar classe própria (ex.: `.usuario-permissoes`).
