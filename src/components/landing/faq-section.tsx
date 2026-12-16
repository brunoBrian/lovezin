import { ChevronDown } from "lucide-react";
import Link from "next/link";

import { ScrollReveal } from "@/components/landing/scroll-reveal";

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  hasTermsLink?: boolean;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "prazo",
    question: "Quanto tempo demora para ficar pronto?",
    answer:
      "Você monta sua história em poucos minutos e ela vai ao ar na hora, imediatamente após a confirmação do Pix.",
  },
  {
    id: "edicao",
    question: "Posso editar depois de pagar?",
    answer:
      "Sim! No plano Essencial você pode editar por 30 dias após a compra; nos planos Completo e Inesquecível a edição fica liberada para sempre.",
  },
  {
    id: "midia",
    question: "Posso colocar fotos, vídeo e música?",
    answer:
      "Sim! Você pode enviar até 15 fotos no Essencial, 30 no Completo e 50 no Inesquecível. Nos planos Completo e Inesquecível também é possível incluir vídeo de até 1 minuto, trilha sonora do YouTube e narração por áudio.",
  },
  {
    id: "expiracao",
    question: "O link ou QR Code expira?",
    answer:
      "Não, o link curto e o QR Code nunca expiram. Sua página permanece disponível para revisitar quando quiser.",
  },
  {
    id: "pagamento",
    question: "Como funciona o pagamento?",
    answer:
      "O pagamento é via Pix único pelo Mercado Pago, com confirmação instantânea e sem assinatura ou cobranças recorrentes.",
  },
  {
    id: "privacidade",
    question:
      "É seguro e privado? Posso colocar senha (PIN) e agendar a abertura?",
    answer:
      "Sim. As histórias publicadas são privadas e não aparecem nas pesquisas do Google. Todos os planos permitem agendar a data e hora de abertura, e nos planos Completo e Inesquecível você também pode proteger a página com senha (PIN).",
  },
  {
    id: "ia",
    question: "Preciso saber escrever bem? Como funciona a IA?",
    answer:
      "De jeito nenhum! A entrevista guiada ajuda você passo a passo, e nossa IA pode criar textos olhando as suas fotos, transformar um relato solto em linha do tempo, escrever um poema ou carta sob medida, transcrever áudios e corrigir a ortografia. Você revisa e edita tudo antes de publicar.",
  },
  {
    id: "reembolso",
    question: "E se eu me arrepender? Tem reembolso?",
    answer:
      "Você pode visualizar toda a página antes de pagar e ainda conta com garantia de 7 dias conforme nossos termos de uso.",
    hasTermsLink: true,
  },
];

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="flex flex-col gap-6"
    >
      <ScrollReveal>
        <div className="flex flex-col gap-2 text-center">
          <h2
            id="faq-heading"
            className="text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          >
            Dúvidas frequentes
          </h2>
          <p className="mx-auto max-w-2xl text-sm text-ink-soft sm:text-base">
            Tudo o que você precisa saber antes de criar seu presente digital.
          </p>
        </div>
      </ScrollReveal>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
        {FAQ_ITEMS.map((item, index) => (
          <ScrollReveal key={item.id} delay={index * 0.05}>
            <details
              className="group rounded-2xl border border-line bg-white px-5 py-4 shadow-xs open:border-brand/40"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                <span>{item.question}</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-brand transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                {item.answer}
                {item.hasTermsLink && (
                  <>
                    {" "}
                    <Link
                      href="/termos"
                      className="font-medium text-brand underline underline-offset-2 hover:text-brand-hover"
                    >
                      Ver termos e garantia
                    </Link>
                    .
                  </>
                )}
              </p>
            </details>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}
