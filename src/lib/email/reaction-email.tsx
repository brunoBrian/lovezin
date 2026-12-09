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

export interface ReactionEmailProps {
  editUrl: string;
  storyLabel?: string;
  kind: "TEXT" | "AUDIO";
  textPreview?: string;
}

export function ReactionEmail({
  editUrl,
  storyLabel,
  kind,
  textPreview,
}: ReactionEmailProps) {
  const isAudio = kind === "AUDIO";
  const preview = isAudio
    ? "💌 Você recebeu um áudio de reação privada no Recordarme!"
    : "💌 Você recebeu uma reação privada no Recordarme!";

  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Text style={brandStyle}>Recordarme</Text>
          <Heading style={headingStyle}>
            {isAudio
              ? "💌 Você recebeu um áudio de reação!"
              : "💌 Você recebeu uma reação de volta!"}
          </Heading>
          {storyLabel ? <Text style={labelStyle}>{storyLabel}</Text> : null}
          <Text style={paragraphStyle}>
            {isAudio
              ? "Quem recebeu sua história gravou um áudio especial de resposta para você. Por privacidade, o áudio fica disponível apenas na sua área de edição."
              : "Quem recebeu sua história deixou uma mensagem privada de resposta para você."}
          </Text>
          {!isAudio && textPreview ? (
            <Section style={quoteSectionStyle}>
              <Text style={quoteTextStyle}>“{textPreview}”</Text>
            </Section>
          ) : null}
          <Section style={buttonSectionStyle}>
            <Button href={editUrl} style={buttonStyle}>
              {isAudio ? "Ouvir reação na área de edição" : "Ver reação na área de edição"}
            </Button>
          </Section>
          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            Esta reação é privada e visível apenas para você na área de edição
            do Recordarme, onde também pode ser apagada a qualquer momento.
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
  margin: "0 0 20px",
};

const quoteSectionStyle = {
  backgroundColor: "#FAF6F1",
  borderLeft: "3px solid #B45309",
  borderRadius: "8px",
  margin: "0 0 24px",
  padding: "14px 16px",
};

const quoteTextStyle = {
  color: "#292524",
  fontSize: "14px",
  fontStyle: "italic" as const,
  lineHeight: "1.6",
  margin: "0",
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
