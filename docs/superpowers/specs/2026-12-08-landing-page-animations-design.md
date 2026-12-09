# LP mais viva — Animações e visual imersivo na Landing Page

**Data:** 2026-12-08
**Escopo:** Evoluir a landing page atual com animações, parallax e elementos visuais que transmitam emoção — sem mudar a estrutura ou ordem das seções.

## Contexto

A LP atual (`src/app/page.tsx`) é funcional e bem estruturada (hero, ocasiões, como funciona, planos, FAQ), mas inteiramente estática e textual. Para um produto emocional como o Recordarme, a página precisa transmitir vida e mostrar o resultado antes do clique.

## Decisões de design

### Biblioteca de animação

**Framer Motion** (`motion/react`) — API declarativa com `whileInView`, `useScroll`, `useTransform`, spring physics e stagger nativo via `variants`. Requer `"use client"` nos componentes animados; conteúdo server-rendered continua intacto.

**Acessibilidade:** Toda animação respeita `prefers-reduced-motion`. Quando ativa, as animações são desabilitadas (opacidade e posição vão direto ao estado final, parallax desligado).

### 1. Hero — Gradiente quente + fotos flutuantes com parallax

**Estado atual:** Texto centralizado + badge + 2 CTAs sobre fundo `#FAF6F0` sólido.

**Mudança:**
- Fundo troca de cor sólida para gradiente: `linear-gradient(135deg, #FAF6F0 0%, #F0E8DC 40%, #E5D9C8 100%)`.
- 4-5 "fotos" (divs brancas com sombra, simulando polaroids/fotos de memória) posicionadas ao redor do conteúdo central com rotações variadas (-8°, 5°, 3°, -4°).
- Cada foto recebe parallax via `useScroll` + `useTransform`: ao scrollar, as fotos se movem em velocidades diferentes (translateY com ranges distintos), criando profundidade.
- Fotos fazem fade-in staggered no load inicial (100ms entre cada).
- Conteúdo central (badge, h1, subtítulo, CTAs) permanece inalterado em estrutura — apenas recebe `z-index` superior.

**Componente:** `FloatingPhotos` — client component que renderiza as fotos com parallax. Recebe as posições/rotações como props.

**Implementação do parallax:**
```
const { scrollY } = useScroll()
const y1 = useTransform(scrollY, [0, 500], [0, -60])
const y2 = useTransform(scrollY, [0, 500], [0, -30])
// cada foto com velocidade diferente
```

### 2. Ocasiões — Cards com polaroid + entrada staggered

**Estado atual:** Grid 3x2 de cards com texto: dot de cor do tema, título, subtítulo, CTA "Criar" + link "Ver exemplo".

**Mudança:**
- Cada card ganha uma **polaroid** no topo: container branco com borda, padding interno, e uma imagem de header preenchida com gradiente nas cores do tema da ocasião (`getTheme(occasion.defaultTheme).cssVars`).
- A polaroid tem rotação leve variada por card (-2°, 1.5°, -1°, 2°, -1.5°, 1°) usando estilo inline ou classe CSS.
- Legenda cursiva abaixo da imagem na polaroid (ex: "Ana & Pedro", "Minha Mãe", "Natal em família") — usando `occasion.copy` existente.
- **Hover:** polaroid volta a rotação 0° + `scale(1.02)` + sombra maior. Transição suave (300ms ease-out).
- **Entrada:** fade-in + slide-up staggered (100ms entre cards) ao entrar no viewport via `whileInView`.
- O restante do card (título, subtítulo, CTAs) permanece igual estruturalmente.

**Componente:** `PolaroidCard` — client component wrapper para cada card de ocasião. Recebe `rotation`, `gradientColors`, `label` como props.

**Variantes Framer Motion:**
```
const container = { show: { transition: { staggerChildren: 0.1 } } }
const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 }
}
```

### 3. Como funciona — Stepper com linha animada no scroll

**Estado atual:** Grid de 3 cards com ícone + número + título + descrição.

**Mudança:**
- Layout muda de 3 cards independentes para **stepper conectado**: 3 círculos numerados ligados por uma linha horizontal (desktop) ou vertical (mobile).
- **Linha conectora:** barra de fundo cinza (`#E5D9C8`) com uma barra de progresso colorida (`linear-gradient(90deg, #8B2635, #C4A265)`) cuja largura é controlada por `useScroll` (scrollYProgress da seção).
- **Círculos:** começam cinza (`#E5D9C8` com borda tracejada) e ganham cor sólida (`#8B2635`, `#C4A265`, cor do tema) conforme a linha os alcança. Usam `box-shadow` com anel externo para destaque.
- **Texto:** título e descrição de cada passo fazem fade-in quando o respectivo círculo ativa.
- **Mobile:** layout vertical — círculos à esquerda, texto à direita, linha vertical descendo.

**Componente:** `AnimatedStepper` — client component que recebe os steps como props e gerencia o scroll progress.

**Implementação:**
```
const ref = useRef(null)
const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end center"] })
const lineWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"])
```

Cada step ativa quando `scrollYProgress` ultrapassa seu threshold (0.33, 0.66, 1.0).

### 4. Planos — Fade-in + glow no recomendado

**Estado atual:** Grid de 3 cards de plano, o "Completo" com borda e badge "Recomendado".

**Mudança:**
- Cards fazem **fade-in staggered** ao entrar no viewport (mesmo padrão das ocasiões).
- O card "Completo" (highlighted) entra com um **glow animado**: `box-shadow` que pulsa 2 vezes (`0 0 20px rgba(139,38,53,0.15)` → `0 0 30px rgba(139,38,53,0.25)` → estabiliza em `0 0 20px rgba(139,38,53,0.15)`). Animação dura ~2s e não repete.

**Componente:** `GlowCard` — client component wrapper que aplica a animação de glow no card highlighted. Os cards não-highlighted usam o `ScrollReveal` genérico.

### 5. FAQ — Fade-in staggered

**Estado atual:** Accordion com `<details>/<summary>`.

**Mudança:** Apenas **fade-in staggered** ao entrar no viewport (mesma mecânica de todos os outros). Sem animação extra. Consistência com o resto da página.

Usa o `ScrollReveal` genérico.

## Componentes a criar

| Componente | Arquivo | Tipo | Responsabilidade |
|------------|---------|------|-----------------|
| `ScrollReveal` | `src/components/landing/scroll-reveal.tsx` | Client | Wrapper genérico: fade-in + slide-up ao entrar no viewport. Aceita `delay` para stagger. Respeita `prefers-reduced-motion`. |
| `FloatingPhotos` | `src/components/landing/floating-photos.tsx` | Client | Renderiza 4-5 fotos com posição absoluta, rotações variadas e parallax via `useScroll`/`useTransform`. |
| `PolaroidCard` | `src/components/landing/polaroid-card.tsx` | Client | Card de ocasião com polaroid (gradiente + legenda), rotação, hover que endireita. |
| `AnimatedStepper` | `src/components/landing/animated-stepper.tsx` | Client | Stepper horizontal/vertical com linha de progresso scroll-driven e ativação de steps. |
| `GlowCard` | `src/components/landing/glow-card.tsx` | Client | Wrapper para o card de plano highlighted com glow pulse na entrada. |

## Arquivos modificados

| Arquivo | Mudança |
|---------|---------|
| `src/app/page.tsx` | Hero usa `FloatingPhotos`, fundo vira gradiente. Seção de ocasiões usa `PolaroidCard` + container com stagger. Seção "como funciona" substituída por `AnimatedStepper`. FAQ items wrapped em `ScrollReveal`. |
| `src/components/landing/pricing-section.tsx` | Cards wrapped em `ScrollReveal` com stagger. Card highlighted wrapped em `GlowCard`. |
| `src/components/landing/faq-section.tsx` | Items wrapped em `ScrollReveal` com stagger. |
| `package.json` | Adicionar `motion` (Framer Motion v11+). |

## Acessibilidade

- **`prefers-reduced-motion: reduce`:** Hook customizado `useReducedMotion()` (do Framer Motion). Quando ativo:
  - `FloatingPhotos`: parallax desligado, fotos ficam estáticas.
  - `ScrollReveal`: elementos aparecem sem animação (opacity: 1, y: 0 imediatos).
  - `AnimatedStepper`: linha cheia desde o início, todos os steps visíveis.
  - `GlowCard`: sem glow, borda estática.
- Todos os componentes mantêm o conteúdo acessível via HTML semântico — animações são decorativas.

## Performance

- Framer Motion: ~30 KB gzipped, carregado apenas nos componentes client da landing.
- Animações usam `transform` e `opacity` exclusivamente (GPU-accelerated, não causam layout/paint).
- `whileInView` usa IntersectionObserver internamente — sem listeners de scroll para elementos simples.
- Parallax do hero usa `useScroll` (passive scroll listener) com `useTransform` (cálculo em frame, sem re-render React).

## Fora de escopo

- Mudança na estrutura ou ordem das seções.
- Novo conteúdo (textos, imagens reais, depoimentos).
- Mudanças nas rotas de criação, pagamento ou visualização.
- Responsividade que já funciona (apenas o stepper precisa de layout vertical no mobile).
