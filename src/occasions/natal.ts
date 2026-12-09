import type { OccasionConfig } from "./schema";

export const natalOccasion: OccasionConfig = {
  id: "natal",
  label: "Natal",
  copy: {
    heroTitle: "Reúna o ano da sua família em um presente de Natal inesquecível",
    heroSubtitle:
      "Transforme fotos, momentos marcantes do ano, tradições da ceia e mensagens de carinho em uma retrospectiva para abrir juntos.",
    recipientLabel: "Para quem é esse presente de Natal?",
    creatorLabel: "Quem está preparando essa surpresa?",
    dedicationPlaceholder:
      "Deixe um desejo sincero para o próximo ano e agradeça por quem esteve ao seu lado até aqui.",
    ctaLabel: "Criar presente de Natal",
  },
  fields: {
    recipientNames: {
      min: 1,
      max: 6,
      label: "Nomes de quem vai receber (até 6 pessoas)",
    },
    creatorName: true,
    counterDateLabel: "Data do Natal para a contagem",
  },
  counter: {
    kind: "countdown",
    label: "Contagem para o próximo Natal",
  },
  themes: ["natalino", "classico", "polaroid", "noite-estrelada", "aurora", "jardim", "lavanda", "oceano", "rustico", "galaxia"],
  defaultTheme: "natalino",
  interview: [
    {
      id: "recipients",
      prompt: "Para quem você está preparando esse presente de Natal?",
      placeholder: "Ex.: Família Oliveira, ou Ana, Pedro, Tia Clara e Vó Maria",
      helperText: "Pode ser o nome da família ou até 6 pessoas queridas.",
      required: true,
      inputType: "text",
      field: "recipientNames",
    },
    {
      id: "christmas-date",
      prompt: "Qual data de Natal você quer usar na contagem regressiva?",
      placeholder: "Ex.: 25/12/2026",
      helperText: "Opcional — use 25 de dezembro do próximo Natal para mostrar a contagem.",
      required: false,
      inputType: "date",
      field: "counterStartAt",
    },
    {
      id: "year-highlight",
      prompt: "Qual foi o momento deste ano que mais merece ser lembrado na noite de Natal?",
      placeholder: "Uma viagem em família, uma conquista esperada, um reencontro depois de muito tempo...",
      required: true,
      inputType: "textarea",
      field: "intro",
    },
    {
      id: "family-tradition",
      prompt: "Que tradição ou detalhe das festas de fim de ano tem a cara de vocês?",
      placeholder: "O amigo secreto barulhento, a rabanada da avó, a foto torta na frente da árvore...",
      required: true,
      inputType: "textarea",
      field: "epilogue",
    },
    {
      id: "dedication",
      prompt: "Qual desejo você quer deixar para o ano que está chegando?",
      placeholder: "Que o próximo ano traga saúde, mesa cheia e muitos motivos para celebrar juntos...",
      required: true,
      inputType: "textarea",
      field: "dedication",
    },
  ],
  magicDraftQuestions: [
    {
      id: "magic-natal-highlight",
      prompt: "Qual foi a maior alegria que vocês viveram juntos neste ano?",
      placeholder: "Ex.: A casa nova, o nascimento do sobrinho, a viagem de julho...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-natal-tradition",
      prompt: "O que nunca falta na ceia ou na véspera de Natal de vocês?",
      placeholder: "Ex.: A playlist antiga tocando alto e todo mundo disputando o último pedaço de pavê...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-natal-challenge",
      prompt: "Que momento difícil deste ano deixou vocês ainda mais unidos?",
      placeholder: "Ex.: Quando passamos por uma mudança grande e todo mundo se ajudou...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-natal-funny",
      prompt: "Qual cena engraçada deste ano ainda rende boas risadas?",
      placeholder: "Ex.: O churrasco debaixo de chuva no feriado ou o presente trocado no amigo secreto...",
      required: true,
      inputType: "textarea",
    },
    {
      id: "magic-natal-wish",
      prompt: "O que você deseja viver com essas pessoas no próximo ano?",
      placeholder: "Ex.: Mais domingos sem pressa, uma viagem de praia juntos e muita saúde...",
      required: true,
      inputType: "textarea",
    },
  ],
  momentSuggestions: [
    "O grande destaque do nosso ano",
    "Um reencontro que aqueceu o coração",
    "A tradição que nunca falta no nosso Natal",
    "Uma conquista que celebramos juntos",
    "A foto mais espontânea do ano",
    "O perrengue que virou risada na mesa",
    "Quem esteve presente quando mais importava",
    "Nossos desejos para o próximo ano",
  ],
  ai: {
    tones: [
      {
        id: "acolhedor",
        label: "Acolhedor e familiar",
        description: "Quente, afetivo e com clima de casa cheia e conversa boa à mesa.",
      },
      {
        id: "nostalgico",
        label: "Retrospectiva emocionante",
        description: "Olha para o ano que passou com carinho, gratidão e sentido de jornada.",
      },
      {
        id: "festivo",
        label: "Leve e festivo",
        description: "Alegre, bem-humorado e cheio de energia de celebração de fim de ano.",
      },
      {
        id: "simples",
        label: "Simples e sincero",
        description: "Palavras diretas e verdadeiras, perfeitas para ler em voz alta na ceia.",
      },
    ],
    narratorBrief:
      "Escreva em português do Brasil caloroso, festivo e humano, celebrando os laços de família ou amizade e os momentos reais do ano que passou. Evite frases genéricas de cartão corporativo de 'Boas Festas'; valorize a mesa compartilhada, os reencontros, as tradições reais e a gratidão genuína.",
    examples: [
      {
        input:
          "Esse ano conseguimos juntar todos os primos no sítio em julho depois de 4 anos sem todo mundo se ver.",
        output:
          "Foram quatro anos tentando conciliar agendas até que julho finalmente reuniu todo mundo no sítio. Bastaram dez minutos de conversa na varanda para parecer que ninguém nunca tinha ficado longe — o tipo de reencontro que faz o ano inteiro valer a pena.",
      },
      {
        input:
          "Na véspera de Natal sempre falta gelo, alguém esquece o presente no carro e a foto da família sai metade olhando pro lado.",
        output:
          "Todo ano a cena se repete: o gelo acaba antes da meia-noite, alguém corre até o carro buscar um embrulho esquecido e a foto oficial sai com metade da família rindo para o lado errado. E a verdade é que a gente não trocaria essa bagunça por nenhum Natal perfeito.",
      },
    ],
  },
  surprise: {
    envelopeCopy: "Um presente de Natal guardado com as melhores lembranças do nosso ano.",
    climaxCopy: "Que este Natal guarde ainda mais motivos para celebrar juntos.",
  },
  demoStoryId: "demo-natal",
};
