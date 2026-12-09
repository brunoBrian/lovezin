import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Política de Privacidade (LGPD) | Recordarme",
  description:
    "Saiba como o Recordarme trata seus dados pessoais conforme a LGPD: retenção de rascunhos, uso opcional de IA, gravações de áudio, reações privadas e cookies.",
};

export default function PrivacidadePage() {
  return (
    <LegalPageShell
      title="Política de Privacidade (LGPD)"
      subtitle="Explicamos de forma direta quais dados coletamos, por que usamos cada informação e como você mantém controle total sobre suas memórias."
      updatedAt="Dezembro de 2026"
      siblingHref="/termos"
      siblingLabel="Termos de Uso"
    >
      <section aria-labelledby="privacidade-lgpd">
        <h2
          id="privacidade-lgpd"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          1. Dados coletados e base legal (LGPD)
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          Tratamos seus dados pessoais em conformidade com a Lei Geral de
          Proteção de Dados (LGPD — Lei nº 13.709/2018), com base na execução
          do serviço contratado, no cumprimento de obrigações legais e no seu
          consentimento explícito para recursos opcionais.
        </p>
        <p className="mt-2 text-[#5C4D42]">
          Coletamos apenas o necessário para criar, hospedar e entregar o seu
          presente digital: nome/apelido, e-mail de contato para recuperação de
          acesso e alertas de abertura, além das mídias e textos que você optar
          por incluir na história.
        </p>
      </section>

      <section aria-labelledby="privacidade-rascunhos">
        <h2
          id="privacidade-rascunhos"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          2. Retenção de rascunhos não pagos
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          Os rascunhos não pagos ficam armazenados por até 30 dias para que você
          possa retomar e finalizar a criação do presente com tranquilidade. Após
          esse período sem confirmação de pagamento, o rascunho e suas mídias
          associadas são removidos automaticamente.
        </p>
      </section>

      <section aria-labelledby="privacidade-ia">
        <h2
          id="privacidade-ia"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          3. Uso opcional de IA e transcrição de áudio
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          Recursos de inteligência artificial (como sugestões de reescrita,
          rascunho mágico ou transcrição automática) são totalmente opcionais e
          só são acionados quando você clica explicitamente para utilizá-los e
          consente com o envio daquele conteúdo para processamento.
        </p>
        <p className="mt-2 text-[#5C4D42]">
          Os textos e áudios enviados para esses recursos são utilizados
          exclusivamente para gerar a resposta solicitada naquele momento e não
          são usados para treinar modelos de terceiros.
        </p>
      </section>

      <section aria-labelledby="privacidade-audio-reacoes">
        <h2
          id="privacidade-audio-reacoes"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          4. Gravações de áudio e reações privadas
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          Áudios gravados no fluxo &ldquo;Conte por áudio&rdquo;, momentos em
          áudio ou vídeo e reações privadas enviadas por quem recebe o presente
          ficam armazenados de forma segura. As reações enviadas pelo
          destinatário são visíveis apenas ao criador da história e podem ser
          excluídas a qualquer momento.
        </p>
      </section>

      <section aria-labelledby="privacidade-exclusao-cookies">
        <h2
          id="privacidade-exclusao-cookies"
          className="text-lg font-semibold text-[#231B15] sm:text-xl"
        >
          5. Exclusão de dados e cookies
        </h2>
        <p className="mt-2 text-[#5C4D42]">
          Você pode solicitar a confirmação de tratamento, correção ou exclusão
          de dados pessoais e histórias publicadas a qualquer momento pelo e-mail{" "}
          <a
            href="mailto:suporte@recordarme.com.br"
            className="font-medium text-[#8B2635] underline underline-offset-4"
          >
            suporte@recordarme.com.br
          </a>
          .
        </p>
        <p className="mt-2 text-[#5C4D42]">
          Utilizamos cookies estritamente necessários para manter sua sessão e
          preferências de segurança. Cookies de medição de audiência e anúncios
          são ativados apenas após o seu consentimento explícito no banner de
          preferências, podendo ser revogados quando desejar.
        </p>
      </section>
    </LegalPageShell>
  );
}
