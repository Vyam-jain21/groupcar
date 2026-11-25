import { prisma } from "./prisma";

export async function createInAppNotification({
  userId,
  title,
  message,
}: {
  userId: string;
  title: string;
  message: string;
}) {
  try {
    return await prisma.notification.create({
      data: {
        userId,
        title,
        message,
      },
    });
  } catch (err) {
    console.error("Failed to create in-app notification:", err);
  }
}

/**
 * Generate formatted WhatsApp share URL with pre-filled message
 */
export function generateWhatsAppShareUrl({
  dealId,
  carName,
  cityName,
  appUrl,
}: {
  dealId: string;
  carName: string;
  cityName: string;
  appUrl?: string;
}): string {
  const base = appUrl || (typeof window !== "undefined" ? window.location.origin : "https://groupcar.in");
  const dealUrl = `${base}/deals/${dealId}`;
  
  const text = `Hey! I found an amazing GroupCar deal for the ${carName} in ${cityName}. We can join together as verified buyers to unlock an exclusive group discount negotiated with authorized dealerships! Check it out: ${dealUrl}`;
  
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}

/**
 * Extensible email dispatch placeholder
 */
export async function sendEmailNotification({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  console.log(`[EMAIL DISPATCH PLACEHOLDER] To: ${to} | Subject: "${subject}"`);
  return { success: true };
}
