import type { Order } from "@shared/schema";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM_EMAIL = process.env.FROM_EMAIL || "onboarding@resend.dev";

/**
 * Sends an order confirmation email. Email failure is non-blocking —
 * errors are logged but not re-thrown.
 */
export async function sendOrderConfirmation(order: Order): Promise<void> {
  if (!RESEND_API_KEY) {
    console.info(`[email] RESEND_API_KEY not set — skipping confirmation email for order ${order.id}`);
    return;
  }

  const { firstName, lastName, address, city, postcode, country } = order.shippingAddress;
  const subject = `AmzelHome Order Confirmation — #${order.id.slice(0, 8).toUpperCase()}`;

  const text = [
    `Hi ${firstName} ${lastName},`,
    "",
    "Thank you for your order! Here's a summary:",
    "",
    `Order ID:    ${order.id}`,
    `Total:       €${order.totalEur.toFixed(2)}`,
    `Status:      ${order.status}`,
    "",
    "Shipping address:",
    `  ${firstName} ${lastName}`,
    `  ${address}`,
    `  ${city} ${postcode}`,
    `  ${country}`,
    "",
    "We'll be in touch within 3 business days to arrange delivery.",
    "",
    "— The AmzelHome Team",
  ].join("\n");

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(RESEND_API_KEY);
    await resend.emails.send({
      from: FROM_EMAIL,
      to: order.customerEmail,
      subject,
      text,
    });
  } catch (err) {
    console.error(`[email] Failed to send confirmation for order ${order.id}:`, err);
  }
}
