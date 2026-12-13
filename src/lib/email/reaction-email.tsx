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
  EMAIL_COLORS,
  EmailBrandHeader,
  bodyStyle,
  containerStyle,
  headingStyle,
  labelStyle,
  paragraphStyle,
  buttonSectionStyle,
  buttonStyle,
  hrStyle,
  footerStyle,
} from "./brand";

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
          <EmailBrandHeader />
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

const quoteSectionStyle = {
  backgroundColor: EMAIL_COLORS.paper,
  borderLeft: `3px solid ${EMAIL_COLORS.wax}`,
  borderRadius: "8px",
  margin: "0 0 24px",
  padding: "14px 16px",
};

const quoteTextStyle = {
  color: EMAIL_COLORS.ink,
  fontSize: "14px",
  fontStyle: "italic" as const,
  lineHeight: "1.6",
  margin: "0",
};
