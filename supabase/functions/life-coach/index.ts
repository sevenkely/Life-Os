const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'M�thode non autoris�e.' }), { status: 405, headers: cors })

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
    return new Response(JSON.stringify({ error: '�cris une question de 2 000 caract�res maximum.' }), { status: 400, headers: cors })
  }
  const key = Deno.env.get('GEMINI_API_KEY')
  if (!key) return new Response(JSON.stringify({ error: 'La cl� Gemini doit �tre ajout�e dans les secrets Supabase.' }), { status: 503, headers: cors })

  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash'
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30000)
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Tu es un coach personnel francophone. Aide � transformer une r�flexion en une prochaine action concr�te, courte et bienveillante. Ne donne pas de conseil de trading financier personnalis� ni de directive religieuse. R�ponds en 150 mots maximum.' }] },
        contents: [{ role: 'user', parts: [{ text: question.trim() }] }],
        generationConfig: { maxOutputTokens: 450 },
      }),
    })
    if (!response.ok) {
      const failure = await response.json().catch(() => ({}))
      const code = String(failure?.error?.status || '')
      const description = String(failure?.error?.message || '')
      console.error('Gemini request failed', { status: response.status, code })
      let error = `Gemini a refus� la requ�te (${response.status}). V�rifie le mod�le et la cl� dans Supabase.`
      if (/API_KEY_INVALID|API key not valid|API key expired/i.test(description)) error = 'La cl� API Gemini est invalide ou expir�e. Remplace GEMINI_API_KEY dans les secrets Supabase.'
      else if (response.status === 429) error = 'Limite ou quota Gemini atteint (429). V�rifie les limites de ton projet dans Google AI Studio.'
      else if (response.status === 403) error = 'Acc�s Gemini refus� (403). V�rifie les restrictions de la cl� et la facturation du projet Google.'
      else if (response.status === 404) error = `Mod�le Gemini introuvable (404). V�rifie GEMINI_MODEL dans les secrets Supabase.`
      else if (response.status >= 500) error = `Service Gemini momentan�ment indisponible (${response.status}). R�essaie dans quelques minutes.`
      return new Response(JSON.stringify({ error }), { status: 502, headers: cors })
    }
    const result = await response.json()
    const answer = result.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || '').join('').trim()
    if (!answer) return new Response(JSON.stringify({ error: 'Aucune r�ponse g�n�r�e.' }), { status: 502, headers: cors })
    return new Response(JSON.stringify({ answer }), { headers: cors })
  } catch (error) {
    console.error('Gemini transport failed', error instanceof Error ? error.name : 'unknown')
    return new Response(JSON.stringify({ error: error instanceof Error && error.name === 'AbortError' ? 'Le coach a d�pass� le d�lai de r�ponse.' : 'Connexion � Gemini impossible. R�essaie dans quelques minutes.' }), { status: 504, headers: cors })
  } finally { clearTimeout(timeout) }
})

