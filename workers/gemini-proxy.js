// homelight-gemini — Cloudflare Worker that proxies Gemini API calls so the
// API key never ships in index.html.
//
// Deployed manually via the Cloudflare dashboard (Workers & Pages → homelight-gemini
// → Edit code). The key lives in the worker secret GEMINI_API_KEY (Settings →
// Variables and Secrets), never in this file.
//
// The app POSTs a normal Gemini generateContent body plus a `model` field; the body
// is forwarded as-is, so features like `tools: [{google_search:{}}]` (used by the
// recipe finder) pass straight through.
//
// Note: CORS only stops other websites' browsers from using this; it does not stop
// direct requests (curl etc.). Worst case someone burns the free Gemini quota.
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = ['https://weissingersean-commits.github.io'];
    const corsHeaders = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (request.method === 'OPTIONS') return new Response(null, {headers: corsHeaders});
    if (request.method !== 'POST') return new Response('Method not allowed', {status:405, headers:corsHeaders});
    try {
      const body = await request.json();
      const model = body.model || 'gemini-2.5-flash-lite';
      delete body.model;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`,
        {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)}
      );
      const data = await res.json();
      return new Response(JSON.stringify(data), {status:res.status, headers:{'Content-Type':'application/json',...corsHeaders}});
    } catch(e) {
      return new Response(JSON.stringify({error:{message:e.message}}), {status:500, headers:{'Content-Type':'application/json',...corsHeaders}});
    }
  }
};
