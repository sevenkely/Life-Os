const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'Méthode non autorisée.' }), { status: 405, headers: cors })

  const authorization = request.headers.get('Authorization') || ''
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const publicKey = Deno.env.get('SUPABASE_ANON_KEY') || ''
  const identity = await fetch(supabaseUrl + '/auth/v1/user', {
    headers: { Authorization: authorization, apikey: publicKey },
  })
  if (!identity.ok) return new Response(JSON.stringify({ error: 'Connecte-toi pour utiliser le coach.' }), { status: 401, headers: cors })

  let question: unknown
  try { question = (await request.json()).question }
  catch { return new Response(JSON.stringify({ error: 'Question invalide.' }), { status: 400, headers: cors }) }
  if (typeof question !== 'string' || !question.trim() || question.length > 2000) {
    return new Response(JSON.stringify({ error: 'Écris une question de 2 000 caractères maximum.' }), { status: 400, headers: cors })
  }
  const key = Deno.env.get('GEMINI_API_KEY')
  if (!key) return new Response(JSON.stringify({ error: 'La clé Gemini doit être ajoutée dans les secrets Supabase.' }), { status: 503, headers: cors })

  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash'
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30000)
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Tu es un coach personnel francophone. Aide à transformer une réflexion en une prochaine action concrète, courte et bienveillante. Ne donne pas de conseil de trading financier personnalisé ni de directive religieuse. Réponds en 150 mots maximum.' }] },
        contents: [{ role: 'user', parts: [{ text: question.trim() }] }],
        generationConfig: { maxOutputTokens: 450 },
      }),
    })
    if (!response.ok) return new Response(JSON.stringify({ error: 'Gemini est indisponible pour le moment. Vérifie la clé et le modèle dans Supabase.' }), { status: 502, headers: cors })
    const result = await response.json()
    const answer = result.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || '').join('').trim()
    if (!answer) return new Response(JSON.stringify({ error: 'Aucune réponse générée.' }), { status: 502, headers: cors })
    return new Response(JSON.stringify({ answer }), { headers: cors })
  } catch {
    return new Response(JSON.stringify({ error: 'Le coach a dépassé le délai de réponse.' }), { status: 504, headers: cors })
  } finally { clearTimeout(timeout) }
})
