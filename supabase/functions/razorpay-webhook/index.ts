import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function verifyWebhookSignature(secret: string, bodyText: string, signature: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(bodyText));
  const hex = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === signature;
}

serve(async (req) => {
  try {
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!webhookSecret) {
      return new Response("RAZORPAY_WEBHOOK_SECRET not configured", { status: 503 });
    }

    const bodyText = await req.text();
    const sig = req.headers.get("x-razorpay-signature") ?? "";
    const ok = await verifyWebhookSignature(webhookSecret, bodyText, sig);
    if (!ok) {
      return new Response("Invalid webhook signature", { status: 400 });
    }

    const event = JSON.parse(bodyText);
    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const paymentEntity = event?.payload?.payment?.entity;

    if (event.event === "payment.captured" && paymentEntity) {
      await supabase
        .from("payments")
        .update({
          razorpay_payment_id: paymentEntity.id,
          signature_verified: true,
          status: "captured",
          paid_at: new Date().toISOString()
        })
        .eq("razorpay_order_id", paymentEntity.order_id);
    } else if (event.event === "payment.failed" && paymentEntity) {
      await supabase
        .from("payments")
        .update({ status: "failed" })
        .eq("razorpay_order_id", paymentEntity.order_id);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});
