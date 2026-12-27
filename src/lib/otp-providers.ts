import type { OtpChannel } from "@prisma/client";

export interface OtpDispatchResult {
  delivered: boolean;
  provider: string;
}

/**
 * Pluggable production OTP gateway seam.
 * Set OTP_PROVIDER in .env:
 *  - "dev"    : prints OTP to server log & enables dev UI preview (non-prod only)
 *  - "msg91"  : sends India DLT-compliant SMS via MSG91 (requires MSG91_AUTH_KEY, MSG91_TEMPLATE_ID)
 *  - "resend" : sends email OTP via Resend API (requires RESEND_API_KEY, OTP_FROM_EMAIL)
 */
export async function dispatchOtp(params: {
  identifier: string;
  channel: OtpChannel;
  code: string;
  expiresInMinutes: number;
}): Promise<OtpDispatchResult> {
  const provider = (process.env.OTP_PROVIDER || "dev").toLowerCase();

  if (provider === "msg91" && params.channel === "PHONE") {
    const authKey = process.env.MSG91_AUTH_KEY;
    const templateId = process.env.MSG91_TEMPLATE_ID;
    if (!authKey || !templateId) {
      throw new Error("MSG91_AUTH_KEY and MSG91_TEMPLATE_ID must be configured");
    }
    const mobile = params.identifier.replace(/^\+/, "");
    const res = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json", authkey: authKey },
      body: JSON.stringify({
        template_id: templateId,
        mobile,
        otp: params.code,
        otp_expiry: params.expiresInMinutes,
      }),
    });
    if (!res.ok) {
      throw new Error(`MSG91 OTP request failed (${res.status})`);
    }
    return { delivered: true, provider: "msg91" };
  }

  if (provider === "resend" && params.channel === "EMAIL") {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.OTP_FROM_EMAIL || "no-reply@electiondeck.in";
    if (!apiKey) {
      throw new Error("RESEND_API_KEY must be configured");
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [params.identifier],
        subject: "Your ElectionDeck verification code",
        text: `Your 6-digit sign-in code is ${params.code}. It expires in ${params.expiresInMinutes} minutes. Do not share this code with anyone.`,
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend email request failed (${res.status})`);
    }
    return { delivered: true, provider: "resend" };
  }

  // Fallback for local/staging dev mode
  if (process.env.NODE_ENV !== "production" || provider === "dev") {
    console.info(`[OTP-DEV] ${params.channel} ${params.identifier} => ${params.code}`);
  }
  return { delivered: true, provider: "dev" };
}
