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

export interface ScheduledOpenEmailProps {
  url: string;
  storyLabel?: string;
}

export function ScheduledOpenEmail({
  url,
  storyLabel,
}: ScheduledOpenEmailProps) {
  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>Chegou a hora! Sua história no Recordarme foi aberta</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <EmailBrandHeader />
          <Heading style={headingStyle}>
            Sua história agendada já está aberta!
          </Heading>
          {storyLabel ? <Text style={labelStyle}>{storyLabel}</Text> : null}
          <Text style={paragraphStyle}>
            Chegou o momento que você escolheu. Sua página já está desbloqueada
            e pronta para ser vista. Acesse abaixo o link e o QR Code para
            enviar o presente agora.
          </Text>
          <Section style={buttonSectionStyle}>
            <Button href={url} style={buttonStyle}>
              Abrir link e QR Code da história
            </Button>
          </Section>
          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            Você recebeu este lembrete porque agendou a abertura desta história
            no Recordarme.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
