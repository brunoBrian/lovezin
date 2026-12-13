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

export interface OpenedEmailProps {
  storyUrl: string;
  storyLabel?: string;
}

export function OpenedEmail({ storyUrl, storyLabel }: OpenedEmailProps) {
  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>❤️ Seu presente no Recordarme acabou de ser aberto!</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <EmailBrandHeader />
          <Heading style={headingStyle}>
            ❤️ Seu presente foi aberto agora!
          </Heading>
          {storyLabel ? <Text style={labelStyle}>{storyLabel}</Text> : null}
          <Text style={paragraphStyle}>
            Alguém especial acabou de abrir a história que você preparou com
            tanto carinho. Este aviso é enviado apenas na primeira abertura.
          </Text>
          <Section style={buttonSectionStyle}>
            <Button href={storyUrl} style={buttonStyle}>
              Ver história
            </Button>
          </Section>
          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            Você recebeu este aviso porque cadastrou seu e-mail ao criar esta
            história no Recordarme.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
