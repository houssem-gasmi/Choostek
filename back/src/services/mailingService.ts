import nodemailer from "nodemailer";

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

// Send account emails through the configured Gmail SMTP credentials.
export const sendMail = async (subject: string, body: string, email: string) => {
  try {
    // Set up the SMTP transporter using environment variables
    const transporter = nodemailer.createTransport({
      service: "gmail", 
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASSWORD,
      },
    });

    // Define the mail options
    const mailOptions = {
      from: process.env.MAIL_USER, // The email that sends the mail (from your .env file)
      to: email, // The recipient email
      subject: subject, // The subject of the email
      html: body, // The body of the email in HTML format
    };

    // Send the email and wait for the response
    const info = await transporter.sendMail(mailOptions);
    console.log("Email sent: " + info.response); // Log the response from the mail server
    return info.response; // Return the response for logging or further processing
  } catch (error) {
    console.error("Error sending email:", error); // Log the error
    throw error; // Rethrow the error to handle it later in your application
  }
};
