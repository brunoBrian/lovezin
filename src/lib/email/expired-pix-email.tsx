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
          <EmailBrandHeader />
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
