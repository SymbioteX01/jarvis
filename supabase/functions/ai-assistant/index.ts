// Supabase Edge Function: Provider-independent AI Assistant
// Keeps AI provider API keys strictly server-side (Deno.env).
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const SYSTEM_PROMPT = `You are JARVIS, an AI Personal Life Operating System.
Respond concisely and emit structured tool calls when the user asks to create tasks, reminders, goals, or modify their schedule.
Never fabricate database results.`;

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    const { message, context } = await req.json();
    const openAiKey = Deno.env.get('OPENAI_API_KEY');
    const geminiKey = Deno.env.get('GEMINI_API_KEY');

    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${SYSTEM_PROMPT}\nContext: ${JSON.stringify(context)}\nUser: ${message}` }],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? 'I processed your request.';
      return new Response(JSON.stringify({ reply, toolCalls: [] }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (openAiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: `Context: ${JSON.stringify(context)}\nUser: ${message}` },
          ],
        }),
      });
      const data = await res.json();
      const reply = data?.choices?.[0]?.message?.content ?? 'I processed your request.';
      return new Response(JSON.stringify({ reply, toolCalls: [] }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        error: 'No server-side AI provider key configured. Falling back to client offline NLU.',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
