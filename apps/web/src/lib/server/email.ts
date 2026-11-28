interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

// shortcut: uses Resend HTTP API when RESEND_API_KEY is set, otherwise logs to console for local dev
export async function sendEmail({ to, subject, html }: SendEmailParams): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'Mercantix <noreply@mercantix.local>';

  if (!apiKey) {
    console.info(`[EMAIL:dev] to=${to} subject="${subject}"`);
    return;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to, subject, html }),
    });
    if (!res.ok) {
      console.error('Resend email failed:', res.status, await res.text());
    }
  } catch (err) {
    console.error('Email dispatch error:', err);
  }
}
