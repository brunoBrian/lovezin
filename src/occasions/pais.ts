import type { OccasionConfig } from "./schema";

export const paisOccasion: OccasionConfig = {
  id: "pais",
  label: "Dia dos Pais",
  copy: {
    heroTitle: "Transforme as histórias com o seu pai em uma homenagem que fica",
    heroSubtitle:
      "Reúna fotos, ensinamentos, piadas clássicas e momentos lado a lado em uma página feita sob medida para ele abrir no celular.",
    recipientLabel: "Para qual pai é essa homenagem?",
    creatorLabel: "Quem está preparando esse presente?",
    dedicationPlaceholder:
      "Diga o que você admira nele — o exemplo no dia a dia, o apoio silencioso ou uma lembrança que você leva para a vida.",
    ctaLabel: "Criar homenagem para meu pai",
  },
  fields: {
    recipientNames: {
      min: 1,
      max: 1,
      label: "Nome do seu pai",
    },
    creatorName: true,
  },
  counter: {
    kind: "days-since",
    label: "Dias desde o Dia dos Pais",
  },
  themes: ["classico", "cinema", "polaroid", "noite-estrelada", "jardim", "aurora", "lavanda", "oceano", "rustico", "galaxia"],
  defaultTheme: "classico",
  interview: [
    {
      id: "father-name",
      prompt: "Qual é o nome do seu pai — ou como você o chama?",
      placeholder: "Ex.: Seu Roberto, Pai, Paizão...",
      helperText: "Esse nome aparece em destaque na capa da homenagem.",
      required: true,
      inputType: "text",
      field: "recipientNames",
    },
    {
      id: "creator-name",
      prompt: "Quem está assinando esse presente?",
      placeholder: "Ex.: Lucas (ou Lucas e Marina)",
      helperText: "Pode ser o seu nome ou de todos os filhos.",
      required: false,
      inputType: "text",
      field: "creatorName",
    },
    {
      id: "shared-ritual",
      prompt: "Qual programa ou hábito de vocês dois sempre vem à cabeça?",
      placeholder: "Assar carne no domingo, assistir ao jogo juntos, ir de carro ouvindo música antiga...",
      required: true,
      inputType: "textarea",
      field: "intro",
    },
    {
      id: "father-example",
      prompt: "O que ele te ensinou — mais pelo exemplo do que por palavras?",
      placeholder: "Cumprir a palavra, tratar todo mundo com respeito, nunca deixar ninguém na mão...",
      required: true,
      inputType: "textarea",
      field: "epilogue",
    },
    {
      id: "dedication",
      prompt: "Qual mensagem você quer deixar para ele ler hoje?",
      placeholder: "Obrigado por caminhar ao meu lado e por tudo o que você me ensinou...",
      required: true,
      inputType: "textarea",
      field: "dedication",
    },
  ],
  magicDraftQuestions: [
    {
      id: "magic-pais-taught",
      prompt: "Qual foi a primeira coisa marcante que ele te ensinou a fazer?",
      placeholder: "Ex.: Andar de bicicleta na praça, dirigir no estacionamento vazio, consertar uma tomada...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-pais-sunday",
      prompt: "Como é um domingo clássico ao lado dele?",
      placeholder: "Ex.: Rádio ligado cedo, café passado forte e ele contando a mesma história da juventude...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-pais-joke",
      prompt: "Qual mania, piada ou bordão dele todo mundo reconhece de longe?",
      placeholder: "Ex.: Perguntar 'é pavê ou pacumê' ou chegar 40 minutos antes no aeroporto...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-pais-support",
      prompt: "Lembra de um dia em que ele apareceu exatamente quando você mais precisava?",
      placeholder: "Ex.: Quando meu carro quebrou de noite e ele atravessou a cidade em 20 minutos...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-pais-pride",
      prompt: "O que você mais tem orgulho de contar sobre o seu pai?",
      placeholder: "Ex.: A honestidade dele e o jeito calmo de resolver qualquer problema...",
      required: true,
      inputType: "textarea",
    },
  ],
  momentSuggestions: [
    "O dia em que ele me ensinou algo inesquecível",
    "Nosso programa clássico de fim de semana",
    "Uma foto antiga que mostra tudo",
    "O conselho curto que eu nunca esqueci",
    "A piada ou mania que só ele tem",
    "Quando ele apareceu na hora certa",
    "O exemplo que eu levo para a vida",
    "Um brinde à história dele",
  ],
  ai: {
    tones: [
      {
        id: "admiracao",
        label: "Respeito e admiração",
        description: "Firme, caloroso e sincero, destacando caráter, presença e parceria.",
      },
      {
        id: "bem-humorado",
        label: "Bem-humorado",
        description: "Leve e cúmplice, trazendo as piadas, manias e resenhas de pai.",
      },
      {
        id: "direto",
        label: "Direto e verdadeiro",
        description: "Sem rodeios nem melodrama — palavras simples que emocionam de verdade.",
      },
      {
        id: "poetico",
        label: "Nostálgico e sensível",
        description: "Valoriza a passagem do tempo, as mãos trabalhadoras e as memórias de infância.",
      },
    ],
    narratorBrief:
      "Escreva em português do Brasil genuíno, firme e afetuoso, homenageando o pai pelos gestos concretos, ensinamentos práticos e histórias reais vividas juntos. Evite clichês genéricos de 'super-herói' e prefira cenas reais: conversas no carro, domingos, apoios silenciosos e bom humor.",
    examples: [
      {
        input:
          "Ele não era de falar muito 'eu te amo', mas sempre enchia o tanque do meu carro antes de eu viajar e conferia os pneus.",
        output:
          "Ele nunca precisou de grandes discursos para mostrar cuidado. Bastava eu avisar que ia pegar estrada para encontrar o tanque cheio e os pneus calibrados — o jeito silencioso dele de dizer 'vai tranquilo, eu cuido de você'.",
      },
      {
        input:
          "Me levou no estádio pela primeira vez quando eu tinha 7 anos e comprou amendoim na arquibancada.",
        output:
          "Aos sete anos, o placar do jogo já nem importa na memória. O que ficou foi o barulho da arquibancada, o saquinho de amendoim dividido entre nós dois e a sensação de estar no melhor lugar do mundo só por estar sentado ao lado dele.",
      },
    ],
  },
  surprise: {
    envelopeCopy: "Guardamos aqui algumas das melhores histórias que vivemos ao seu lado.",
    climaxCopy: "Obrigado por estar presente em cada capítulo da nossa história.",
  },
  demoStoryId: "demo-pais",
};
