import type { OccasionConfig } from "./schema";

export const amizadeOccasion: OccasionConfig = {
  id: "amizade",
  label: "Amizade",
  copy: {
    heroTitle: "Celebre a amizade que virou família em uma página só de vocês",
    heroSubtitle:
      "Junte fotos, piadas internas, perrengues inesquecíveis e uma dedicatória sincera para mandar no WhatsApp e emocionar de verdade.",
    recipientLabel: "Para quem é essa homenagem de amizade?",
    creatorLabel: "Quem está preparando esse presente?",
    dedicationPlaceholder:
      "Escreva o que faz essa amizade ser rara — uma piada que só vocês entendem ou um obrigado por estar sempre por perto.",
    ctaLabel: "Criar história da nossa amizade",
  },
  fields: {
    recipientNames: {
      min: 1,
      max: 2,
      label: "Nome(s) da amizade",
    },
    creatorName: true,
    counterDateLabel: "Quando essa amizade começou?",
  },
  counter: {
    kind: "time-together",
    label: "Anos de amizade",
  },
  themes: ["polaroid", "classico", "cinema", "noite-estrelada", "lavanda", "aurora", "jardim", "oceano", "rustico", "galaxia"],
  defaultTheme: "polaroid",
  interview: [
    {
      id: "friend-names",
      prompt: "Qual é o nome da pessoa (ou de vocês dois/duas)?",
      placeholder: "Ex.: Júlia (ou Júlia e Bia)",
      helperText: "Pode colocar só o nome da sua amiga/amigo ou os dois nomes juntos.",
      required: true,
      inputType: "text",
      field: "recipientNames",
    },
    {
      id: "friendship-start",
      prompt: "Quando essa amizade começou?",
      placeholder: "Ex.: 03/03/2016",
      helperText: "Opcional — pode ser uma data aproximada do colégio, faculdade ou trabalho.",
      required: false,
      inputType: "date",
      field: "counterStartAt",
    },
    {
      id: "how-started",
      prompt: "Como vocês se tornaram inseparáveis?",
      placeholder: "Um trabalho em dupla, uma fila interminável, uma conversa aleatória que durou horas...",
      required: true,
      inputType: "textarea",
      field: "intro",
    },
    {
      id: "best-thing",
      prompt: "O que você mais valoriza nessa amizade hoje?",
      placeholder: "Poder ficar sem se falar uma semana e retomar do mesmo ponto, a sinceridade, o apoio sem julgamento...",
      required: true,
      inputType: "textarea",
      field: "epilogue",
    },
    {
      id: "dedication",
      prompt: "Qual recado final você quer deixar para essa pessoa guardar?",
      placeholder: "Obrigado por ser a pessoa para quem eu mando áudio de 8 minutos sem medo...",
      required: true,
      inputType: "textarea",
      field: "dedication",
    },
  ],
  magicDraftQuestions: [
    {
      id: "magic-amizade-origin",
      prompt: "Onde e como vocês se conheceram?",
      placeholder: "Ex.: No primeiro dia de estágio, quando ninguém sabia mexer na impressora...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-amizade-chaos",
      prompt: "Qual perrengue épico virou a melhor história de vocês?",
      placeholder: "Ex.: Quando perdemos o último metrô depois do show e voltamos comendo pastel de madrugada...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-amizade-inside-joke",
      prompt: "Qual piada interna ou expressão só faz sentido entre vocês?",
      placeholder: "Ex.: Olhar um para o outro e falar 'vai dar tudo certo' quando claramente não vai...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-amizade-support",
      prompt: "Lembra de um momento em que essa amizade segurou sua mão de verdade?",
      placeholder: "Ex.: Quando passei por um término difícil e ela apareceu com açaí sem eu nem pedir...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-amizade-future",
      prompt: "O que vocês ainda têm que fazer juntos(as)?",
      placeholder: "Ex.: Aquela viagem de fim de semana que a gente promete há três anos...",
      required: true,
      inputType: "textarea",
    },
  ],
  momentSuggestions: [
    "Como a gente se conheceu",
    "O perrengue que virou lenda",
    "A piada interna que ninguém mais entende",
    "O dia em que você esteve lá por mim",
    "Nosso rolê mais inesquecível",
    "Uma foto que resume a nossa energia",
    "Conversas de madrugada que salvaram o dia",
    "O que a gente ainda vai aprontar",
  ],
  ai: {
    tones: [
      {
        id: "divertido",
        label: "Divertido e espontâneo",
        description: "Leve, cúmplice e cheio de humor, como uma boa conversa entre melhores amigos.",
      },
      {
        id: "cumplice",
        label: "Parceria e cumplicidade",
        description: "Equilibra risadas e gratidão por quem conhece você sem precisar explicar muito.",
      },
      {
        id: "nostalgico",
        label: "Nostálgico",
        description: "Revive fases, viagens e memórias que atravessaram os anos juntos.",
      },
      {
        id: "sincero",
        label: "Sincero e direto",
        description: "Afeto sem exageros — daquele jeito verdadeiro que dá um nó bom na garganta.",
      },
    ],
    narratorBrief:
      "Escreva em português do Brasil leve, cúmplice e autêntico, celebrando uma amizade real com suas histórias, perrengues e apoio mútuo. Evite tom romântico ou clichês de frase pronta; capture a naturalidade de quem ri junto e aparece na hora que precisa.",
    examples: [
      {
        input:
          "A gente se conheceu no primeiro período da faculdade porque os dois chegaram atrasados na mesma aula.",
        output:
          "A amizade começou do jeito mais honesto possível: nós dois ofegantes na porta da sala, atrasados para a mesma aula do primeiro período. De lá para cá, os horários melhoraram pouco, mas a parceria só ficou mais forte.",
      },
      {
        input:
          "No dia em que fui demitido ele veio aqui em casa com pizza e ficou jogando videogame comigo até eu esquecer do mundo.",
        output:
          "Tem amigo que manda mensagem bonita e tem amigo que aparece na campainha com uma caixa de pizza e dois controles. Naquele dia difícil, não houve discurso — só presença, risada boba e a certeza de que eu não estava sozinho.",
      },
    ],
  },
  surprise: {
    envelopeCopy: "Separei umas provas de que nossa amizade merece ficar guardada pra sempre.",
    climaxCopy: "Que a nossa amizade renda muitos outros capítulos inesquecíveis.",
  },
  demoStoryId: "demo-amizade",
};
