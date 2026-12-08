export const ENV = Object.freeze({
  APP_NAME: 'GYM 360',
  TAGLINE: 'One Platform. Complete Gym Management.',
  SUPABASE_URL: (typeof window !== 'undefined' && window.__GYM360_ENV__?.SUPABASE_URL) || '',
  SUPABASE_ANON_KEY: (typeof window !== 'undefined' && window.__GYM360_ENV__?.SUPABASE_ANON_KEY) || '',
  PUBLIC_GYM_ID: (typeof window !== 'undefined' && window.__GYM360_ENV__?.PUBLIC_GYM_ID) || '',
  PUBLIC_BRANCH_ID: (typeof window !== 'undefined' && window.__GYM360_ENV__?.PUBLIC_BRANCH_ID) || '',
  RAZORPAY_KEY_ID: (typeof window !== 'undefined' && window.__GYM360_ENV__?.RAZORPAY_KEY_ID) || '',
  WHATSAPP_PUBLIC_NUMBER: (typeof window !== 'undefined' && window.__GYM360_ENV__?.WHATSAPP_PUBLIC_NUMBER) || '919876543210',
  DEFAULT_CURRENCY: 'INR',
  DEFAULT_LOCALE: 'en-IN',
  BIOMETRIC_ADAPTER_MODE: 'configurable_webhook'
});

export function isSupabaseConfigured() {
  return Boolean(ENV.SUPABASE_URL && ENV.SUPABASE_ANON_KEY && !ENV.SUPABASE_URL.includes('your-project-ref'));
}

export function isRazorpayConfigured() {
  return Boolean(ENV.RAZORPAY_KEY_ID && !ENV.RAZORPAY_KEY_ID.includes('xxxxxxxx'));
}
