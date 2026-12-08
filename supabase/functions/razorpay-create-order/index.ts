import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const razorpayKeyId = Deno.env.get("RAZORPAY_KEY_ID") ?? "";
    const razorpayKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET") ?? "";

    if (!razorpayKeyId || !razorpayKeySecret) {
      return new Response(JSON.stringify({
        error: "RAZORPAY_NOT_CONFIGURED",
        message: "Server-side Razorpay secrets are not configured in Supabase Edge Function secrets."
      }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: userData } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));

    const { gym_id, branch_id, member_id, purpose, reference_id, amount_inr, method = "razorpay_upi", notes = {} } = await req.json();

    if (!gym_id || !purpose || !Number.isFinite(Number(amount_inr)) || Number(amount_inr) <= 0) {
      return new Response(JSON.stringify({ error: "Invalid order payload" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // Integer paise conversion avoids IEEE-754 floating-point drift
    const amountPaise = Math.round(Number(amount_inr) * 100);
    const receipt = `GYM360-${purpose.toUpperCase()}-${Date.now()}`;

    const basicAuth = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${basicAuth}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt,
        notes: { ...notes, gym_id, purpose, user_id: userData?.user?.id ?? "guest" }
      })
    });

    const rzpOrder = await rzpRes.json();
    if (!rzpRes.ok) {
      return new Response(JSON.stringify({ error: "RAZORPAY_ORDER_FAILED", details: rzpOrder }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const { data: paymentRow, error: dbErr } = await supabase.from("payments").insert({
      gym_id,
      branch_id: branch_id || null,
      member_id: member_id || null,
      payment_purpose: purpose,
      reference_id: reference_id || null,
      amount: (amountPaise / 100).toFixed(2),
      currency: "INR",
      method,
      razorpay_order_id: rzpOrder.id,
      status: "created"
    }).select().single();

    if (dbErr) throw dbErr;

    return new Response(JSON.stringify({
      order_id: rzpOrder.id,
      amount_paise: amountPaise,
      currency: "INR",
      key_id: razorpayKeyId,
      payment_record_id: paymentRow.id
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});
