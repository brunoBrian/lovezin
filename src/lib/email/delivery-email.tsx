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
    : "Sua história está pronta!";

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
          <Text style={brandStyle}>Recordarme</Text>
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

const buttonSectionStyle = {
  margin: "0 0 20px",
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

const secondaryButtonStyle = {
  backgroundColor: "#FAF6F1",
  border: "1px solid #D6D3D1",
  borderRadius: "9999px",
  color: "#1C1917",
  display: "inline-block",
  fontSize: "14px",
  fontWeight: "600",
  padding: "12px 24px",
  textDecoration: "none",
};

const linkStyle = {
  color: "#B45309",
  textDecoration: "underline",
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
