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
import type { MagicTokenPurpose } from "@/lib/magic-token";

export interface MagicLinkEmailProps {
  purpose: MagicTokenPurpose;
  url: string;
  storyLabel?: string;
}

export function MagicLinkEmail({
  purpose,
  url,
  storyLabel,
}: MagicLinkEmailProps) {
  const isResume = purpose === "RESUME";
  const previewText = isResume
    ? "Continue escrevendo sua história no Recordarme"
    : "Acesse o editor da sua história no Recordarme";

  const heading = isResume
    ? "Continue sua história de onde parou"
    : "Seu link para editar sua história";

  const bodyCopy = isResume
    ? "Guardamos o seu rascunho com carinho. Toque no botão abaixo para retomar a criação de qualquer dispositivo nos próximos 30 dias."
    : "Use o botão abaixo para abrir o editor da sua história publicada no Recordarme e fazer ajustes quando quiser.";

  const buttonLabel = isResume ? "Continuar minha história" : "Editar minha história";

  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>{previewText}</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Text style={brandStyle}>Recordarme</Text>
          <Heading style={headingStyle}>{heading}</Heading>
          {storyLabel ? <Text style={labelStyle}>{storyLabel}</Text> : null}
          <Text style={paragraphStyle}>{bodyCopy}</Text>
          <Section style={buttonSectionStyle}>
            <Button href={url} style={buttonStyle}>
              {buttonLabel}
            </Button>
          </Section>
          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            Se você não solicitou este e-mail, pode ignorá-lo com segurança.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const bodyStyle = {
  backgroundColor: "#FAF6F1",
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  margin: "0",
  padding: "32px 16px",
};

const containerStyle = {
  backgroundColor: "#FFFFFF",
  borderRadius: "16px",
  margin: "0 auto",
  maxWidth: "520px",
  padding: "32px 28px",
};

const brandStyle = {
  color: "#B45309",
  fontSize: "13px",
  fontWeight: "600",
  letterSpacing: "0.08em",
  margin: "0 0 12px",
  textTransform: "uppercase" as const,
};

const headingStyle = {
  color: "#1C1917",
  fontSize: "24px",
  fontWeight: "600",
  lineHeight: "1.3",
  margin: "0 0 12px",
};

const labelStyle = {
  color: "#57534E",
  fontSize: "15px",
  fontWeight: "500",
  margin: "0 0 16px",
};

const paragraphStyle = {
  color: "#44403C",
  fontSize: "15px",
  lineHeight: "1.6",
  margin: "0 0 24px",
};

const buttonSectionStyle = {
  margin: "0 0 24px",
  textAlign: "center" as const,
};

const buttonStyle = {
  backgroundColor: "#1C1917",
  borderRadius: "9999px",
  color: "#FAF6F1",
  display: "inline-block",
  fontSize: "15px",
  fontWeight: "600",
  padding: "14px 28px",
  textDecoration: "none",
};

const hrStyle = {
  borderColor: "#E7E5E4",
  margin: "24px 0 16px",
};

const footerStyle = {
  color: "#78716C",
  fontSize: "12px",
  lineHeight: "1.5",
  margin: "0",
};
