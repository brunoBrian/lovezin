import type { OccasionConfig } from "./schema";

export const meuPetOccasion: OccasionConfig = {
  id: "meu-pet",
  label: "Meu Pet",
  copy: {
    heroTitle: "Seu pet merece essa homenagem",
    heroSubtitle:
      "Reúna as melhores lembranças com seu companheiro de quatro patas em uma história para guardar para sempre.",
    recipientLabel: "Qual o nome do pet?",
    creatorLabel: "Seu nome (quem está criando)",
    dedicationPlaceholder:
      "Escreva uma mensagem especial para celebrar seu pet...",
    ctaLabel: "Criar história do meu pet",
  },
  fields: {
    recipientNames: {
      min: 1,
      max: 1,
      label: "Nome do pet",
    },
    creatorName: true,
    counterDateLabel: "Desde quando estão juntos?",
  },
  counter: {
    kind: "time-together",
    label: "Juntos há",
  },
  themes: [
    "polaroid",
    "classico",
    "cinema",
    "noite-estrelada",
    "jardim",
    "lavanda",
    "aurora",
    "oceano",
    "rustico",
    "galaxia",
  ],
  defaultTheme: "polaroid",
  interview: [
    {
      id: "pet-name",
      prompt: "Qual o nome do seu pet?",
      placeholder: "Ex.: Thor, Luna, Pipoca",
      required: true,
      inputType: "text",
      field: "recipientNames",
    },
    {
      id: "pet-since",
      prompt: "Desde quando estão juntos?",
      placeholder: "Ex.: 15/03/2021",
      helperText: "Data da adoção ou de quando ele(a) chegou na sua vida.",
      required: false,
      inputType: "date",
      field: "counterStartAt",
    },
    {
      id: "pet-arrival",
      prompt: "Como ele(a) chegou na sua vida?",
      placeholder:
        "Adotei de um abrigo, ganhei de presente, encontrei na rua...",
      required: true,
      inputType: "textarea",
      field: "intro",
    },
    {
      id: "pet-message",
      prompt: "O que você mais quer dizer para celebrar seu pet?",
      placeholder:
        "Obrigado por me receber na porta como se eu fosse a melhor pessoa do mundo...",
      required: true,
      inputType: "textarea",
      field: "dedication",
    },
    {
      id: "pet-impact",
      prompt: "O que mudou na sua vida desde que ele(a) chegou?",
      placeholder:
        "A casa ficou mais barulhenta, mas meu coração ficou mais cheio...",
      required: true,
      inputType: "textarea",
      field: "epilogue",
    },
  ],
  magicDraftQuestions: [
    {
      id: "magic-arrival",
      prompt: "Como o(a) seu pet chegou na sua vida?",
      placeholder:
        "Ex.: Fui no abrigo só pra olhar e saí de lá com ele no colo...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-habit",
      prompt: "Qual a mania mais engraçada dele(a)?",
      placeholder:
        "Ex.: Ele deita de barriga pra cima quando quer carinho e fica olhando até eu ir...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-nickname",
      prompt: "Qual o apelido carinhoso que ele(a) ganhou?",
      placeholder: "Ex.: Gordinho, Pestinha, Bebê peludo...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-memory",
      prompt: "Qual momento com ele(a) você nunca vai esquecer?",
      placeholder:
        "Ex.: O dia que ele aprendeu a sentar e eu chorei de orgulho...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-impact",
      prompt: "O que mudou na sua vida desde que ele(a) chegou?",
      placeholder:
        "Ex.: Aprendi a ter paciência e a amar sem esperar nada em troca...",
      required: true,
      inputType: "textarea",
    },
  ],
  momentSuggestions: [
    "O dia que chegou em casa",
    "A primeira travessura",
    "O passeio inesquecível",
    "A mania que só ele(a) tem",
    "A primeira vez no veterinário",
    "O cantinho favorito da casa",
    "O dia que conquistou toda a família",
    "O momento em que você soube que era amor",
  ],
  ai: {
    tones: [
      {
        id: "divertido",
        label: "Divertido",
        description:
          "Leve, bem-humorado, cheio de carinho travesso.",
      },
      {
        id: "afetuoso",
        label: "Afetuoso",
        description:
          "Terno, emotivo, como falar com quem ama de verdade.",
      },
      {
        id: "nostalgico",
        label: "Nostálgico",
        description:
          "Relembrando as fases, do filhote ao companheiro de hoje.",
      },
      {
        id: "gratidao",
        label: "Gratidão",
        description:
          "Focado no quanto o pet transformou sua vida.",
      },
    ],
    narratorBrief:
      "Escreva em português brasileiro natural e afetuoso. A história é uma homenagem ao pet — o tom deve ser leve, humano e genuíno, como quem conversa sobre o melhor amigo. Evite antropomorfização exagerada.",
    examples: [
      {
        input:
          "Ele chegou filhote, cabia na minha mão. Agora dorme no sofá inteiro.",
        output:
          "Cabia na palma da mão e já cabia no coração inteiro. Hoje toma o sofá, a cama e cada pedaço da rotina — e ninguém reclama, porque a casa só ficou completa quando ele chegou.",
      },
      {
        input:
          "Ela sempre late pro entregador mas tem medo de trovão e se esconde atrás de mim.",
        output:
          "Corajosa o suficiente para enfrentar qualquer entregador, mas quando o céu resolve trovejar, o esconderijo favorito é atrás de quem ela mais confia. É assim que a gente sabe: proteger é uma via de mão dupla.",
      },
    ],
  },
  surprise: {
    envelopeCopy: "Alguém preparou uma surpresa especial",
    climaxCopy: "Obrigado por cada dia ao seu lado.",
  },
  demoStoryId: "demo-meu-pet",
};
