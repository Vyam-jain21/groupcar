export interface SmsSendOtpParams {
  phone: string; // 10-digit Indian mobile number
  otp: string;
}

export interface SmsSendResult {
  success: boolean;
  requestId?: string;
  error?: string;
}

export interface SmsProvider {
  readonly name: string;
  sendOtp(params: SmsSendOtpParams): Promise<SmsSendResult>;
}

const PLACEHOLDER_MARKERS = ["placeholder", "your_", "dummy", "changeme"];

function isConfiguredValue(val?: string): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "****";
  return `******${digits.slice(-4)}`;
}

/**
 * Development-only console SMS provider.
 * Never used in production.
 */
export class ConsoleSmsProvider implements SmsProvider {
  readonly name = "console";

  async sendOtp({ phone, otp }: SmsSendOtpParams): Promise<SmsSendResult> {
    if (process.env.NODE_ENV === "production") {
      return { success: false, error: "Console SMS provider is disabled in production." };
    }
    const cleanPhone = phone.replace(/\D/g, "");
    console.log(`\n==================================================`);
    console.log(`[GROUPCAR DEV OTP] Mobile: +91 ${cleanPhone} | Code: ${otp}`);
    console.log(`==================================================\n`);
    return { success: true, requestId: `dev_${Date.now()}` };
  }
}

/**
 * MSG91 Send OTP v5 API implementation.
 * Official endpoint: POST https://control.msg91.com/api/v5/otp
 * Required headers: authkey, Content-Type: application/json
 * Query params: template_id, mobile (country code + number, e.g. 919800000000), otp, otp_expiry
 */
export class Msg91SmsProvider implements SmsProvider {
  readonly name = "msg91";
  private readonly authKey: string;
  private readonly templateId: string;

  constructor(authKey: string, templateId: string) {
    this.authKey = authKey;
    this.templateId = templateId;
  }

  async sendOtp({ phone, otp }: SmsSendOtpParams): Promise<SmsSendResult> {
    const cleanPhone = phone.replace(/\D/g, "");
    const mobileWithCountryCode = cleanPhone.startsWith("91") && cleanPhone.length === 12
      ? cleanPhone
      : `91${cleanPhone}`;

    const url = new URL("https://control.msg91.com/api/v5/otp");
    url.searchParams.set("template_id", this.templateId);
    url.searchParams.set("mobile", mobileWithCountryCode);
    url.searchParams.set("otp", otp);
    url.searchParams.set("otp_expiry", "10");

    try {
      const response = await fetch(url.toString(), {
        method: "POST",
        headers: {
          authkey: this.authKey,
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({}),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || data?.type !== "success") {
        // Never log OTP or full phone number in production
        console.error(`MSG91 OTP send failed for ${maskPhone(cleanPhone)} (HTTP ${response.status})`);
        return {
          success: false,
          error: "SMS provider rejected the request.",
        };
      }

      return {
        success: true,
        requestId: data.request_id || data.message || undefined,
      };
    } catch (err: any) {
      console.error(`MSG91 OTP request error for ${maskPhone(cleanPhone)}:`, err?.message || "Network error");
      return {
        success: false,
        error: "SMS provider request failed.",
      };
    }
  }
}

/**
 * Validates SMS configuration and returns the active SMS provider.
 * In production, fails fast if SMS_PROVIDER or required credentials are not configured.
 */
export function getSmsProvider(): SmsProvider {
  const providerName = (process.env.SMS_PROVIDER || "").trim().toLowerCase();
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;

  if (process.env.NODE_ENV === "production") {
    if (!providerName || providerName === "console") {
      throw new Error("FATAL: SMS_PROVIDER must be configured in production (e.g. 'msg91').");
    }
    if (providerName === "msg91") {
      if (!isConfiguredValue(authKey) || !isConfiguredValue(templateId)) {
        throw new Error("FATAL: MSG91_AUTH_KEY and MSG91_TEMPLATE_ID must be configured in production.");
      }
      return new Msg91SmsProvider(authKey.trim(), templateId.trim());
    }
    throw new Error(`FATAL: Unsupported SMS_PROVIDER '${providerName}' in production.`);
  }

  // Non-production: use MSG91 only if explicitly configured with real credentials; otherwise console fallback
  if (providerName === "msg91" && isConfiguredValue(authKey) && isConfiguredValue(templateId)) {
    return new Msg91SmsProvider(authKey.trim(), templateId.trim());
  }

  return new ConsoleSmsProvider();
}
