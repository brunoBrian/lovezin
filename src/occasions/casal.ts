import type { OccasionConfig } from "./schema";

export const casalOccasion: OccasionConfig = {
  id: "casal",
  label: "Casal",
  copy: {
    heroTitle: "Transforme a história de vocês em um presente inesquecível",
    heroSubtitle:
      "Reúna fotos, momentos marcantes, música e uma dedicatória em uma página eterna para abrir no celular.",
    recipientLabel: "Para quem é essa história?",
    creatorLabel: "Quem está preparando esse presente?",
    dedicationPlaceholder:
      "Escreva algo que só vocês dois entendem — um agradecimento, uma promessa ou o que você sente hoje.",
    ctaLabel: "Criar nossa história",
  },
  fields: {
    recipientNames: {
      min: 2,
      max: 2,
      label: "Nomes do casal",
    },
    creatorName: true,
    counterDateLabel: "Quando a história de vocês começou?",
  },
  counter: {
    kind: "time-together",
    label: "Juntos há",
  },
  themes: ["classico", "polaroid", "cinema", "noite-estrelada", "lavanda", "jardim", "aurora", "oceano", "rustico", "galaxia"],
  defaultTheme: "classico",
  interview: [
    {
      id: "names",
      prompt: "Qual é o nome de vocês dois?",
      placeholder: "Ex.: Ana e Lucas",
      helperText: "Use os nomes ou apelidos como vocês gostam de se chamar.",
      required: true,
      inputType: "text",
      field: "recipientNames",
    },
    {
      id: "start-date",
      prompt: "Qual data marca o começo dessa história?",
      placeholder: "Ex.: 14/06/2021",
      helperText: "Pode ser o primeiro encontro, o pedido de namoro ou o casamento.",
      required: false,
      inputType: "date",
      field: "counterStartAt",
    },
    {
      id: "first-memory",
      prompt: "Qual foi o primeiro momento em que você pensou: 'é diferente'?",
      placeholder: "Conte uma cena curta, um detalhe ou uma conversa daquele dia...",
      required: true,
      inputType: "textarea",
      field: "intro",
    },
    {
      id: "favorite-detail",
      prompt: "O que você mais admira nessa pessoa no dia a dia?",
      placeholder: "Um jeito de rir, um cuidado pequeno, uma mania que você ama...",
      required: true,
      inputType: "textarea",
      field: "epilogue",
    },
    {
      id: "dedication",
      prompt: "Se pudesse deixar uma última frase para ela ler hoje, qual seria?",
      placeholder: "Obrigado por dividir a vida comigo...",
      required: true,
      inputType: "textarea",
      field: "dedication",
    },
  ],
  magicDraftQuestions: [
    {
      id: "magic-how-met",
      prompt: "Como vocês se conheceram?",
      placeholder: "Ex.: Numa cafeteria perto da faculdade, num dia de chuva...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-turning-point",
      prompt: "Qual momento mudou tudo entre vocês?",
      placeholder: "Ex.: A primeira viagem juntos para o litoral...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-funny",
      prompt: "Qual perrengue ou piada interna sempre faz vocês rirem?",
      placeholder: "Ex.: Quando erramos o caminho e acabamos jantando pão de queijo no posto...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-admire",
      prompt: "O que você mais ama no jeito dela(e) ser?",
      placeholder: "Ex.: A calma nos dias difíceis e o abraço que resolve tudo...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-future",
      prompt: "Qual sonho vocês ainda querem viver juntos?",
      placeholder: "Ex.: Conhecer o Sul de carro e adotar um cachorro...",
      required: true,
      inputType: "textarea",
    },
  ],
  momentSuggestions: [
    "Como tudo começou",
    "O primeiro encontro",
    "A primeira foto juntos",
    "Nossa primeira viagem",
    "O perrengue que virou história boa",
    "Um dia comum que virou favorito",
    "Uma conquista que celebramos juntos",
    "O que ainda vamos viver",
  ],
  ai: {
    tones: [
      {
        id: "romantico",
        label: "Romântico",
        description: "Afetuoso, íntimo e caloroso, sem clichês exagerados.",
      },
      {
        id: "divertido",
        label: "Leve e divertido",
        description: "Bem-humorado, espontâneo e com cumplicidade de casal.",
      },
      {
        id: "poetico",
        label: "Poético",
        description: "Delicado e imagético, valorizando pequenos detalhes do cotidiano.",
      },
      {
        id: "direto",
        label: "Simples e sincero",
        description: "Frases curtas, diretas e verdadeiras, como uma conversa de perto.",
      },
    ],
    narratorBrief:
      "Escreva em português do Brasil natural, íntimo e humano, preservando os fatos e detalhes reais informados pelo casal. Evite clichês genéricos de cartão pronto e mantenha cada trecho curto e gostoso de ler no celular.",
    examples: [
      {
        input: "Nos conhecemos no aniversário da Paula, ficamos conversando na cozinha até 3h da manhã.",
        output:
          "A festa acontecia na sala, mas a nossa história começou na cozinha. Entre risadas baixas e assuntos que não acabavam, vimos o relógio passar das três sem nem perceber.",
      },
      {
        input: "Primeira viagem pra Ubatuba, choveu os 3 dias mas jogamos baralho e rimos muito.",
        output:
          "A previsão prometia sol, mas Ubatuba nos deu três dias de chuva e o melhor plano B possível: cartas espalhadas na mesa, café quente e a certeza de que o lugar nunca importa tanto quanto a companhia.",
      },
    ],
  },
  surprise: {
    envelopeCopy: "Alguém guardou uma parte da história de vocês aqui dentro.",
    climaxCopy: "Que a nossa história continue sendo escrita todos os dias.",
  },
  demoStoryId: "demo-casal",
};
