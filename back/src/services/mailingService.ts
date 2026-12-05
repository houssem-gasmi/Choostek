import { logger } from "../config/loggerSetup.js";

type VerificationEmailOptions = {
  title: string;
  recipientName: string;
  message: string;
  code: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

export const buildVerificationEmail = ({
  title,
  recipientName,
  message,
  code,
}: VerificationEmailOptions) => `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:24px 12px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#172033;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      <tr><td align="center">
        <table role="presentation" width="560" cellspacing="0" cellpadding="0" style="width:100%;max-width:560px;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;background:#ffffff;">
          <tr>
            <td align="center" style="padding:24px;background:#14213d;color:#ffffff;">
              <div style="font-size:22px;font-weight:800;letter-spacing:2px;">CHOOSTEK</div>
              <div style="margin-top:5px;color:#cbd5e1;font-size:12px;">Votre espace PC, simplement</div>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 12px;">
              <div style="color:#0f766e;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Vérification sécurisée</div>
              <h1 style="margin:10px 0 14px;color:#14213d;font-size:25px;line-height:1.25;">${escapeHtml(title)}</h1>
              <p style="margin:0 0 10px;color:#334155;font-size:15px;line-height:1.6;">Bonjour <strong>${escapeHtml(recipientName)}</strong>,</p>
              <p style="margin:0;color:#475569;font-size:14px;line-height:1.7;">${escapeHtml(message)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #99f6e4;border-radius:12px;background:#f0fdfa;">
                <tr><td align="center" style="padding:18px 12px;">
                  <div style="margin-bottom:10px;color:#0f766e;font-size:11px;font-weight:700;letter-spacing:1.4px;">VOTRE CODE DE VÉRIFICATION</div>
                  <div dir="ltr" style="color:#0f766e;font-family:Arial,Helvetica,sans-serif;font-size:36px;font-weight:800;letter-spacing:8px;line-height:1.25;white-space:nowrap;">${escapeHtml(code)}</div>
                  <div style="margin-top:10px;color:#475569;font-size:12px;">Ce code est valable pendant <strong>10 minutes</strong>.</div>
                </td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px 26px;color:#64748b;font-size:12px;line-height:1.6;">
              Si vous n’êtes pas à l’origine de cette demande, ignorez cet email. Ne partagez jamais ce code.
            </td>
          </tr>
        </table>
        <div style="padding:16px 8px 0;color:#94a3b8;font-size:11px;">© ChoosTek</div>
      </td></tr>
    </table>
  </body>
</html>`;

export const sendMail = async (subject: string, body: string, email: string) => {
  const apiKey = process.env.MAILJET_API_KEY?.trim();
  const secretKey = process.env.MAILJET_API_SECRET?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !secretKey || !from) {
    const missingEnvironmentVariables = [];
    if (!apiKey) missingEnvironmentVariables.push("MAILJET_API_KEY");
    if (!secretKey) missingEnvironmentVariables.push("MAILJET_API_SECRET");
    if (!from) missingEnvironmentVariables.push("EMAIL_FROM");
    logger.error(
      { missingEnvironmentVariables },
      "Mailjet email configuration is incomplete.",
    );
    throw new Error("Email delivery configuration is incomplete.");
  }

  const senderMatch = /^(.*?)\s*<([^<>]+)>$/.exec(from);
  const sender = senderMatch
    ? {
        name: senderMatch[1].trim() || "ChoosTek",
        email: senderMatch[2].trim(),
      }
    : { name: "ChoosTek", email: from };

  let response: Response;
  try {
    response = await fetch("https://api.mailjet.com/v3.1/send", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${apiKey}:${secretKey}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        Messages: [
          {
            From: { Email: sender.email, Name: sender.name },
            To: [{ Email: email }],
            Subject: subject,
            HTMLPart: body,
          },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    logger.error(
      { errorName: error instanceof Error ? error.name : typeof error },
      "Mailjet Email API request failed before receiving a response.",
    );
    throw new Error("Mailjet Email API request failed.");
  }

  if (!response.ok) {
    logger.error(
      { status: response.status },
      "Mailjet rejected the email request.",
    );
    throw new Error("Mailjet rejected the email request.");
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch (error) {
    logger.error(
      {
        status: response.status,
        errorName: error instanceof Error ? error.name : typeof error,
      },
      "Mailjet returned an unreadable success response.",
    );
    throw new Error("Mailjet returned an invalid response.");
  }

  if (
    typeof result !== "object" ||
    result === null ||
    !("Messages" in result) ||
    !Array.isArray(result.Messages) ||
    result.Messages.length === 0
  ) {
    logger.error(
      { status: response.status },
      "Mailjet returned a success response without message details.",
    );
    throw new Error("Mailjet returned an invalid response.");
  }

  const message = result.Messages[0];
  if (
    typeof message !== "object" ||
    message === null ||
    !("Status" in message) ||
    message.Status !== "success" ||
    !("To" in message) ||
    !Array.isArray(message.To) ||
    message.To.length === 0
  ) {
    logger.error(
      { status: response.status },
      "Mailjet did not accept the email message.",
    );
    throw new Error("Mailjet did not accept the email message.");
  }

  const recipientResult = message.To[0];
  if (
    typeof recipientResult !== "object" ||
    recipientResult === null ||
    !("MessageID" in recipientResult) ||
    (typeof recipientResult.MessageID !== "string" &&
      typeof recipientResult.MessageID !== "number")
  ) {
    logger.error(
      { status: response.status },
      "Mailjet returned a success response without a message ID.",
    );
    throw new Error("Mailjet returned an invalid response.");
  }

  logger.info({ status: response.status }, "Email accepted by Mailjet.");
  return String(recipientResult.MessageID);
};
