import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import {
  EmailBrandHeader,
  bodyStyle,
  buttonSectionStyle,
  buttonStyle,
  containerStyle,
  footerStyle,
  headingStyle,
  hrStyle,
  labelStyle,
  paragraphStyle,
  secondaryButtonStyle,
} from "./brand";

export interface AdminPaymentEmailProps {
  shortCode: string;
  planName: string;
  amountCents: number;
  isUpgrade: boolean;
  occasionId?: string | null;
  recipientLabel?: string;
  creatorEmail?: string | null;
  storyUrl: string;
  adminUrl: string;
}

function formatReais(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

export function AdminPaymentEmail({
  shortCode,
  planName,
  amountCents,
  isUpgrade,
  occasionId,
  recipientLabel,
  creatorEmail,
  storyUrl,
  adminUrl,
}: AdminPaymentEmailProps) {
  const formattedAmount = formatReais(amountCents);
  const kindLabel = isUpgrade ? "Upgrade" : "Nova venda";

  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>
        {`${kindLabel} no Recordarme: ${formattedAmount} (${planName}) — ${shortCode}`}
      </Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <EmailBrandHeader />
          <Heading style={headingStyle}>
            {kindLabel} confirmada: {formattedAmount}
          </Heading>
          {recipientLabel ? (
            <Text style={labelStyle}>{recipientLabel}</Text>
          ) : null}

          <Text style={paragraphStyle}>
            <strong>Plano:</strong> {planName} ({isUpgrade ? "Upgrade" : "Compra"})
            <br />
            <strong>Valor pago:</strong> {formattedAmount}
            <br />
            <strong>Código:</strong> {shortCode}
            {occasionId ? (
              <>
                <br />
                <strong>Ocasião:</strong> {occasionId}
              </>
            ) : null}
            <br />
            <strong>E-mail do cliente:</strong> {creatorEmail || "Não informado"}
          </Text>

          <Section style={buttonSectionStyle}>
            <Button href={adminUrl} style={buttonStyle}>
              Abrir painel Admin
            </Button>
          </Section>

          <Section style={buttonSectionStyle}>
            <Button href={storyUrl} style={secondaryButtonStyle}>
              Ver história publicada
            </Button>
          </Section>

          <Hr style={hrStyle} />

          <Text style={footerStyle}>
            Notificação automática de pagamento — Recordarme.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
