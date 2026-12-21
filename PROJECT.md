# PROJECT: Plataforma ASPRA-MS

## O que é
Sistema único da ASPRA-MS (associação de praças da PM e do Corpo de Bombeiros de MS) com três partes:
1. **Site público**: início, A ASPRA, benefícios, parceiros, notícias, agenda, contato e filiação online.
2. **Área do Associado** (`#/associado`): cartão de sócio virtual com QR, meus dados, dependentes, descontos de parceiros.
3. **Painel/CRM** (`#/painel`): gestão por setor da diretoria (secretaria, financeiro, presidência etc.).

O jurídico tem sistema próprio (`aspra-juridico`, outro Supabase); aqui só há links para ele.

## Pessoas e acesso
- Login único por **CPF + senha**. E-mail técnico `CPF@login.asprams.com.br`; o e-mail real fica no cadastro.
- O sistema identifica se é associado ou equipe (e o setor) e mostra só o que cabe.
- Equipe: senha inicial `aspra123` com troca obrigatória no 1º acesso (metadata `trocar_senha`). Logins criados pelo painel (função `gerenciar-acesso`); cadastro público do Auth fica desligado.
- Rodrigo é o único administrador. Admin pode "ver como" outro usuário (somente leitura).
- 14 setores (`SETORES` em `src/lib/types.ts`); permissões por módulo: editar / ver / nenhum (`PADRAO_SETOR` em `src/lib/auth.ts`).
- Conselho Fiscal lê o financeiro, não edita.

## Regras de negócio consolidadas
- **Mensalidade** (`src/lib/mensalidade.ts`): padrão R$ 89,18 via Econsig; sócio mantenedor R$ 40 via Pix. Desligado/falecido não paga.
- **Nome do associado** sempre em maiúsculas (gatilho no banco).
- **Cartão de sócio**: QR com código aleatório consultado ao vivo ("SÓCIO ATIVO"/"NÃO ATIVO", foto e relógio). "Reemitir QR Code" invalida cartões antigos.
- **Filiação online** (4 passos, documento por foto/PDF, LGPD/uso de imagem) → painel aprova (vira associado + WhatsApp de boas-vindas) ou recusa. Fotos de documentos em bucket privado com link temporário.
- **Trâmites** (`tramites`, gatilho `tg_tramites`): inclusão → Presidente assina + Financeiro inclui no Econsig; desfiliação → Jurídico confere demandas → Presidente assina (sócio vira desligado) → Financeiro exclui do Econsig.
- **Indicação por diretor** vai ao Financeiro como bonificação.
- **Despesas**: Secretaria lança, Financeiro aprova; Financeiro pode delegar à Secretaria com aval do Presidente.
- **Ofícios**: número automático `001/2026/ASPRA-MS`, papel timbrado oficial (impressão/PDF e .docx), concordância masculino/feminino e endereço do destinatário.
- **Aniversários**: arte e texto da Comunicação, envio pelo WhatsApp Web; antecipa quando cai em fim de semana/feriado.
- **Mensagens prontas**: abrem o WhatsApp da ASPRA (sem custo de disparo), com registro de envio e cobrança sem repetição.
- **Parceiros**: vigência com alerta 60/30/15 dias. Imagem: arte de `src/lib/parceirosArtes.ts` > imagem do cadastro; se a arte falhar, usa a do cadastro. Para usar a do painel, tirar o parceiro de `ARTES`.
- **Ler ficha**: PDF digital lê o texto; foto/PDF escaneado usa Tesseract local (sem CDN, sem custo).
- **Futuras implantações** (convites, captação, sorteios com Pix, álbuns): só prévia, ainda não contratado.

## Restrições
- Nada pago sem autorização do Rodrigo; mínimo de uso do Supabase (plano gratuito).
- Pedidos às vezes chegam do irmão do Rodrigo (WhatsApp colado); envio de acessos à diretoria depende de autorização deles.
