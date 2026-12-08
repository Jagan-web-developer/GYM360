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
    const aiApiKey = Deno.env.get("AI_API_KEY") ?? "";
    const aiModel = Deno.env.get("AI_MODEL") ?? "gemini-2.5-flash";

    const { gym_id, user_id, feature_name, prompt, context = {} } = await req.json();
    if (!feature_name || !prompt) {
      return new Response(JSON.stringify({ error: "feature_name and prompt are required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Check tenant AI token limit if gym_id provided
    if (gym_id) {
      const { data: gym } = await supabase
        .from("gyms")
        .select("ai_tokens_used, subscription_plans(ai_token_limit)")
        .eq("id", gym_id)
        .single();
      const limit = gym?.subscription_plans?.ai_token_limit ?? 100000;
      if (gym && gym.ai_tokens_used >= limit) {
        return new Response(JSON.stringify({ error: "AI_TOKEN_LIMIT_REACHED", limit }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
    }

    if (!aiApiKey) {
      return new Response(JSON.stringify({
        is_ai: false,
        error: "AI_API_NOT_CONFIGURED",
        message: "Server AI_API_KEY is not configured. Configure it in Supabase Edge Function secrets."
      }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const systemInstruction = `You are GYM 360 AI Intelligence (${feature_name}). Never fabricate historical metrics not present in context. For diet or fitness advice, include a brief reminder that guidance is informational and not a medical prescription.`;
    const fullPrompt = `${systemInstruction}\n\nAuthorized Context:\n${JSON.stringify(context)}\n\nRequest:\n${prompt}`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${aiModel}:generateContent?key=${aiApiKey}`;
    const aiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: fullPrompt }] }]
      })
    });

    const aiJson = await aiRes.json();
    if (!aiRes.ok) {
      return new Response(JSON.stringify({ error: "AI_PROVIDER_ERROR", details: aiJson }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const text = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const tokensIn = aiJson?.usageMetadata?.promptTokenCount ?? Math.ceil(fullPrompt.length / 4);
    const tokensOut = aiJson?.usageMetadata?.candidatesTokenCount ?? Math.ceil(text.length / 4);

    if (gym_id) {
      await supabase.from("ai_usage").insert({
        gym_id,
        user_id: user_id || null,
        feature_name,
        provider: "gemini",
        model: aiModel,
        tokens_input: tokensIn,
        tokens_output: tokensOut,
        is_rule_based_fallback: false
      });
      await supabase.from("ai_history").insert({
        gym_id,
        user_id: user_id || null,
        feature_name,
        prompt_summary: String(prompt).slice(0, 240),
        response_payload: { text }
      });
    }

    return new Response(JSON.stringify({
      is_ai: true,
      model: aiModel,
      tokens: { input: tokensIn, output: tokensOut },
      text
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});
