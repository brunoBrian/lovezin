import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { PLAN_ORDER, PLANS } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Termos de Uso e Garantia do Link | Recordarme",
  description:
    "Entenda como funciona a permanência do link da sua história, a janela de edição por plano, política de reembolso e regras de uso aceitável no Recordarme.",
};

function formatPriceBrl(priceCents: number): string {
  return (priceCents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatEditWindow(editWindowDays: number | null): string {
  if (editWindowDays === null) {
    return "para sempre (edição ilimitada após a publicação)";
  }
  return `por ${editWindowDays} dias após o pagamento`;
}

export default function TermosPage() {
  return (
    <LegalPageShell
      title="Termos de Uso e Garantia do Link"
      subtitle="Transparência sobre o que você contrata ao criar e publicar uma história digital personalizada no Recordarme."
      updatedAt="Dezembro de 2026"
      siblingHref="/privacidade"
      siblingLabel="Política de Privacidade"
    >
      <section aria-labelledby="termos-permanencia">
        <h2
          id="termos-permanencia"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          1. Permanência do link e QR Code
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          Todas as histórias pagas e publicadas permanecem acessíveis no ar sem
          expiração artificial, para que a pessoa presenteada possa revisitar as
          memórias sempre que quiser.
        </p>
        <p className="mt-2 text-[#5C4D42]">
          Os QR Codes gerados para presentes físicos ou cartões utilizam
          redirecionamento permanente via{" "}
          <code className="rounded bg-[#FAF6F0] px-1.5 py-0.5 text-xs text-[#231B15]">
            /q/[code]
          </code>
          , garantindo que o código impresso continue apontando para a história
          publicada mesmo se você ajustar detalhes permitidos no seu plano.
        </p>
      </section>

      <section aria-labelledby="termos-edicao">
        <h2
          id="termos-edicao"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          2. Janela de edição por plano e upgrade
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          A visualização da história publicada continua disponível para quem
          recebe o link, independentemente do plano. Já o prazo para alterar
          textos, fotos ou momentos após a compra varia conforme o plano
          escolhido:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[#5C4D42]">
          {PLAN_ORDER.map((planId) => {
            const plan = PLANS[planId];
            return (
              <li key={plan.id}>
                <strong className="text-[#231B15]">
                  Plano {plan.name} ({formatPriceBrl(plan.priceCents)}):
                </strong>{" "}
                edição disponível {formatEditWindow(plan.editWindowDays)}.
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[#5C4D42]">
          Caso você contrate o plano {PLANS.essencial.name} e precise editar sua
          história após os {PLANS.essencial.editWindowDays} dias iniciais, é
          possível fazer upgrade para o plano {PLANS.completo.name} ou{" "}
          {PLANS.inesquecivel.name} pagando apenas a diferença de valor entre os
          planos.
        </p>
      </section>

      <section aria-labelledby="termos-reembolso">
        <h2
          id="termos-reembolso"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          3. Política de reembolso e cancelamento
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          Em conformidade com o Código de Defesa do Consumidor (CDC), você pode
          solicitar o reembolso integral em até 7 dias corridos após a compra,
          desde que não haja uso abusivo da plataforma (como geração massiva de
          recursos de IA ou violação destes Termos).
        </p>
        <p className="mt-2 text-[#5C4D42]">
          Ao solicitar o reembolso, a história publicada e o respectivo QR Code
          são desativados. Para solicitar ou tirar dúvidas, entre em contato pelo
          e-mail{" "}
          <a
            href="mailto:suporte@recordarme.com.br"
            className="font-medium text-[#8B2635] underline underline-offset-4"
          >
            suporte@recordarme.com.br
          </a>
          .
        </p>
      </section>

      <section aria-labelledby="termos-uso-aceitavel">
        <h2
          id="termos-uso-aceitavel"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          4. Uso aceitável e propriedade do conteúdo
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          Você mantém a titularidade sobre textos, fotos, áudios e vídeos
          enviados ao Recordarme. Ao publicar uma história, você declara que o
          conteúdo é lícito e respeita direitos autorais, direitos de imagem e
          privacidade de terceiros.
        </p>
        <p className="mt-2 text-[#5C4D42]">
          Não é permitido utilizar o serviço para publicar conteúdo ilegal,
          difamatório, discriminatório, spam ou qualquer material que viole a
          legislação brasileira vigente. Reservamo-nos o direito de suspender
          páginas que infrinjam estas regras.
        </p>
      </section>
    </LegalPageShell>
  );
}
