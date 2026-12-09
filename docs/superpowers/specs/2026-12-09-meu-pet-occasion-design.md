# Design: Ocasião "Meu Pet"

## Visão geral

Nova ocasião `meu-pet` para homenagear pets — celebrando adoção, aniversários e a convivência. Tom leve e emocional. Segue exatamente a mesma estrutura das 6 ocasiões existentes.

## Configuração

| Propriedade | Valor |
|---|---|
| **id** | `meu-pet` |
| **label** | `Meu Pet` |
| **recipients** | 1 (nome do pet) |
| **counter** | `time-together` — "Juntos há" |
| **counterDateLabel** | "Desde quando estão juntos?" |
| **defaultTheme** | `polaroid` |
| **themes** | polaroid, classico, cinema, noite-estrelada, jardim, lavanda, aurora, oceano, rustico, galaxia (10) |
| **demoStoryId** | `demo-meu-pet` |

## Copy

| Campo | Texto |
|---|---|
| **heroTitle** | "Seu pet merece essa homenagem" |
| **heroSubtitle** | "Reúna as melhores lembranças com seu companheiro de quatro patas em uma história para guardar para sempre." |
| **recipientLabel** | "Qual o nome do pet?" |
| **creatorLabel** | "Seu nome (quem está criando)" |
| **dedicationPlaceholder** | "Escreva uma mensagem especial para celebrar seu pet..." |
| **ctaLabel** | "Criar história do meu pet" |
| **envelopeCopy** | "Alguém preparou uma surpresa especial" |
| **climaxCopy** | "Obrigado por cada dia ao seu lado." |

## Tons de IA (4)

1. **divertido** — Leve, bem-humorado, cheio de carinho travesso
2. **afetuoso** — Terno, emotivo, como falar com quem ama de verdade
3. **nostalgico** — Relembrando as fases, do filhote ao companheiro de hoje
4. **gratidao** — Focado no quanto o pet transformou sua vida

## Entrevista guiada (interview)

As mesmas 5 perguntas servem tanto para a entrevista quanto para o magic draft:

1. **magic-arrival** — "Como o(a) [nome] chegou na sua vida?" (textarea)
2. **magic-habit** — "Qual a mania mais engraçada dele(a)?" (textarea)
3. **magic-nickname** — "Qual o apelido carinhoso que ele(a) ganhou?" (textarea)
4. **magic-memory** — "Qual momento com ele(a) você nunca vai esquecer?" (textarea)
5. **magic-impact** — "O que mudou na sua vida desde que ele(a) chegou?" (textarea)

## Sugestões de momentos (8)

1. O dia que chegou em casa
2. A primeira travessura
3. O passeio inesquecível
4. A mania que só ele(a) tem
5. A primeira vez no veterinário
6. O cantinho favorito da casa
7. O dia que conquistou toda a família
8. O momento em que você soube que era amor

## Narrativa IA

### narratorBrief

"Escreva em português brasileiro natural e afetuoso. A história é uma homenagem ao pet — o tom deve ser leve, humano e genuíno, como quem conversa sobre o melhor amigo. Evite antropomorfização exagerada."

### Few-shot examples

**Exemplo 1:**
- Input: "Ele chegou filhote, cabia na minha mão. Agora dorme no sofá inteiro."
- Output: "Cabia na palma da mão e já cabia no coração inteiro. Hoje toma o sofá, a cama e cada pedaço da rotina — e ninguém reclama, porque a casa só ficou completa quando ele chegou."

**Exemplo 2:**
- Input: "Ela sempre late pro entregador mas tem medo de trovão e se esconde atrás de mim."
- Output: "Corajosa o suficiente para enfrentar qualquer entregador, mas quando o céu resolve trovejar, o esconderijo favorito é atrás de quem ela mais confia. É assim que a gente sabe: proteger é uma via de mão dupla."

## Surprise

| Campo | Texto |
|---|---|
| **envelopeCopy** | "Alguém preparou uma surpresa especial" |
| **climaxCopy** | "Obrigado por cada dia ao seu lado." |

## Alterações necessárias

### Arquivos novos
1. `src/occasions/meu-pet.ts` — config completa da ocasião

### Arquivos modificados
2. `src/occasions/schema.ts` — adicionar `"meu-pet"` ao array `OCCASION_IDS`
3. `src/occasions/index.ts` — importar e registrar `meuPetOccasion`
4. `e2e/occasions-smoke.spec.ts` — adicionar `meu-pet` ao array `OCCASIONS`

### Sem alteração necessária
- Landing page (`src/app/page.tsx`) — já renderiza via `listOccasions()` automaticamente
- Rotas `/criar/[occasion]` e `/exemplo/[occasion]` — dinâmicas, já suportam qualquer ID registrado
- Pricing section — links apontam para `/criar/casal`, sem mudança
- Temas, planos, checkout — tudo reutilizado as-is
