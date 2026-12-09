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

export interface ExpiredPixEmailProps {
  resumeUrl: string;
  storyLabel?: string;
}

export function ExpiredPixEmail({
  resumeUrl,
  storyLabel,
}: ExpiredPixEmailProps) {
  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>Seu Pix expirou — retome sua história no Recordarme</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Text style={brandStyle}>Recordarme</Text>
          <Heading style={headingStyle}>
            Seu Pix expirou, mas sua história continua aqui
          </Heading>
          {storyLabel ? <Text style={labelStyle}>{storyLabel}</Text> : null}
          <Text style={paragraphStyle}>
            O pagamento via Pix que você gerou expirou antes de ser confirmado.
            Não se preocupe — seu rascunho está salvo e você pode gerar um novo
            Pix a qualquer momento.
          </Text>
          <Section style={buttonSectionStyle}>
            <Button href={resumeUrl} style={buttonStyle}>
              Retomar minha história
            </Button>
          </Section>
          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            Se você já finalizou por outro meio, pode ignorar este e-mail.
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
