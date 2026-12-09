import type { OccasionConfig } from "./schema";

export const aniversarioOccasion: OccasionConfig = {
  id: "aniversario",
  label: "Aniversário",
  copy: {
    heroTitle: "Crie um presente de aniversário que emociona muito mais que uma mensagem",
    heroSubtitle:
      "Reúna fotos marcantes, fases da vida, música especial e votos sinceros em uma página personalizada para celebrar o novo ciclo.",
    recipientLabel: "Quem está fazendo aniversário?",
    creatorLabel: "Quem está preparando esse presente?",
    dedicationPlaceholder:
      "Escreva seus votos para o novo ano de vida — o que você admira nessa pessoa e o que deseja para o próximo capítulo.",
    ctaLabel: "Criar presente de aniversário",
  },
  fields: {
    recipientNames: {
      min: 1,
      max: 1,
      label: "Nome do(a) aniversariante",
    },
    creatorName: true,
    counterDateLabel: "Data de nascimento",
  },
  counter: {
    kind: "age",
    label: "Celebrando sua história",
  },
  themes: ["polaroid", "noite-estrelada", "classico", "cinema", "aurora", "lavanda", "jardim", "oceano", "rustico", "galaxia"],
  defaultTheme: "polaroid",
  interview: [
    {
      id: "birthday-person",
      prompt: "Qual é o nome do(a) aniversariante?",
      placeholder: "Ex.: Mariana",
      helperText: "Use o nome ou apelido pelo qual todo mundo comemora com ela(e).",
      required: true,
      inputType: "text",
      field: "recipientNames",
    },
    {
      id: "birth-date",
      prompt: "Qual é a data de nascimento?",
      placeholder: "Ex.: 18/09/1996",
      helperText: "Opcional — usada para exibir a celebração da idade na página.",
      required: false,
      inputType: "date",
      field: "counterStartAt",
    },
    {
      id: "best-trait",
      prompt: "O que torna essa pessoa inesquecível para quem convive com ela?",
      placeholder: "A energia quando entra na sala, o jeito generoso de ouvir, o humor que melhora qualquer dia...",
      required: true,
      inputType: "textarea",
      field: "intro",
    },
    {
      id: "year-memory",
      prompt: "Qual momento recente ou fase da vida dela(e) você mais gostou de acompanhar?",
      placeholder: "Uma virada de chave, uma conquista, uma viagem ou um dia simples que ficou marcado...",
      required: true,
      inputType: "textarea",
      field: "epilogue",
    },
    {
      id: "dedication",
      prompt: "O que você deseja para esse novo ciclo que está começando hoje?",
      placeholder: "Que esse novo ano seja leve, corajoso e cheio de motivos para brindar...",
      required: true,
      inputType: "textarea",
      field: "dedication",
    },
  ],
  magicDraftQuestions: [
    {
      id: "magic-aniversario-essence",
      prompt: "Como você descreveria o jeito dessa pessoa em uma cena do dia a dia?",
      placeholder: "Ex.: Sempre com um café na mão, animando todo mundo antes mesmo das 9h...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-aniversario-proud",
      prompt: "Qual conquista ou mudança recente dela(e) te deixou super feliz?",
      placeholder: "Ex.: Ter se mudado de cidade para seguir o projeto que sempre quis...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-aniversario-funny",
      prompt: "Qual história divertida com ela(e) sempre rende boas risadas?",
      placeholder: "Ex.: O aniversário em que a vela não apagava e a gente quase perdeu a hora do restaurante...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-aniversario-memory",
      prompt: "Qual memória vocês dividiram que você faz questão de colocar nessa homenagem?",
      placeholder: "Ex.: A tarde na praia conversando sobre planos para o futuro...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-aniversario-wish",
      prompt: "O que você deseja que aconteça nesse novo ano de vida dela(e)?",
      placeholder: "Ex.: Muita saúde, novos lugares carimbados no passaporte e paz no coração...",
      required: true,
      inputType: "textarea",
    },
  ],
  momentSuggestions: [
    "Um retrato do seu jeito único",
    "Uma memória que sempre me faz sorrir",
    "Uma conquista que deu orgulho de ver",
    "Um momento marcante do último ano",
    "A história engraçada que ninguém esquece",
    "Uma foto que merece ficar na moldura",
    "Por que é tão bom ter você por perto",
    "Brindando ao seu novo ciclo",
  ],
  ai: {
    tones: [
      {
        id: "celebratorio",
        label: "Festivo e vibrante",
        description: "Alto-astral, luminoso e cheio de energia boa para celebrar o novo ciclo.",
      },
      {
        id: "afetuoso",
        label: "Afetuoso e próximo",
        description: "Carinhoso e pessoal, celebrando quem a pessoa é nos detalhes reais.",
      },
      {
        id: "bem-humorado",
        label: "Leve e divertido",
        description: "Espontâneo e bem-humorado, destacando histórias boas e a personalidade dela(e).",
      },
      {
        id: "poetico",
        label: "Sensível e inspirador",
        description: "Olha com beleza para o caminho já percorrido e para o capítulo que começa.",
      },
    ],
    narratorBrief:
      "Escreva em português do Brasil vibrante, afetuoso e pessoal, celebrando a vida, a personalidade e as conquistas reais do(a) aniversariante. Evite votos genéricos como 'muita paz, saúde e sucesso'; transforme os detalhes reais informados em uma homenagem viva e memorável.",
    examples: [
      {
        input:
          "A Mari passou o ano inteiro estudando pro concurso, abriu mão de vários fins de semana e passou em terceiro lugar.",
        output:
          "Esse último ciclo teve mesa cheia de apostilas, domingos silenciosos e uma disciplina que impressionava de perto. Ver o nome da Mari lá em cima, em terceiro lugar, foi a prova mais bonita do que acontece quando ela decide ir até o fim.",
      },
      {
        input:
          "Ele sempre lembra do aniversário de todo mundo e faz questão de cantar parabéns nem que seja com um bolinho de padaria.",
        output:
          "Quem convive com ele sabe: nenhuma data passa em branco. Nem que seja com um bolinho de padaria e uma vela improvisada, ele sempre dá um jeito de fazer os outros se sentirem celebrados — hoje é a nossa vez de retribuir.",
      },
    ],
  },
  surprise: {
    envelopeCopy: "Alguém reuniu motivos de sobra para celebrar a sua vida hoje.",
    climaxCopy: "Que este novo ciclo seja cheio de histórias inesquecíveis.",
  },
  demoStoryId: "demo-aniversario",
};
