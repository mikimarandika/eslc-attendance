type AttendanceMessage = {
  to: string;
  studentName: string;
  date: string;
  time: string;
};

type WhatsAppResult = { status: "sent" | "not_configured" | "failed"; messageId?: string; error?: string };

export function normalizeWhatsAppNumber(input: string): string {
  let digits = input.replace(/[^\d]/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  if (!/^62\d{8,13}$/.test(digits)) {
    throw new Error("Nomor WhatsApp harus menggunakan nomor Indonesia yang valid, misalnya 0812xxxx atau 62812xxxx.");
  }
  return digits;
}

export async function sendAttendanceWhatsApp(message: AttendanceMessage): Promise<WhatsAppResult> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  if (!accessToken || !phoneNumberId || !templateName) return { status: "not_configured" };

  const version = process.env.WHATSAPP_API_VERSION || "v27.0";
  const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE || "id";
  let to: string;
  try {
    to = normalizeWhatsAppNumber(message.to);
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message : "Nomor WhatsApp tidak valid." };
  }

  try {
    const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "template",
        template: {
          name: templateName,
          language: { code: language },
          components: [{
            type: "body",
            parameters: [
              { type: "text", text: message.studentName },
              { type: "text", text: message.date },
              { type: "text", text: message.time }
            ]
          }]
        }
      })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const reason = payload?.error?.message || `WhatsApp API menolak permintaan (HTTP ${response.status}).`;
      return { status: "failed", error: String(reason).slice(0, 350) };
    }
    return { status: "sent", messageId: payload?.messages?.[0]?.id };
  } catch (error) {
    return {
      status: "failed",
      error: error instanceof Error ? error.message.slice(0, 350) : "Tidak dapat menghubungi WhatsApp API."
    };
  }
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_TEMPLATE_NAME);
}
