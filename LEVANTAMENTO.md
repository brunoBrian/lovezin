# Recordarme Front - Levantamento Completo

> Documento gerado para análise externa. Contém todas as features, cores, tipografia, animações, integrações e arquitetura do projeto.

---

## Stack Tecnológica

| Tecnologia | Versão | Uso |
|-----------|--------|-----|
| Next.js | 16.0.0 | Framework (App Router) |
| React | 19.2.0 | UI Library |
| TypeScript | 5.9.3 | Linguagem |
| Tailwind CSS | 4.1.17 | Estilização utility-first |
| Prisma | 6.19 | ORM (PostgreSQL/Neon) |
| Motion (Framer) | 15.0.1 | Animações |
| Radix UI | Dialog, Label, Tabs | Primitivos acessíveis |
| Lucide React | 0.554+ | Ícones SVG |
| Vercel AI SDK | - | Integração IA |
| Firebase Storage | - | Upload de mídia |
| Mercado Pago | - | Pagamentos (Pix) |
| Resend | - | E-mails transacionais |
| PostHog | - | Analytics |
| Sentry | - | Monitoramento de erros |

---

## Estrutura do Projeto

```
recordarme-front/
├── src/
│   ├── app/              # Páginas e rotas (App Router)
│   ├── components/       # Componentes React
│   │   ├── creator/      # Criação de histórias
│   │   ├── story/        # Visualização de histórias
│   │   ├── landing/      # Landing page
│   │   ├── analytics/    # Consent & tracking
│   │   └── ui/           # Componentes base
│   ├── actions/          # Server Actions
│   ├── lib/              # Utilities (AI, storage, payments, analytics)
│   ├── occasions/        # Configurações por ocasião
│   ├── themes/           # Temas (tokens, fontes, animações)
│   └── test/             # Setup de testes (Vitest, MSW)
├── prisma/               # Schema do banco
├── e2e/                  # Testes E2E (Playwright)
└── docs/                 # Documentação
```

---

## Páginas e Rotas

### Públicas
| Rota | Descrição |
|------|-----------|
| `/` | Landing page (hero, ocasiões, como funciona, pricing, FAQ) |
| `/h/[code]` | Visualizador público da história (PIN, agendamento, surprise mode) |
| `/exemplo/[occasion]` | Demo de exemplo por ocasião |
| `/termos` | Termos de serviço |
| `/privacidade` | Política de privacidade |

### Criação & Edição
| Rota | Descrição |
|------|-----------|
| `/criar/[occasion]` | Interface de criação de história |
| `/editar` | Redirect para edição |
| `/editar/[storyId]` | Edição com sessão de draft |
| `/q/[code]` | Redirect rápido via shortcode |

### API Routes
| Rota | Descrição |
|------|-----------|
| `POST /api/webhooks/mercadopago` | Webhook de pagamentos |
| `POST /api/cron/scheduled-delivery` | Cron de abertura agendada |
| `POST /api/cron/drafts` | Cron de limpeza de rascunhos |

### SEO
- `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `icon.tsx`, `apple-icon.tsx`

---

## Features Implementadas

### Core - Criação de Histórias
- **Gerenciamento de rascunhos** com auto-save via cookies assinados (HMAC-SHA256)
- **6 ocasiões:** Casal, Mães, Pais, Natal, Amizade, Aniversário
- **Editor de momentos:** Adicionar, editar, reordenar, deletar (quantidade depende do plano)
- **Seleção de temas:** 11 temas visuais (restritos por plano)
- **Dedicatória e destinatários:** Nomes, info do criador, texto de dedicatória
- **Intro/Epílogo:** Customizáveis

### Mídia
- **Upload de fotos** via Firebase (URLs presigned, PUT direto do browser)
- **Áudio/Vídeo em momentos** (depende do plano)
- **Galeria de fotos** (quantidade por plano)
- **Vídeo na galeria** (único, até 60s, planos pagos)
- **Narração em áudio** da história completa
- **Registro server-side** com validação e indexação

### IA (Inteligência Artificial)
- **Magic Draft Generator:** IA cria outline completo a partir de entrevista (Gemini 2.5 Flash / GPT-4o Mini)
- **Reescrita de momentos:** 3 variações de tom para texto
- **Arco narrativo:** IA gera transições entre momentos
- **Tell-by-Audio:** Gravar história por voz, IA transcreve e organiza
- **Sistema de cotas:** Limites diários por IP, por plano e orçamento global
- **Rastreamento de custos:** USD micros por token

### Experiência de Entrega
- **Música integrada:** Player YouTube
- **Contador dinâmico:** Tempo juntos, dias desde, idade ou countdown
- **Entrega agendada:** Revelar história em data/hora específica
- **Surprise Mode:** Experiência premium de revelação com animações
- **Momentos selados:** Cartas trancadas reveladas ao longo do tempo
- **Proteção por PIN:** 4-6 dígitos com scrypt + salt

### Reações
- **Reações de texto:** Destinatários deixam respostas escritas
- **Reações de áudio:** Destinatários gravam mensagens de voz
- **Inbox de reações:** Criador visualiza todas as reações
- **Notificações por e-mail** quando reações chegam

### Pagamentos (Mercado Pago - Pix)
| Plano | Preço | Momentos | Fotos | Temas |
|-------|-------|----------|-------|-------|
| Essencial | R$ 19,90 | 5 | 10 | 2 |
| Completo | R$ 34,90 | 30 | 20 | Todos + surprise mode |
| Inesquecível | R$ 59,90 | Ilimitados | 30 | Todos + selados + reações |

- QR code Pix em tempo real
- Validação de conteúdo vs limites do plano
- Upgrade mid-creation com diferença de preço
- Códigos promocionais (ex: TESTE)

### Pós-Compra
- **Janela de edição:** 30 dias (ou ilimitado)
- **QR Code:** PDF A6 + PNG gerados automaticamente
- **E-mail de entrega** com QR + link de edição
- **Magic Link:** Link único com expiração

### Analytics & Marketing
- **PostHog:** Tracking de eventos e funis
- **Meta Pixel:** Conversões Facebook
- **Google Ads:** Conversões
- **Meta CAPI:** Conversões server-side
- **Consent banner:** GDPR-compliant
- **Eventos server-side:** `occasion_viewed`, `payment_approved`, `story_opened`, etc.

### Legal
- Termos de serviço
- Política de privacidade
- Consent de marketing (opt-in)
- Preferências de e-mail (unsubscribe)

---

## Sistema de Temas (11 Temas)

### Temas Claros (6)

#### 1. Clássico
- **Descrição:** Papel creme elegante
- **Background:** `#FAF6F0` | **Texto:** `#231B15` | **Accent:** `#8B2635` (vinho)
- **Fontes:** Playfair Display + Source Sans 3
- **Animação:** `soft-glow-pulse` (8s)
- **Timeline:** editorial

#### 2. Polaroid
- **Descrição:** Memórias instantâneas
- **Background:** `#F4F1EA` | **Texto:** `#1F2421` | **Accent:** `#B84A27` (laranja queimado)
- **Fontes:** Caveat + Plus Jakarta Sans
- **Animação:** `floating-dust-drift` (40s)
- **Timeline:** polaroid

#### 3. Jardim Botânico
- **Descrição:** Verde natural
- **Background:** `#F4F7F0` | **Texto:** `#1C2B1A` | **Accent:** `#3D7C47` (verde botânico)
- **Fontes:** Lora + Raleway
- **Animação:** `floating-leaves-drift` (25s)
- **Timeline:** botanical

#### 4. Lavanda
- **Descrição:** Lilás delicado
- **Background:** `#F8F4FA` | **Texto:** `#2D1F3D` | **Accent:** `#8B5DAF` (roxo lavanda)
- **Fontes:** Quicksand + Nunito
- **Animação:** `lavender-mist-float` (10s)
- **Timeline:** ribbon

#### 5. Oceano
- **Descrição:** Azul oceânico
- **Background:** `#EEF5FA` | **Texto:** `#0F2B3D` | **Accent:** `#1A7FAA` (azul oceano)
- **Fontes:** Josefin Sans + Libre Franklin
- **Animação:** `ocean-ripple-move` (12s)
- **Timeline:** wave-cards

#### 6. Rústico
- **Descrição:** Tons terrosos
- **Background:** `#F5EDE0` | **Texto:** `#2C1E10` | **Accent:** `#A0522D` (sienna)
- **Fontes:** Amatic SC + Merriweather Sans
- **Animação:** `warm-flicker-glow` (6s)
- **Timeline:** woodgrain

### Temas Escuros (5)

#### 7. Cinema
- **Descrição:** Preto profundo cinematográfico
- **Background:** `#0F0E11` | **Texto:** `#F5F2EB` | **Accent:** `#D4A24C` (ouro quente)
- **Fontes:** Cinzel + Inter
- **Animação:** `film-grain-flicker` (0.3s, steps)
- **Timeline:** filmstrip

#### 8. Noite Estrelada
- **Descrição:** Céu noturno profundo
- **Background:** `#0B1021` | **Texto:** `#F1F5FF` | **Accent:** `#8AB4F8` (azul prateado)
- **Fontes:** Cormorant Garamond + DM Sans
- **Animação:** `starfield-twinkle` (4s) + `starfield-twinkle-alt` (5s)
- **Timeline:** constellation

#### 9. Natalino
- **Descrição:** Floresta verde escuro festivo
- **Background:** `#0F2419` | **Texto:** `#FAF5EB` | **Accent:** `#E5B85C` (ouro festivo)
- **Fontes:** Fraunces + Nunito Sans
- **Animação:** `snowfall-fall` (12s)
- **Timeline:** festive

#### 10. Aurora Boreal
- **Descrição:** Escuro com cyan-teal
- **Background:** `#0A0E1A` | **Texto:** `#E8F0FF` | **Accent:** `#00D4AA` (cyan-teal)
- **Fontes:** Outfit + Space Grotesk
- **Animação:** `aurora-wave` (15s)
- **Timeline:** gradient-cards

#### 11. Galáxia
- **Descrição:** Púrpura cósmico
- **Background:** `#0D0A1A` | **Texto:** `#F0E8FF` | **Accent:** `#D946EF` (magenta vibrante)
- **Fontes:** Orbitron + Exo 2
- **Animação:** `nebula-drift-shift` (18s)
- **Timeline:** nebula

### Variáveis CSS por Tema
Cada tema define: `--bg`, `--bg-elevated`, `--fg`, `--fg-muted`, `--accent`, `--accent-fg`, `--border`

---

## Tipografia

### 22 Google Fonts Carregadas

| Tema | Display (Títulos) | Body (Texto) |
|------|-------------------|--------------|
| Clássico | Playfair Display (serif) | Source Sans 3 (sans) |
| Polaroid | Caveat (handwriting) | Plus Jakarta Sans (sans) |
| Cinema | Cinzel (serif, uppercase) | Inter (sans) |
| Noite Estrelada | Cormorant Garamond (serif) | DM Sans (sans) |
| Natalino | Fraunces (serif, decorativo) | Nunito Sans (sans) |
| Jardim | Lora (serif) | Raleway (sans) |
| Lavanda | Quicksand (geometric sans) | Nunito (sans) |
| Aurora | Outfit (geometric sans) | Space Grotesk (geometric sans) |
| Oceano | Josefin Sans (geometric sans) | Libre Franklin (sans) |
| Rústico | Amatic SC (handwriting) | Merriweather Sans (sans) |
| Galáxia | Orbitron (sci-fi geometric) | Exo 2 (geometric sans) |

- **Strategy:** `swap` (mostra system font enquanto carrega)
- **Subset:** Latin only
- **Variáveis CSS:** `--font-display-{theme}` e `--font-body-{theme}`

---

## Animações

### 12 Animações CSS (Background)

| Animação | Tema | Duração | Efeito |
|----------|------|---------|--------|
| soft-glow-pulse | Clássico | 8s | Pulso suave de brilho |
| floating-dust-drift | Polaroid | 40s | Partículas flutuantes |
| film-grain-flicker | Cinema | 0.3s | Granulado de filme (SVG filter) |
| starfield-twinkle | Noite Estrelada | 4s | Estrelas piscando |
| starfield-twinkle-alt | Noite Estrelada | 5s | Estrelas secundárias |
| snowfall-fall | Natalino | 12s | Neve caindo |
| floating-leaves-drift | Jardim | 25s | Folhas flutuando |
| lavender-mist-float | Lavanda | 10s | Névoa lavanda |
| aurora-wave | Aurora | 15s | Ondas aurora boreal |
| ocean-ripple-move | Oceano | 12s | Ondulações oceânicas |
| warm-flicker-glow | Rústico | 6s | Brilho quente tremeluzente |
| nebula-drift-shift | Galáxia | 18s | Nebulosa flutuante |

### Animações Motion (Framer Motion)
- **Scroll-triggered:** Reveal on scroll, animated stepper
- **Stagger animations:** Polaroid cards, feature lists
- **Scroll progress:** Tracking de posição do scroll
- **Acessibilidade:** Respeita `prefers-reduced-motion`

### Timeline Styles (8 implementados)
| Estilo | Efeito Visual |
|--------|---------------|
| editorial | Cards limpos, sem decoração extra |
| polaroid | Borda branca 6px com sombra sutil |
| filmstrip | Borda tracejada decorativa topo/base |
| constellation | Borda esquerda com círculos conectados |
| festive | Borda tracejada com estrela (✦) decorativa |
| botanical | Borda accent 4px esquerda, cantos arredondados |
| ribbon | Fita accent na lateral esquerda |
| gradient-cards | Efeito de borda gradiente |

---

## Componentes

### Creator (Criação)
| Componente | Função |
|-----------|--------|
| story-creator-shell | Container principal (modo criar/editar) |
| moments-editor | Editor de momentos (CRUD + reordenar) |
| media-moment-uploader | Upload de mídia por momento |
| photo-uploader | Upload de fotos para galeria |
| gallery-video-uploader | Upload de vídeo (1, até 60s) |
| theme-picker | Seleção visual de temas |
| conversational-interview | Entrevista guiada Q&A |
| tell-by-audio-panel | Interface de gravação de áudio |
| ai-rewrite-panel | Opções de reescrita por IA |
| magic-draft-modal | Modal para drafts gerados por IA |
| moment-suggestions | Sugestões de momentos por IA |
| checkout-panel | Seleção de plano e pagamento |
| reactions-inbox | Visualização de reações recebidas |
| resend-edit-link-form | Reenvio de magic link |

### Story (Visualização)
| Componente | Função |
|-----------|--------|
| story-view | Display principal (momentos, fotos, música, narração) |
| surprise-experience | Experiência premium de revelação |
| reaction-form | Formulário de reação (texto ou áudio) |
| pin-gate-screen | Tela de entrada de PIN |
| scheduled-wait-screen | Countdown para histórias agendadas |
| sealed-moment-card | Momento trancado/selado |
| relationship-counter | Contador dinâmico (tempo, idade, countdown) |
| theme-wrapper | Provider de tema (CSS vars) |
| youtube-music-facade | Player de música YouTube |

### Landing Page
| Componente | Função |
|-----------|--------|
| polaroid-card | Cards estilo polaroid por ocasião |
| animated-stepper | 3 passos "como funciona" animados |
| scroll-reveal | Animação de reveal ao scroll |
| glow-card | Cards com efeito de brilho |
| floating-photos | Fotos flutuantes animadas |
| pricing-section | Tabela de preços (3 planos) |
| faq-section | FAQ colapsável |
| landing-tracker | Tracking analytics da landing |

### UI
| Componente | Função |
|-----------|--------|
| expandable-image | Lightbox para imagens |
| consent-banner | Banner de consentimento (cookies/analytics) |

---

## Integrações Externas

### Mercado Pago
- Criação de pagamentos Pix (`createPixPayment`)
- Consulta de status (`getMercadoPagoPayment`)
- Verificação de assinatura webhook (HMAC-SHA256)
- Confirmação idempotente
- E-mail automático de entrega após aprovação

### Firebase Storage
- URLs presigned para upload (PUT) e leitura (GET)
- Suporte a fotos, áudio e vídeo
- TTL: 1 hora (leitura), 7 dias (long-lived)

### Resend (E-mails)
- E-mail de entrega (com QR code em anexo)
- Magic Link (link de edição)
- Notificação de abertura
- Alerta de nova reação
- Lembrete de abertura agendada

### IA
- **Google Generative AI** (Gemini 2.5 Flash)
- **OpenAI** (GPT-4o Mini)
- Narrator para geração de histórias
- Cotas com hash de IP + limites diários
- Estimativa de custo (USD micros/token)

### Analytics
- **PostHog:** Eventos, propriedades de usuário, funis
- **Meta Pixel:** Page views e conversões
- **Google Ads:** Conversões
- **Meta CAPI:** Conversões server-side
- **Sentry:** Erros e performance

---

## Banco de Dados (Prisma/Neon PostgreSQL)

| Tabela | Função | Campos-chave |
|--------|--------|-------------|
| Story | Histórias | id, shortCode, status, planId, occasion, theme, recipients, music, openAt, PIN hash |
| Moment | Momentos | storyId, position, kind, title, text, date, unlockAt |
| Media | Arquivos | storyId, momentId, kind, role |
| Payment | Pagamentos | storyId, planId, amount, mpPaymentId, status, expiresAt |
| AccessToken | Magic links | storyId, email, tokenHash, purpose, expiresAt |
| AiUsage | Tracking IA | storyId, feature, model, tokens, cost, ipHash |
| Reaction | Reações | storyId, kind, text, mediaId |

### Enums
- **StoryStatus:** DRAFT, AWAITING_PAYMENT, PAID
- **MomentKind:** STANDARD, AUDIO, VIDEO, SEALED
- **MediaKind:** PHOTO, AUDIO, VIDEO
- **MediaRole:** GALLERY, GALLERY_VIDEO, MOMENT, NARRATION, REACTION
- **PaymentStatus:** PENDING, APPROVED, REJECTED, EXPIRED
- **TokenPurpose:** RESUME, EDIT
- **ReactionKind:** TEXT, AUDIO

---

## Segurança

- **Sessions:** HMAC-SHA256, httpOnly cookies
- **Magic Links:** 32-byte random, SHA-256 hashed, single-use
- **PIN:** Scrypt com salt aleatório, janela de 24h
- **Webhook:** Verificação HMAC-SHA256 (Mercado Pago)
- **Media:** URLs assinadas com TTL
- **Validação:** Schemas Zod em todos os inputs
- **Rate Limiting:** Cotas de IA por IP
- **Autorização:** Verificação de ownership antes de mutações
- **Timing-Safe:** Comparações constantes para prevenir timing attacks

---

## Ocasiões Configuradas (6)

Cada ocasião define: perguntas de entrevista, sugestões de momentos, tons de IA, configuração de narrator, temas disponíveis, tipo de contador e demo story.

| Ocasião | Slug | Contador |
|---------|------|----------|
| Casal | casal | Tempo juntos |
| Mães | maes | Dias desde |
| Pais | pais | Dias desde |
| Natal | natal | Countdown |
| Amizade | amizade | Dias desde |
| Aniversário | aniversario | Idade |

---

## Server Actions

| Arquivo | Actions |
|---------|---------|
| story.ts | createOrGetDraft, updateDraftFields, requestUploadUrl, registerMedia, deleteMedia |
| moments.ts | addMoment, updateMoment, reorderMoments, deleteMoment, unlockSealedMoment |
| checkout.ts | createCheckoutPix (validação, promo codes, Payment record) |
| ai.ts | generateMagicDraft, generateMomentRewrites, generateNarrativeArc |
| reaction.ts | submitReaction, fetchReactions |
| magic-link.ts | sendResumeLink, sendEditLink |
| pin.ts | submitPin |
| consent.ts | updateConsent |
| _shared.ts | authorizeStoryMutation, revalidateStoryIfPaid |

---

## Testes

- **Unit:** Vitest (session, PIN, plans, magic-token, AI quota)
- **Component:** React Testing Library
- **E2E:** Playwright (fluxos completos)
- **Mocks:** MSW (Mock Service Worker)

---

## Resumo Numérico

| Métrica | Valor |
|---------|-------|
| Temas visuais | 11 (6 claros, 5 escuros) |
| Google Fonts | 22 (11 pares display+body) |
| Animações CSS de fundo | 12 |
| Timeline styles | 8 implementados |
| Ocasiões | 6 |
| Planos de pagamento | 3 |
| Server Actions | 15+ |
| Componentes | 30+ |
| Páginas/Rotas | 10+ |
| Integrações externas | 8 (MercadoPago, Firebase, Resend, Gemini, OpenAI, PostHog, Meta, Sentry) |
| Tabelas no banco | 7 |
