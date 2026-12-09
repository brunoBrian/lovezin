import type { StoryViewMoment, StoryViewPhoto } from "@/components/story/story-view";
import type { OccasionId } from "@/occasions";
import type { ThemeId } from "@/themes";

/**
 * URLs de fotos centralizadas para os exemplos interativos (/exemplo/[occasion]).
 *
 * Para substituir pelas fotos reais do projeto, basta trocar os valores abaixo
 * (todos os domínios de storage configurados em `next.config.ts` são aceitos).
 */
const DEMO_PHOTO_URLS = {
  casal: [
    "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1529634806980-85c3dd6d34ac?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=1200&q=80",
  ],
  maes: [
    "https://images.unsplash.com/photo-1491013516836-7db643ee125a?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1200&q=80",
  ],
  pais: [
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1476703993599-0035a21b17a9?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1536640712-4d4c36ff0e4e?auto=format&fit=crop&w=1200&q=80",
  ],
  natal: [
    "https://images.unsplash.com/photo-1512389142860-9c449e58a543?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1543589077-47d81606c1bf?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1482517967863-00e15c9b44be?auto=format&fit=crop&w=1200&q=80",
  ],
  amizade: [
    "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1543807535-eceef0bc6599?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1506869640319-fe1a24fd76dc?auto=format&fit=crop&w=1200&q=80",
  ],
  aniversario: [
    "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1464349153735-7db50ed83c84?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=1200&q=80",
  ],
  "meu-pet": [
    "https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1534361960057-19889db9621e?auto=format&fit=crop&w=1200&q=80",
  ],
} as const;

/**
 * Fotos extras para a galeria de cada ocasião.
 * Usam URLs do Unsplash diferentes das fotos dos momentos.
 */
const DEMO_GALLERY_URLS = {
  casal: [
    "https://images.unsplash.com/photo-1494774157365-9e04c6720e47?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1545232979-8bf68ee9b1af?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1474552226712-ac0f0961a954?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1521805103424-d8f8430e8933?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=800&q=80",
  ],
  maes: [
    "https://images.unsplash.com/photo-1476703993599-0035a21b17a9?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1517554558809-9b4971b38f39?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1531983412531-1f49a365ffed?auto=format&fit=crop&w=800&q=80",
  ],
  pais: [
    "https://images.unsplash.com/photo-1503431128871-cd250803fa41?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1517554558809-9b4971b38f39?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1504439904031-93ded9f93e4e?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?auto=format&fit=crop&w=800&q=80",
  ],
  natal: [
    "https://images.unsplash.com/photo-1513297887119-d46091b24bfb?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1544550581-5f7ceaf7f992?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1576919228236-a097c32a5cd4?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1545622783-b3e021430fee?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1512474932049-78ac69ede12c?auto=format&fit=crop&w=800&q=80",
  ],
  amizade: [
    "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=800&q=80",
  ],
  aniversario: [
    "https://images.unsplash.com/photo-1504196606672-aef5c9cefc92?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1502635385003-ee1e6a1a742d?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1496843916299-590492c751f4?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?auto=format&fit=crop&w=800&q=80",
  ],
  "meu-pet": [
    "https://images.unsplash.com/photo-1560807707-8cc77767d783?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1522276498395-f4f68f7f8571?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1518717758536-85ae29035b6d?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1477884213360-7e9d7dcc8f9b?auto=format&fit=crop&w=800&q=80",
  ],
} as const;

function buildGalleryPhotos(
  occasionId: OccasionId,
): StoryViewPhoto[] {
  const urls = DEMO_GALLERY_URLS[occasionId];
  return urls.map((url, i) => ({
    id: `${occasionId}-gallery-${i + 1}`,
    url,
    alt: `Foto ${i + 1} da galeria`,
  }));
}

export interface DemoStoryConfig {
  occasionId: OccasionId;
  themeId: ThemeId;
  recipientNames: string[];
  creatorName: string;
  intro: string;
  dedication: string;
  epilogue: string;
  counterStartAt: string | null;
  musicUrl: string | null;
  moments: StoryViewMoment[];
  galleryPhotos?: StoryViewPhoto[];
}

export const DEMO_STORIES: Record<OccasionId, DemoStoryConfig> = {
  casal: {
    occasionId: "casal",
    themeId: "classico",
    recipientNames: ["Marina", "Rafael"],
    creatorName: "Rafael",
    intro:
      "Quatro anos depois daquele café apressado no centro, cada detalhe nosso continua fazendo sentido.",
    dedication:
      "Marina, você transformou a rotina em casa e os dias comuns em lembrança boa. Obrigado por escolher caminhar comigo em cada fase.",
    epilogue:
      "Que os próximos capítulos tenham ainda mais viagens sem pressa, cafés da manhã demorados e planos na mesa da cozinha.",
    counterStartAt: "2021-06-12T00:00:00.000Z",
    musicUrl: "https://www.youtube.com/watch?v=450p7goxZqg",
    galleryPhotos: buildGalleryPhotos("casal"),
    moments: [
      {
        id: "casal-1",
        position: 0,
        date: "12/06/2021",
        title: "O primeiro café juntos",
        transition: "Tudo começou com uma conversa que era para durar vinte minutos...",
        text: "A cafeteria fechou e a gente ainda estava falando sobre livros, música e o medo de pegar chuva na volta para casa.",
        photoUrl: DEMO_PHOTO_URLS.casal[0],
        photoAlt: "Casal caminhando de mãos dadas ao pôr do sol",
      },
      {
        id: "casal-2",
        position: 1,
        date: "19/03/2022",
        title: "Nossa primeira viagem para a serra",
        transition: "Meses depois, pegamos a estrada sem saber exatamente o roteiro...",
        text: "Erramos a saída da rodovia duas vezes, rimos no carro com o mapa sem sinal e descobrimos a pousada com a melhor vista da viagem.",
        photoUrl: DEMO_PHOTO_URLS.casal[1],
        photoAlt: "Casal sorrindo em viagem ao ar livre",
      },
      {
        id: "casal-3",
        position: 2,
        date: "02/09/2023",
        title: "A chave do nosso apartamento",
        transition: "Até o dia em que os planos ganharam endereço fixo...",
        text: "Jantamos pizza no chão da sala no meio das caixas de mudança, brindando com copo de requeijão como se fosse a noite mais chique do mundo.",
        photoUrl: DEMO_PHOTO_URLS.casal[2],
        photoAlt: "Casal celebrando conquista juntos",
      },
      {
        id: "casal-4",
        position: 3,
        date: "12/06/2025",
        title: "Quatro anos de nós dois",
        transition: "E hoje, olhando para tudo o que construímos...",
        text: "Continuo te escolhendo todos os dias, nas pequenas manias da manhã e nos grandes sonhos que ainda vamos viver.",
        photoUrl: DEMO_PHOTO_URLS.casal[3],
        photoAlt: "Momento romântico do casal ao entardecer",
      },
    ],
  },

  maes: {
    occasionId: "maes",
    themeId: "classico",
    recipientNames: ["Dona Lúcia"],
    creatorName: "Camila e Lucas",
    intro:
      "Reunimos aqui algumas lembranças que explicam por que a senhora sempre foi o nosso porto seguro.",
    dedication:
      "Mãe, obrigado por cada café passado cedo, por cada ligação perguntando se chegamos bem e por acreditar na gente mesmo quando tudo parecia difícil.",
    epilogue:
      "Tudo o que somos carrega um pouco do seu cuidado. Com todo o nosso amor, hoje e sempre.",
    counterStartAt: null,
    musicUrl: null,
    galleryPhotos: buildGalleryPhotos("maes"),
    moments: [
      {
        id: "maes-1",
        position: 0,
        date: "09/05/2004",
        title: "Os domingos na sua cozinha",
        transition: "Desde pequenos, a casa inteira tinha o cheiro da sua receita...",
        text: "Bolo de fubá saindo do forno, rádio ligado baixo e a senhora ensinando que mesa farta é mesa com conversa.",
        photoUrl: DEMO_PHOTO_URLS.maes[0],
        photoAlt: "Mãe e criança sorrindo juntas",
      },
      {
        id: "maes-2",
        position: 1,
        date: "20/11/2016",
        title: "O abraço na formatura",
        transition: "Os anos passaram rápido, mas seu colo nunca mudou de lugar...",
        text: "Naquela noite, a senhora chorou antes mesmo de chamarem o nosso nome. Era a realização de um sonho que também era seu.",
        photoUrl: DEMO_PHOTO_URLS.maes[1],
        photoAlt: "Retrato acolhedor de mãe sorrindo",
      },
      {
        id: "maes-3",
        position: 2,
        date: "12/05/2024",
        title: "O café da manhã de sempre",
        transition: "E hoje, toda vez que voltamos para casa...",
        text: "Descobrimos que o melhor lugar do mundo continua sendo sentar à mesa com a senhora sem olhar para o relógio.",
        photoUrl: DEMO_PHOTO_URLS.maes[2],
        photoAlt: "Família reunida em momento de carinho",
      },
    ],
  },

  pais: {
    occasionId: "pais",
    themeId: "classico",
    recipientNames: ["Seu Antônio"],
    creatorName: "Pedro",
    intro:
      "Você nunca precisou de grandes discursos para ensinar o que realmente importa.",
    dedication:
      "Pai, obrigado pela paciência nos dias em que eu não sabia por onde começar e pelo exemplo silencioso de caráter, trabalho e bom humor.",
    epilogue:
      "Hoje entendo cada conselho seu. Obrigado por caminhar ao meu lado em todas as estradas.",
    counterStartAt: null,
    musicUrl: null,
    galleryPhotos: buildGalleryPhotos("pais"),
    moments: [
      {
        id: "pais-1",
        position: 0,
        date: "14/08/2005",
        title: "As voltas de bicicleta na praça",
        transition: "Minha primeira memória de coragem tem a sua mão atrás do banco...",
        text: "Quando você soltou a bicicleta e eu continuei pedalando sozinho, olhei para trás e você já estava aplaudindo.",
        photoUrl: DEMO_PHOTO_URLS.pais[0],
        photoAlt: "Retrato sorridente de pai",
      },
      {
        id: "pais-2",
        position: 1,
        date: "08/07/2018",
        title: "A viagem pela estrada de terra",
        transition: "Depois vieram as conversas longas no banco da frente...",
        text: "Sem pressa, ouvindo música antiga no rádio, você me contou histórias da sua juventude que eu nunca tinha escutado.",
        photoUrl: DEMO_PHOTO_URLS.pais[1],
        photoAlt: "Pai e filho caminhando juntos ao ar livre",
      },
      {
        id: "pais-3",
        position: 2,
        date: "11/08/2024",
        title: "Seu conselho que ficou para sempre",
        transition: "E nos momentos de decisão, sua voz sempre volta...",
        text: "“Faz o certo com calma que o resto se ajeita.” Levo essa frase comigo em cada escolha.",
        photoUrl: DEMO_PHOTO_URLS.pais[2],
        photoAlt: "Pai abraçando o filho com sorriso tranquilo",
      },
    ],
  },

  natal: {
    occasionId: "natal",
    themeId: "natalino",
    recipientNames: ["Família Oliveira"],
    creatorName: "Tia Beatriz",
    intro:
      "Mais um ano chegando ao fim, e a melhor parte continua sendo reunir todo mundo na mesma sala.",
    dedication:
      "Que este Natal traga saúde, abraços demorados e aquela bagunça boa na cozinha que faz a casa parecer pequena para tanto carinho.",
    epilogue:
      "Obrigado por fazerem de cada dezembro um reencontro inesquecível. Feliz Natal!",
    counterStartAt: "2026-12-25T00:00:00.000Z",
    musicUrl: "https://www.youtube.com/watch?v=aAkMkVFwAoo",
    galleryPhotos: buildGalleryPhotos("natal"),
    moments: [
      {
        id: "natal-1",
        position: 0,
        date: "24/12/2021",
        title: "A primeira ceia na casa nova",
        transition: "Começamos uma tradição que ninguém mais quis perder...",
        text: "Faltou cadeira para tanta gente, improvisei banco na varanda e ninguém arredou o pé até depois das duas da manhã.",
        photoUrl: DEMO_PHOTO_URLS.natal[0],
        photoAlt: "Árvore de Natal iluminada em sala acolhedora",
      },
      {
        id: "natal-2",
        position: 1,
        date: "25/12/2023",
        title: "O amigo oculto mais engraçado",
        transition: "Dois natais depois, a entrega dos presentes virou espetáculo...",
        text: "As dicas inventadas pelos primos renderam mais risadas do que os próprios presentes.",
        photoUrl: DEMO_PHOTO_URLS.natal[1],
        photoAlt: "Mesa decorada com luzes e presentes de Natal",
      },
      {
        id: "natal-3",
        position: 2,
        date: "24/12/2024",
        title: "A mesa cheia outra vez",
        transition: "E a cada dezembro, a certeza se renova...",
        text: "Não importa o tamanho do ano que passou: quando estamos juntos, tudo volta para o lugar.",
        photoUrl: DEMO_PHOTO_URLS.natal[2],
        photoAlt: "Decoração natalina quente com velas e pinheiros",
      },
    ],
  },

  amizade: {
    occasionId: "amizade",
    themeId: "polaroid",
    recipientNames: ["Júlia"],
    creatorName: "Fernanda",
    intro:
      "Sete anos dividindo cafés, perrengues, áudios de cinco minutos e planos improváveis.",
    dedication:
      "Júlia, obrigado por ser a amiga que aparece com solução quando dá tudo errado e comemora cada vitória minha como se fosse sua.",
    epilogue:
      "Que a gente nunca perca a leveza de rir das próprias histórias. Te amo, amiga!",
    counterStartAt: "2018-02-15T00:00:00.000Z",
    musicUrl: "https://www.youtube.com/watch?v=CvBfHwUxHIk",
    galleryPhotos: buildGalleryPhotos("amizade"),
    moments: [
      {
        id: "amizade-1",
        position: 0,
        date: "15/02/2018",
        title: "O primeiro dia de faculdade",
        transition: "Quem diria que sentar na mesma fileira mudaria tudo...",
        text: "Você pediu uma caneta emprestada, a gente saiu para tomar um suco no intervalo e nunca mais parou de conversar.",
        photoUrl: DEMO_PHOTO_URLS.amizade[0],
        photoAlt: "Amigas rindo juntas ao ar livre",
      },
      {
        id: "amizade-2",
        position: 1,
        date: "10/10/2020",
        title: "A mudança às pressas no sábado",
        transition: "Nos momentos de aperto, você sempre foi a primeira a chegar...",
        text: "Carregamos sofá pela escada, derrubamos caixa na garagem e terminamos a noite pedindo lanche sentadas na varanda.",
        photoUrl: DEMO_PHOTO_URLS.amizade[1],
        photoAlt: "Grupo de amigos celebrando juntos",
      },
      {
        id: "amizade-3",
        position: 2,
        date: "22/04/2023",
        title: "O show debaixo de chuva",
        transition: "E nas melhores noites, não tinha tempo ruim...",
        text: "Voltamos encharcadas, sem voz de tanto cantar e com a certeza de que aquela noite ia virar história para contar por anos.",
        photoUrl: DEMO_PHOTO_URLS.amizade[2],
        photoAlt: "Amigas sorrindo em momento descontraído",
      },
      {
        id: "amizade-4",
        position: 3,
        date: "15/02/2025",
        title: "Sete anos de risada fácil",
        transition: "Hoje, olhando para essa linha do tempo...",
        text: "A vida mudou bastante desde 2018, mas a nossa parceria continua exatamente do mesmo tamanho.",
        photoUrl: DEMO_PHOTO_URLS.amizade[3],
        photoAlt: "Amigas abraçadas ao pôr do sol",
      },
    ],
  },

  aniversario: {
    occasionId: "aniversario",
    themeId: "polaroid",
    recipientNames: ["Gabriel"],
    creatorName: "Sua turma",
    intro:
      "Trinta anos merecem mais do que um parabéns rápido — merecem uma viagem pelas suas melhores histórias.",
    dedication:
      "Gabriel, celebrar sua vida é fácil porque você ilumina todo lugar por onde passa. Obrigado pela generosidade e pelas memórias que construímos juntos.",
    epilogue:
      "Feliz 30 anos! Que o novo ciclo venha cheio de saúde, estradas novas e motivos para brindar.",
    counterStartAt: "1996-05-18T00:00:00.000Z",
    musicUrl: null,
    galleryPhotos: buildGalleryPhotos("aniversario"),
    moments: [
      {
        id: "aniversario-1",
        position: 0,
        date: "18/05/1996",
        title: "O capítulo um dessa história",
        transition: "Tudo começou num dia de outono cheio de expectativa...",
        text: "Desde pequeno, você já tinha aquele sorriso curioso de quem queria descobrir como o mundo funcionava.",
        photoUrl: DEMO_PHOTO_URLS.aniversario[0],
        photoAlt: "Balões e celebração de aniversário",
      },
      {
        id: "aniversario-2",
        position: 1,
        date: "05/12/2014",
        title: "O primeiro grande sonho realizado",
        transition: "Com dedicação, você transformou esforço em conquista...",
        text: "A aprovação que parecia distante virou motivo de festa em casa e orgulho para todo mundo que torcia por você.",
        photoUrl: DEMO_PHOTO_URLS.aniversario[1],
        photoAlt: "Bolo de aniversário com velas acesas",
      },
      {
        id: "aniversario-3",
        position: 2,
        date: "10/09/2022",
        title: "A viagem que mudou o seu olhar",
        transition: "Vieram novas paisagens e novas histórias na bagagem...",
        text: "Voltou cheio de fotos, receitas improvisadas e a certeza de que colecionar momentos vale muito mais do que qualquer coisa.",
        photoUrl: DEMO_PHOTO_URLS.aniversario[2],
        photoAlt: "Festa com confetes e luzes coloridas",
      },
      {
        id: "aniversario-4",
        position: 3,
        date: "18/05/2026",
        title: "Trinta anos para comemorar",
        transition: "E hoje o brinde é todo seu...",
        text: "Que nunca falte saúde, boa música e gente querida ao redor da sua mesa.",
        photoUrl: DEMO_PHOTO_URLS.aniversario[3],
        photoAlt: "Brinde de aniversário entre amigos",
      },
      {
        id: "aniversario-sealed",
        position: 4,
        kind: "SEALED" as const,
        isSealedLocked: true,
        unlockAtIso: "2027-05-18T00:00:00.000Z",
        date: null,
        title: "Uma carta para abrir nos seus 31",
        text: "Esta carta está lacrada até 18/05/2027. Volte nesta data para ler a mensagem que sua turma deixou para o próximo capítulo.",
      },
    ],
  },

  "meu-pet": {
    occasionId: "meu-pet",
    themeId: "polaroid",
    recipientNames: ["Thor"],
    creatorName: "Renata",
    intro:
      "Três anos desde que um filhote dourado virou o dono da casa — e do coração de todo mundo.",
    dedication:
      "Thor, obrigada por me receber na porta como se eu fosse a melhor pessoa do mundo. Você é o melhor acidente de percurso que já me aconteceu.",
    epilogue:
      "Que a gente tenha muitos mais passeios, cochilos no sofá e festas na hora da ração. Te amo, gordinho.",
    counterStartAt: "2023-08-10T00:00:00.000Z",
    musicUrl: null,
    galleryPhotos: buildGalleryPhotos("meu-pet"),
    moments: [
      {
        id: "pet-1",
        position: 0,
        date: "10/08/2023",
        title: "O dia que chegou em casa",
        transition: "Tudo começou com um par de olhos irresistíveis...",
        text: "Cabia na palma da mão e já cabia no coração inteiro. A casa nunca mais foi silenciosa — e ninguém reclamou.",
        photoUrl: DEMO_PHOTO_URLS["meu-pet"][0],
        photoAlt: "Filhote de cachorro dourado brincando",
      },
      {
        id: "pet-2",
        position: 1,
        date: "15/09/2023",
        title: "A primeira travessura",
        transition: "Bastou uma semana para ele mostrar quem mandava...",
        text: "Destruiu o chinelo favorito, olhou com cara de inocente e ganhou um petisco de consolação. Já sabia manipular a casa inteira.",
        photoUrl: DEMO_PHOTO_URLS["meu-pet"][1],
        photoAlt: "Cachorro com expressão travessa",
      },
      {
        id: "pet-3",
        position: 2,
        date: "22/04/2024",
        title: "O passeio que virou aventura",
        transition: "Depois vieram os passeios que ninguém esquece...",
        text: "Puxou a guia, mergulhou na primeira poça de lama e voltou pro carro como se tivesse ganho um troféu.",
        photoUrl: DEMO_PHOTO_URLS["meu-pet"][2],
        photoAlt: "Cachorro correndo feliz ao ar livre",
      },
      {
        id: "pet-4",
        position: 3,
        date: "10/08/2026",
        title: "Três anos de amor incondicional",
        transition: "E hoje, olhando pra trás...",
        text: "A casa ficou mais barulhenta, o sofá mais peludo e a rotina mais alegre. Obrigada por cada rabo abanando.",
        photoUrl: DEMO_PHOTO_URLS["meu-pet"][3],
        photoAlt: "Cachorro deitado no sofá com expressão tranquila",
      },
    ],
  },
};

/**
 * Returns the demo story configuration for an occasion id, or `null` when unknown.
 */
export function getDemoStory(occasionId: string): DemoStoryConfig | null {
  if (!Object.prototype.hasOwnProperty.call(DEMO_STORIES, occasionId)) {
    return null;
  }
  return DEMO_STORIES[occasionId as OccasionId] ?? null;
}
