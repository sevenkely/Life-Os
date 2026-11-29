import { validate, type State } from './model'

export const cloudUrl = 'https://ibhqobebswpspnwdeaix.supabase.co'
export const publishableKey = 'sb_publishable_HEZ4oN7H8dmcxhWf6-v-Sg_xj646r3Q'
const sessionKey = 'life-os.cloud.session'

export type Session = { access_token: string; refresh_token: string; expires_at: number; user: { id: string; email?: string } }
let session: Session | null = null
let refreshing: Promise<Session> | null = null

function store(value: Session | null) {
  session = value
  if (value) localStorage.setItem(sessionKey, JSON.stringify(value))
  else localStorage.removeItem(sessionKey)
}

async function api(path: string, init: RequestInit = {}, token?: string) {
  const response = await fetch(cloudUrl + path, {
    ...init,
    headers: { apikey: publishableKey, ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json', ...init.headers },
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.message || error.msg || error.error_description || error.error || `Erreur réseau (${response.status})`)
  }
  return response.status === 204 ? null : response.json()
}

export async function signIn(email: string, password: string): Promise<Session> {
  const result = await api('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) })
  store({ ...result, expires_at: Math.floor(Date.now() / 1000) + result.expires_in })
  return session!
}

export async function signUp(email: string, password: string): Promise<boolean> {
  const result = await api('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password }) })
  if (result.access_token) {
    store({ ...result, expires_at: Math.floor(Date.now() / 1000) + result.expires_in })
    return true
  }
  return false
}

export async function currentSession(): Promise<Session | null> {
  if (!session) {
    try { session = JSON.parse(localStorage.getItem(sessionKey) || 'null') }
    catch { store(null) }
  }
  if (!session?.user?.id || !session.refresh_token) return null
  if (session.expires_at > Date.now() / 1000 + 60) return session
  if (!refreshing) refreshing = api('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST', body: JSON.stringify({ refresh_token: session.refresh_token }),
  }).then(result => {
    store({ ...result, expires_at: Math.floor(Date.now() / 1000) + result.expires_in })
    return session!
  }).catch(error => { if (!navigator.onLine && session) return session; store(null); throw error }).finally(() => { refreshing = null })
  return refreshing
}

export async function signOut() {
  const old = session
  store(null)
  if (old) await api('/auth/v1/logout', { method: 'POST' }, old.access_token).catch(() => {})
}

export async function readRemote(): Promise<{ state: State | null; revision: number }> {
  const active = await currentSession()
  if (!active) throw new Error('Session expirée. Connecte-toi à nouveau.')
  const rows = await api('/rest/v1/life_os_states?select=state,revision&user_id=eq.' + encodeURIComponent(active.user.id), {}, active.access_token)
  const row = rows[0]
  if (!row) return { state: null, revision: 0 }
  if (!validate(row.state)) throw new Error('Données cloud incompatibles. Contacte le support avant de modifier ce compte.')
  return { state: row.state, revision: row.revision }
}

export async function writeRemote(state: State, revision: number): Promise<number> {
  if (!validate(state)) throw new Error('Données invalides.')
  const active = await currentSession()
  if (!active) throw new Error('Session expirée. Connecte-toi à nouveau.')
  return api('/rest/v1/rpc/save_life_os_state', { method: 'POST', body: JSON.stringify({ expected_revision: revision, next_state: state }) }, active.access_token)
}

export async function askCoach(question: string): Promise<string> {
  const active = await currentSession()
  if (!active) throw new Error('Connecte-toi pour utiliser le coach.')
  const result = await api('/functions/v1/life-coach', { method: 'POST', body: JSON.stringify({ question }) }, active.access_token)
  return result.answer
}
