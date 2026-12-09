import type { OccasionConfig } from "./schema";

export const maesOccasion: OccasionConfig = {
  id: "maes",
  label: "Dia das Mães",
  copy: {
    heroTitle: "Guarde tudo o que sua mãe fez por você em um presente eterno",
    heroSubtitle:
      "Reúna fotos de família, memórias da infância, conselhos que ficaram e uma carta para ela reler sempre que quiser.",
    recipientLabel: "Para qual mãe é essa homenagem?",
    creatorLabel: "Quem está preparando esse presente?",
    dedicationPlaceholder:
      "Escreva o que às vezes falta tempo para dizer — um agradecimento, uma lembrança de infância ou o quanto ela é casa para você.",
    ctaLabel: "Criar homenagem para minha mãe",
  },
  fields: {
    recipientNames: {
      min: 1,
      max: 1,
      label: "Nome da sua mãe",
    },
    creatorName: true,
  },
  counter: {
    kind: "days-since",
    label: "Dias desde o Dia das Mães",
  },
  themes: ["classico", "polaroid", "noite-estrelada", "cinema", "lavanda", "jardim", "aurora", "oceano", "rustico", "galaxia"],
  defaultTheme: "classico",
  interview: [
    {
      id: "mother-name",
      prompt: "Qual é o nome da sua mãe — ou como você gosta de chamá-la?",
      placeholder: "Ex.: Dona Helena, Mãe, Mainha...",
      helperText: "Use o nome ou apelido carinhoso que vai aparecer no título da página.",
      required: true,
      inputType: "text",
      field: "recipientNames",
    },
    {
      id: "creator-name",
      prompt: "Como você quer assinar essa homenagem?",
      placeholder: "Ex.: Com amor, Camila (ou Camila e Pedro)",
      helperText: "Pode ser só o seu nome ou dos irmãos juntos.",
      required: false,
      inputType: "text",
      field: "creatorName",
    },
    {
      id: "childhood-memory",
      prompt: "Qual lembrança da infância sempre volta quando você pensa nela?",
      placeholder: "O cheiro do café na cozinha, ela esperando no portão da escola, uma música no carro...",
      required: true,
      inputType: "textarea",
      field: "intro",
    },
    {
      id: "mother-lesson",
      prompt: "Que conselho ou jeito dela você percebe que carrega em você hoje?",
      placeholder: "Uma frase que ela sempre repete, a calma nos momentos difíceis, o cuidado com todo mundo...",
      required: true,
      inputType: "textarea",
      field: "epilogue",
    },
    {
      id: "dedication",
      prompt: "Se ela pudesse guardar uma frase sua no bolso hoje, qual seria?",
      placeholder: "Obrigado por ser meu porto seguro em todas as fases...",
      required: true,
      inputType: "textarea",
      field: "dedication",
    },
  ],
  magicDraftQuestions: [
    {
      id: "magic-maes-home",
      prompt: "Qual detalhe da casa ou da rotina dela tem cheiro de acolhimento para você?",
      placeholder: "Ex.: O bolo de cenoura no domingo à tarde e a toalha bordada na mesa...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-maes-care",
      prompt: "Conte um momento em que ela segurou a barra por você.",
      placeholder: "Ex.: Quando fiquei doente na faculdade e ela pegou ônibus de madrugada para cuidar de mim...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-maes-phrase",
      prompt: "Qual frase clássica dela hoje faz você sorrir quando lembra?",
      placeholder: "Ex.: 'Leva um casaco que vai esfriar' ou 'Me avisa quando chegar'...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-maes-laugh",
      prompt: "Qual história divertida de vocês duas/dois a família inteira lembra?",
      placeholder: "Ex.: O dia em que tentamos fazer empadão juntas e a cozinha ficou toda de farinha...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-maes-thanks",
      prompt: "Pelo que você quer agradecer a ela hoje que talvez nunca tenha dito direito?",
      placeholder: "Ex.: Por nunca desistir dos meus sonhos mesmo quando eu duvidei...",
      required: true,
      inputType: "textarea",
    },
  ],
  momentSuggestions: [
    "Uma memória de infância que nunca apaga",
    "A receita de família com o tempero dela",
    "O conselho que eu só entendi depois de crescer",
    "Um dia difícil em que o abraço dela resolveu tudo",
    "A frase que ela repete até hoje",
    "Uma foto antiga que eu amo revisitar",
    "O que eu herdei do jeito dela",
    "Obrigado por ser casa",
  ],
  ai: {
    tones: [
      {
        id: "carinhoso",
        label: "Carinhoso e acolhedor",
        description: "Quente, afetivo e próximo, como um abraço demorado na sala de casa.",
      },
      {
        id: "gratidao",
        label: "Cheio de gratidão",
        description: "Reconhece a entrega, os gestos silenciosos e o cuidado ao longo da vida.",
      },
      {
        id: "leve",
        label: "Leve e sorridente",
        description: "Valoriza as manias, frases clássicas e histórias boas de rir em família.",
      },
      {
        id: "poetico",
        label: "Sensível e poético",
        description: "Delicado nos detalhes cotidianos — cheiros, vozes, mãos e memórias de casa.",
      },
    ],
    narratorBrief:
      "Escreva em português do Brasil afetuoso, verdadeiro e familiar, celebrando a mãe pelos gestos concretos e lembranças reais contadas pelo filho ou filha. Evite frases prontas de propaganda de Dia das Mães; valorize detalhes do dia a dia, receitas, conselhos e o vínculo real.",
    examples: [
      {
        input:
          "Toda vez que eu ia viajar ela colocava um bilhete na mala e mandava mensagem perguntando se eu já tinha almoçado.",
        output:
          "Antes mesmo de fechar o zíper da mala, eu já sabia que encontraria um bilhete dobrado no meio das roupas. E mal o ônibus pegava a estrada, chegava a mensagem de sempre: se eu já tinha almoçado — o jeito dela de viajar junto, mesmo ficando em casa.",
      },
      {
        input:
          "Ela ficava acordada estudando tabuada comigo na mesa da cozinha até eu aprender, mesmo cansada do trabalho.",
        output:
          "O cansaço do dia inteiro nunca venceu a mesa da cozinha. Entre cadernos abertos e a tabuada repetida em voz alta, ela ficava comigo até cada conta fazer sentido — ensinando muito mais sobre paciência do que sobre matemática.",
      },
    ],
  },
  surprise: {
    envelopeCopy: "Preparamos um pedaço das nossas memórias mais bonitas para você.",
    climaxCopy: "Obrigado por ser o nosso porto seguro em todos os capítulos.",
  },
  demoStoryId: "demo-maes",
};
