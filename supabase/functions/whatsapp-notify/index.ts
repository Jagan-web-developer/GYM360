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
    const waToken = Deno.env.get("WHATSAPP_ACCESS_TOKEN") ?? "";
    const waPhoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ?? "";
    const waVersion = Deno.env.get("WHATSAPP_API_VERSION") ?? "v20.0";

    const { gym_id, user_id, to_phone, event_type, title, message, template_name } = await req.json();
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    if (!to_phone || !message) {
      return new Response(JSON.stringify({ error: "to_phone and message required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // Respect user opt-out preferences if user_id is known
    if (user_id) {
      const { data: prof } = await supabase.from("profiles").select("whatsapp_opt_in").eq("id", user_id).single();
      if (prof && prof.whatsapp_opt_in === false) {
        return new Response(JSON.stringify({ skipped: true, reason: "User opted out of WhatsApp messages" }), {
          status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
    }

    if (!waToken || !waPhoneId) {
      await supabase.from("notifications").insert({
        gym_id: gym_id || null,
        user_id: user_id || null,
        channel: "whatsapp",
        event_type: event_type || "general",
        title: title || "WhatsApp Notification",
        message,
        delivery_status: "failed"
      });
      return new Response(JSON.stringify({
        sent: false,
        error: "WHATSAPP_API_NOT_CONFIGURED",
        message: "Configure WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in Supabase secrets."
      }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const cleanPhone = String(to_phone).replace(/[^0-9]/g, "");
    const payload = template_name
      ? { messaging_product: "whatsapp", to: cleanPhone, type: "template", template: { name: template_name, language: { code: "en" } } }
      : { messaging_product: "whatsapp", to: cleanPhone, type: "text", text: { body: message } };

    const waRes = await fetch(`https://graph.facebook.com/${waVersion}/${waPhoneId}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${waToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const waData = await waRes.json();

    await supabase.from("notifications").insert({
      gym_id: gym_id || null,
      user_id: user_id || null,
      channel: "whatsapp",
      event_type: event_type || "general",
      title: title || "WhatsApp Notification",
      message,
      delivery_status: waRes.ok ? "sent" : "failed",
      provider_message_id: waData?.messages?.[0]?.id ?? null
    });

    return new Response(JSON.stringify({ sent: waRes.ok, response: waData }), {
      status: waRes.ok ? 200 : 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});
