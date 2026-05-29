import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface LowBalanceEmailProps {
  workspaceName: string;
  currentBalance: string;
  threshold: string;
  topUpUrl: string;
}

export function LowBalanceEmail({
  workspaceName,
  currentBalance,
  threshold,
  topUpUrl,
}: LowBalanceEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Low balance alert for {workspaceName}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>Low Balance Alert</Heading>
          <Text style={text}>
            Your workspace <strong>{workspaceName}</strong> balance has dropped
            below your configured threshold.
          </Text>
          <Section style={detailsSection}>
            <Text style={detailRow}>
              <strong>Current Balance:</strong> {currentBalance} credits
            </Text>
            <Text style={detailRow}>
              <strong>Threshold:</strong> {threshold} credits
            </Text>
          </Section>
          <Text style={text}>
            Top up your balance to continue using AI features without
            interruption.
          </Text>
          <Section style={buttonContainer}>
            <Link style={button} href={topUpUrl}>
              Top Up Now
            </Link>
          </Section>
          <Text style={footer}>
            You can adjust your low balance threshold in workspace settings.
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

const buttonContainer = {
  textAlign: "center" as const,
  margin: "24px 0",
};

const button = {
  backgroundColor: "#000000",
  borderRadius: "6px",
  color: "#ffffff",
  display: "inline-block",
  fontSize: "16px",
  fontWeight: "600" as const,
  padding: "12px 24px",
  textDecoration: "none",
};

const footer = {
  color: "#8898aa",
  fontSize: "14px",
  margin: "32px 0 0",
};
