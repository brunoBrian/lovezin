import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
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
  linkStyle,
  paragraphStyle,
} from "./brand";

export interface DiscountOfferEmailProps {
  resumeUrl: string;
  discountPercent: number;
  expiresAt?: Date | null;
  storyLabel?: string;
}

export function DiscountOfferEmail({
  resumeUrl,
  discountPercent,
  expiresAt = null,
  storyLabel,
}: DiscountOfferEmailProps) {
  const formattedExpiry = expiresAt
    ? new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Sao_Paulo",
      }).format(expiresAt)
    : null;

  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>
        {`Separamos ${discountPercent}% OFF para você finalizar sua história no Recordarme!`}
      </Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <EmailBrandHeader />
          <Heading style={headingStyle}>
            Sua história ainda está te esperando — com {discountPercent}% OFF
          </Heading>
          {storyLabel ? <Text style={labelStyle}>{storyLabel}</Text> : null}

          <Text style={paragraphStyle}>
            Vimos que você começou a montar um presente especial no Recordarme e
            guardamos tudo exatamente onde você parou.
          </Text>

          <Text style={paragraphStyle}>
            Para te ajudar a finalizar essa surpresa, liberamos um{" "}
            <strong>desconto exclusivo de {discountPercent}% OFF</strong> já
            aplicado automaticamente no seu rascunho — não precisa digitar
            nenhum cupom!
          </Text>

          {formattedExpiry ? (
            <Text style={paragraphStyle}>
              Oferta válida até <strong>{formattedExpiry}</strong> (horário de
              Brasília).
            </Text>
          ) : null}

          <Section style={buttonSectionStyle}>
            <Button href={resumeUrl} style={buttonStyle}>
              Finalizar com {discountPercent}% OFF
            </Button>
          </Section>

          <Text style={paragraphStyle}>
            Ou copie e cole este link no navegador:{" "}
            <Link href={resumeUrl} style={linkStyle}>
              {resumeUrl}
            </Link>
          </Text>

          <Hr style={hrStyle} />

          <Text style={footerStyle}>
            Recordarme — Presentes digitais feitos para emocionar.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
