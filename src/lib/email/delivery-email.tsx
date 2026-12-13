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
  containerStyle,
  headingStyle,
  labelStyle,
  paragraphStyle,
  buttonSectionStyle,
  buttonStyle,
  secondaryButtonStyle,
  linkStyle,
  hrStyle,
  footerStyle,
} from "./brand";

export interface DeliveryEmailProps {
  storyUrl: string;
  editUrl: string;
  planName: string;
  isUpgrade?: boolean;
  storyLabel?: string;
  editUntil?: Date | null;
}

export function DeliveryEmail({
  storyUrl,
  editUrl,
  planName,
  isUpgrade = false,
  storyLabel,
  editUntil = null,
}: DeliveryEmailProps) {
  const previewText = isUpgrade
    ? `Seu upgrade para o plano ${planName} foi confirmado!`
    : "Sua história no Recordarme está pronta para emocionar!";

  const heading = isUpgrade
    ? `Upgrade para o plano ${planName} confirmado`
    : "Carta lacrada! Sua história está no ar.";

  const introCopy = isUpgrade
    ? `O upgrade da sua história para o plano ${planName} foi aprovado. Novos recursos e edição liberada já estão ativos.`
    : `Pagamento aprovado no plano ${planName}! Sua história já está no ar e pronta para ser compartilhada.`;

  const editWindowCopy = editUntil
    ? `Você pode editar sua história até ${editUntil.toLocaleDateString("pt-BR")} usando o link exclusivo abaixo.`
    : "Seu plano inclui edição para sempre usando o link exclusivo abaixo.";

  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>{previewText}</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <EmailBrandHeader />
          <Heading style={headingStyle}>{heading}</Heading>
          {storyLabel ? <Text style={labelStyle}>{storyLabel}</Text> : null}
          <Text style={paragraphStyle}>{introCopy}</Text>

          <Section style={buttonSectionStyle}>
            <Button href={storyUrl} style={buttonStyle}>
              Abrir minha história
            </Button>
          </Section>

          <Text style={paragraphStyle}>
            Link para compartilhar:{" "}
            <Link href={storyUrl} style={linkStyle}>
              {storyUrl}
            </Link>
          </Text>

          <Text style={paragraphStyle}>
            Anexamos neste e-mail o seu <strong>QR Code em PNG</strong> e um{" "}
            <strong>cartão A6 em PDF</strong> pronto para imprimir e entregar
            junto com o presente.
          </Text>

          <Hr style={hrStyle} />

          <Text style={paragraphStyle}>{editWindowCopy}</Text>
          <Section style={buttonSectionStyle}>
            <Button href={editUrl} style={secondaryButtonStyle}>
              Editar minha história
            </Button>
          </Section>

          <Hr style={hrStyle} />
          <Text style={footerStyle}>
            Guarde este e-mail com carinho — ele contém o link da sua história,
            o QR Code para impressão e o acesso ao editor.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
