import type { OccasionId } from "@/occasions";

export const SITE_URL = (
  process.env.APP_URL?.trim() || "https://recordarme.com.br"
).replace(/\/+$/, "");

export const SITE_KEYWORDS = [
  "presente digital personalizado",
  "presente criativo online",
  "site para namorado com qr code",
  "site para casal personalizado",
  "carta digital interativa",
  "presente dia dos namorados criativo",
  "presente aniversário de namoro",
  "homenagem online com fotos e música",
  "linha do tempo de casal",
  "presente com qr code",
  "recordarme",
];

export interface OccasionSeoContent {
  title: string;
  description: string;
  keywords: string[];
  h1: string;
  lead: string;
  benefits: [string, string, string];
}

export const OCCASION_SEO: Record<OccasionId, OccasionSeoContent> = {
  casal: {
    title: "Presente Criativo para Namorado(a) e Casal com QR Code",
    description:
      "Crie um site personalizado para seu amor com fotos, linha do tempo, contador de tempo juntos, música, envelope 3D e QR Code. Pronto na hora via Pix.",
    keywords: [
      "presente criativo namorado",
      "presente criativo namorada",
      "site para casal com qr code",
      "presente dia dos namorados online",
      "presente aniversário de namoro",
      "contador de tempo juntos",
    ],
    h1: "Presente digital personalizado para casal com QR Code",
    lead: "Surpreenda quem você ama com uma história interativa cheia de fotos, contador de tempo juntos, trilha sonora, envelope 3D e cartão com QR Code pronto para entregar.",
    benefits: [
      "Contador automático de tempo juntos atualizado em tempo real",
      "Galeria 3D, linha do tempo de momentos, música e cartas lacradas",
      "Entrega instantânea após o Pix com link eterno e QR Code A6",
    ],
  },
  maes: {
    title: "Presente Criativo para Dia das Mães Online com Fotos e QR Code",
    description:
      "Emocione sua mãe com uma homenagem digital personalizada com fotos, linha do tempo, dedicatória, música e cartão com QR Code para abrir no celular.",
    keywords: [
      "presente criativo dia das mães",
      "homenagem dia das mães online",
      "presente personalizado para mãe",
      "carta digital para mãe",
      "presente com qr code mãe",
    ],
    h1: "Homenagem digital inesquecível para a sua mãe",
    lead: "Reúna as memórias mais especiais, fotos da família, música emocionante e uma carta sob medida em uma página eterna para ela abrir no celular quando quiser.",
    benefits: [
      "IA que ajuda a escrever a carta ou poema usando suas memórias reais",
      "Modo surpresa com envelope 3D animado e música de fundo",
      "Cartão com QR Code pronto para imprimir e entregar junto com flores",
    ],
  },
  pais: {
    title: "Presente Criativo para Dia dos Pais Online com Fotos e QR Code",
    description:
      "Crie uma homenagem personalizada para o Dia dos Pais com fotos marcantes, linha do tempo, áudios, música e QR Code permanente. Pronto em minutos.",
    keywords: [
      "presente criativo dia dos pais",
      "homenagem dia dos pais online",
      "presente personalizado para pai",
      "carta digital para pai",
    ],
    h1: "Homenagem digital personalizada para o seu pai",
    lead: "Transforme conselhos, viagens, fotos antigas e agradecimentos em uma linha do tempo emocionante com QR Code para ele guardar para sempre no celular.",
    benefits: [
      "Fácil de montar em minutos com entrevista guiada e IA",
      "Fotos, linha do tempo, música e narração por voz",
      "Link eterno e cartão com QR Code para imprimir ou mandar no WhatsApp",
    ],
  },
  aniversario: {
    title: "Presente Criativo de Aniversário Online com Fotos e QR Code",
    description:
      "Faça um presente de aniversário inesquecível: página interativa com fotos, momentos marcantes, música, envelope 3D e QR Code. Pagamento único via Pix.",
    keywords: [
      "presente criativo de aniversário",
      "homenagem de aniversário online",
      "site de aniversário personalizado",
      "carta digital de aniversário",
    ],
    h1: "Presente criativo de aniversário para emocionar de verdade",
    lead: "Muito mais marcante que uma mensagem comum: crie uma experiência interativa com fotos, música, momentos especiais e abertura surpresa com QR Code.",
    benefits: [
      "Agendamento de abertura para liberar exatamente à meia-noite",
      "Proteção opcional por PIN e cartas lacradas para datas futuras",
      "Pronto na hora via Pix, sem assinatura ou mensalidade",
    ],
  },
  amizade: {
    title: "Presente Criativo para Melhor Amigo(a) Online com QR Code",
    description:
      "Surpreenda sua melhor amiga ou amigo com um site personalizado cheio de fotos, memórias, piadas internas, música e QR Code eterno.",
    keywords: [
      "presente criativo melhor amiga",
      "presente criativo amigo",
      "homenagem de amizade online",
      "site para melhor amiga com fotos",
    ],
    h1: "Presente digital criativo para celebrar uma grande amizade",
    lead: "Junte fotos, perrengues inesquecíveis, músicas marcantes e uma dedicatória sincera em uma página interativa para abrir no celular com envelope 3D.",
    benefits: [
      "Galeria de fotos interativa e linha do tempo de momentos",
      "IA que transforma seus relatos soltos em momentos organizados",
      "QR Code pronto para imprimir ou enviar direto no WhatsApp",
    ],
  },
  "meu-pet": {
    title: "Homenagem Digital para Pet com Fotos, Linha do Tempo e QR Code",
    description:
      "Crie uma página eterna para celebrar ou homenagear seu cachorro ou gato com fotos, momentos marcantes, música e QR Code personalizado.",
    keywords: [
      "homenagem para pet online",
      "presente para quem ama cachorro",
      "memorial pet digital com fotos",
      "página personalizada para pet",
    ],
    h1: "Homenagem eterna com fotos e memórias do seu pet",
    lead: "Guarde para sempre os melhores momentos, travessuras, fotos e o carinho do seu melhor amigo de quatro patas em uma página emocionante com QR Code.",
    benefits: [
      "Linha do tempo de fotos e memórias desde o dia da chegada",
      "Temas delicados com animações suaves e trilha sonora",
      "Link permanente para revisitar e compartilhar com a família",
    ],
  },
  natal: {
    title: "Presente Criativo de Natal Online com Fotos, Música e QR Code",
    description:
      "Surpreenda no Natal com uma carta digital interativa, fotos da família ou casal, animação de neve, música natalina e QR Code pronto para imprimir.",
    keywords: [
      "presente criativo de natal",
      "cartão de natal digital personalizado",
      "homenagem de natal online com fotos",
      "presente de natal com qr code",
    ],
    h1: "Presente digital de Natal com envelope 3D e QR Code",
    lead: "Crie uma retrospectiva emocionante do ano com fotos, música, efeitos de neve e uma carta especial para emocionar quem você ama na noite de Natal.",
    benefits: [
      "Agende a abertura para a véspera ou manhã de Natal",
      "Temas natalinos com animações de neve e brilhos dourados",
      "Cartão com QR Code A6 pronto para colocar junto ao presente",
    ],
  },
};
