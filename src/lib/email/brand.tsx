import { Column, Img, Row, Text } from "@react-email/components";

/** Paleta da marca (direção A "Carta lacrada") para e-mails: só estilos inline. */
export const EMAIL_COLORS = {
  paper: "#F3EDE3",
  white: "#FFFFFF",
  ink: "#1F2430",
  inkSoft: "#4A4F5C",
  line: "#DCD2C2",
  wax: "#8B2635",
} as const;

const SERIF = "Georgia, 'Times New Roman', serif";

/**
 * Endereço público usado pela imagem do selo. Sem APP_URL cai no domínio de
 * produção (como o layout e o checkout): um e-mail nunca alcança localhost.
 */
export function emailAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || "https://recordarme.com.br";
  return raw.replace(/\/+$/, "");
}

export function EmailBrandHeader() {
  return (
    <Row style={brandRowStyle}>
      <Column style={sealColumnStyle}>
        <Img
          src={`${emailAppUrl()}/apple-icon`}
          width={28}
          height={28}
          alt=""
          style={sealImageStyle}
        />
      </Column>
      <Column>
        <Text style={brandTextStyle}>Recordarme</Text>
      </Column>
    </Row>
  );
}

const brandRowStyle = { margin: "0 0 20px" };
const sealColumnStyle = { width: "36px" };
const sealImageStyle = { display: "block" };
const brandTextStyle = {
  color: EMAIL_COLORS.wax,
  fontFamily: SERIF,
  fontSize: "18px",
  fontWeight: "600",
  margin: "0",
};

export const bodyStyle = {
  backgroundColor: EMAIL_COLORS.paper,
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  margin: "0",
  padding: "32px 16px",
};

export const containerStyle = {
  backgroundColor: EMAIL_COLORS.white,
  border: `1px solid ${EMAIL_COLORS.line}`,
  borderRadius: "16px",
  margin: "0 auto",
  maxWidth: "520px",
  padding: "32px 28px",
};

export const headingStyle = {
  color: EMAIL_COLORS.ink,
  fontFamily: SERIF,
  fontSize: "24px",
  fontWeight: "600",
  lineHeight: "1.3",
  margin: "0 0 12px",
};

export const labelStyle = {
  color: EMAIL_COLORS.inkSoft,
  fontSize: "15px",
  fontWeight: "500",
  margin: "0 0 16px",
};

export const paragraphStyle = {
  color: EMAIL_COLORS.inkSoft,
  fontSize: "15px",
  lineHeight: "1.6",
  margin: "0 0 20px",
};

export const buttonSectionStyle = {
  margin: "0 0 24px",
  textAlign: "center" as const,
};

export const buttonStyle = {
  backgroundColor: EMAIL_COLORS.wax,
  borderRadius: "9999px",
  color: EMAIL_COLORS.paper,
  display: "inline-block",
  fontSize: "15px",
  fontWeight: "600",
  padding: "14px 28px",
  textDecoration: "none",
};

export const secondaryButtonStyle = {
  backgroundColor: EMAIL_COLORS.paper,
  border: `1px solid ${EMAIL_COLORS.line}`,
  borderRadius: "9999px",
  color: EMAIL_COLORS.ink,
  display: "inline-block",
  fontSize: "14px",
  fontWeight: "600",
  padding: "12px 24px",
  textDecoration: "none",
};

export const linkStyle = {
  color: EMAIL_COLORS.wax,
  textDecoration: "underline",
};

export const hrStyle = {
  borderColor: EMAIL_COLORS.line,
  margin: "24px 0 16px",
};

export const footerStyle = {
  color: EMAIL_COLORS.inkSoft,
  fontSize: "12px",
  lineHeight: "1.5",
  margin: "0",
};
