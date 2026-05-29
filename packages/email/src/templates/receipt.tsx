import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface ReceiptEmailProps {
  amount: string;
  currency: string;
  credits: string;
  date: string;
  reference: string;
}

export function ReceiptEmail({
  amount,
  currency,
  credits,
  date,
  reference,
}: ReceiptEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Payment receipt - {reference}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>Payment Receipt</Heading>
          <Text style={text}>Thank you for your payment. Here are the details:</Text>
          <Section style={detailsSection}>
            <Text style={detailRow}>
              <strong>Amount:</strong> {currency} {amount}
            </Text>
            <Text style={detailRow}>
              <strong>Credits Added:</strong> {credits}
            </Text>
            <Text style={detailRow}>
              <strong>Date:</strong> {date}
            </Text>
            <Text style={detailRow}>
              <strong>Reference:</strong> {reference}
            </Text>
          </Section>
          <Hr style={hr} />
          <Text style={footer}>
            This is an automated receipt from AIU CMS. If you have questions
            about this payment, please contact support.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const main = {
  backgroundColor: "#f6f9fc",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
};

const container = {
  backgroundColor: "#ffffff",
  margin: "0 auto",
  padding: "40px 20px",
  maxWidth: "560px",
  borderRadius: "8px",
};

const h1 = {
  color: "#1a1a1a",
  fontSize: "24px",
  fontWeight: "600" as const,
  margin: "0 0 20px",
};

const text = {
  color: "#4a4a4a",
  fontSize: "16px",
  lineHeight: "26px",
  margin: "0 0 16px",
};

const detailsSection = {
  backgroundColor: "#f9fafb",
  borderRadius: "6px",
  padding: "16px 20px",
  margin: "16px 0",
};

const detailRow = {
  color: "#4a4a4a",
  fontSize: "14px",
  lineHeight: "24px",
  margin: "0 0 8px",
};

const hr = {
  borderColor: "#e6ebf1",
  margin: "24px 0",
};

const footer = {
  color: "#8898aa",
  fontSize: "14px",
  margin: "0",
};
