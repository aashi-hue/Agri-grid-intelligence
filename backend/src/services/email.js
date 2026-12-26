/** Sends transactional email through Resend. Configure RESEND_API_KEY and EMAIL_FROM. */
export async function sendEmail({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    const error = new Error('Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM in the deployment environment.');
    error.status = 503;
    error.publicMessage = error.message;
    throw error;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from, to: [to], subject, html, text })
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error('Email provider error:', response.status, detail.slice(0, 500));
    const error = new Error('We could not send the email right now. Please try again later.');
    error.status = 502;
    error.publicMessage = error.message;
    throw error;
  }
  return response.json();
}

export function otpEmail(code, purpose) {
  const action = purpose === 'verification' ? 'verify your AgriGrid email address' : 'reset your AgriGrid password';
  return {
    subject: purpose === 'verification' ? 'Verify your AgriGrid email' : 'Your AgriGrid password reset code',
    text: `Use this one-time code to ${action}: ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#24372a"><h2>AgriGrid Intelligence</h2><p>Use this one-time code to ${action}:</p><div style="font-size:30px;font-weight:700;letter-spacing:8px;padding:18px;background:#f1f5ef;border-radius:12px;text-align:center">${code}</div><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`
  };
}
