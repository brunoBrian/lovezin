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
  containerStyle,
  headingStyle,
  labelStyle,
  paragraphStyle,
  buttonSectionStyle,
  buttonStyle,
  hrStyle,
  footerStyle,
} from "./brand";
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
          <EmailBrandHeader />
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
