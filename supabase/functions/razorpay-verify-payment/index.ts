import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const razorpayKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET") ?? "";

    if (!razorpayKeySecret) {
      return new Response(JSON.stringify({ error: "RAZORPAY_SECRET_MISSING" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return new Response(JSON.stringify({ error: "Missing verification parameters" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const expected = await hmacSha256Hex(razorpayKeySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (expected !== razorpay_signature) {
      return new Response(JSON.stringify({ verified: false, error: "INVALID_SIGNATURE" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Idempotent check to prevent duplicate reconciliation
    const { data: existing } = await supabase
      .from("payments")
      .select("*")
      .eq("razorpay_order_id", razorpay_order_id)
      .single();

    if (!existing) {
      return new Response(JSON.stringify({ error: "Payment order not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    if (existing.status === "captured" && existing.signature_verified) {
      return new Response(JSON.stringify({ verified: true, duplicate: true, payment: existing }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const { data: updated, error: upErr } = await supabase
      .from("payments")
      .update({
        razorpay_payment_id,
        razorpay_signature,
        signature_verified: true,
        status: "captured",
        paid_at: new Date().toISOString()
      })
      .eq("id", existing.id)
      .select()
      .single();

    if (upErr) throw upErr;

    // Reconcile linked invoice / order / income ledger
    if (updated.invoice_id) {
      await supabase.from("invoices").update({ status: "paid", paid_amount: updated.amount }).eq("id", updated.invoice_id);
    }
    if (updated.payment_purpose === "order" && updated.reference_id) {
      await supabase.from("orders").update({ payment_status: "paid" }).eq("id", updated.reference_id);
    }
    const categoryMap: Record<string, string> = {
      membership: "membership",
      order: "product_sales",
      booking: "service",
      locker: "locker_rental"
    };
    if (categoryMap[updated.payment_purpose]) {
      await supabase.from("income").insert({
        gym_id: updated.gym_id,
        branch_id: updated.branch_id,
        category: categoryMap[updated.payment_purpose],
        description: `Verified Razorpay ${updated.payment_purpose} (${razorpay_payment_id})`,
        amount: updated.amount,
        payment_mode: "razorpay",
        payment_id: updated.id
      });
    }

    return new Response(JSON.stringify({ verified: true, payment: updated }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});
