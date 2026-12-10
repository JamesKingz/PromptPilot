import type {
  ConversationTurnInput,
  PromptConversation,
  PromptConversationList,
} from '../recent-conversations/conversationTypes'

const API_BASE = '/api/auth'
let accessToken: string | null = null
let csrfToken: string | null = null
let restoreSessionPromise: Promise<{ user: { id: string; username: string } } | null> | null = null

type ApiObject = Record<string, unknown>

type AuthenticatedUser = {
  id: string
  username: string
}

type AccountUser = AuthenticatedUser & {
  email: string
  promptHistoryEnabled: boolean
  promptRetentionDays: number
}

type ChallengeResponse = {
  challengeId: string
}

type AuthResponse = {
  user: AuthenticatedUser
  accessToken: string
}

type SessionListResponse = {
  sessions: Array<{
    id: string
    isCurrent: boolean
    userAgent?: string | null
    ipAddress?: string | null
    expiresAt: string
  }>
}

const isApiObject = (value: unknown): value is ApiObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

async function ensureCsrf(): Promise<string> {
  if (csrfToken) return csrfToken
  const response = await fetch(`${API_BASE}/csrf`, { credentials: 'include' })
  const parsedData: unknown = await response.json()
  const data = isApiObject(parsedData) ? parsedData : {}
  if (!response.ok) {
    throw new Error(typeof data.message === 'string' ? data.message : 'Could not initialize security session')
  }
  if (typeof data.csrfToken !== 'string' || !data.csrfToken) {
    throw new Error('Could not initialize security session')
  }
  csrfToken = data.csrfToken
  return data.csrfToken
}

async function request<T = ApiObject>(
  path: string,
  body?: unknown,
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  allowRefresh = true,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (body !== undefined) headers['X-CSRF-Token'] = await ensureCsrf()
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const response = await fetch(`${API_BASE}${path}`, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const parsedData: unknown = await response.json().catch(() => ({
    message: 'The server returned an invalid response.',
  }))
  const data = isApiObject(parsedData) ? parsedData : {}
  if (
    allowRefresh &&
    response.status === 401 &&
    path !== '/refresh' &&
    accessToken &&
    (data.code === 'TOKEN_EXPIRED' || data.code === 'TOKEN_INVALID')
  ) {
    await ensureCsrf()
    const refreshResponse = await fetch(`${API_BASE}/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': await ensureCsrf(),
      },
      credentials: 'include',
      body: '{}',
    })
    const parsedRefreshData: unknown = await refreshResponse.json().catch(() => ({}))
    const refreshData = isApiObject(parsedRefreshData) ? parsedRefreshData : {}
    if (refreshResponse.ok && typeof refreshData.accessToken === 'string') {
      accessToken = refreshData.accessToken
      return request<T>(path, body, method, false)
    }
  }
  if (!response.ok) {
    throw new Error(typeof data.message === 'string' ? data.message : 'Request failed')
  }
  if (!isApiObject(parsedData)) throw new Error('The server returned an invalid response.')
  return parsedData as T
}

export async function register(input: {
  username: string
  email: string
  password: string
  confirmPassword: string
  termsAccepted: boolean
  syncPrompts: boolean
}) {
  return request<ChallengeResponse>('/register', input)
}

export async function verifyRegistration(challengeId: string, code: string) {
  const data = await request<AuthResponse>('/verify-registration', { challengeId, code })
  accessToken = data.accessToken
  return data
}

export async function login(email: string, password: string) {
  return request<ChallengeResponse>('/login', { email, password })
}

export async function verifyLogin(challengeId: string, code: string, rememberMe: boolean) {
  const data = await request<AuthResponse>('/verify-login', { challengeId, code, rememberMe })
  accessToken = data.accessToken
  return data
}

export async function resendOtp(challengeId: string) {
  return request<ChallengeResponse>('/resend-otp', { challengeId })
}

export async function forgotPassword(email: string) {
  return request<ChallengeResponse>('/forgot-password', { email })
}

export async function resetPassword(challengeId: string, code: string, newPassword: string, confirmPassword: string) {
  const data = await request<{ message: string }>(
    '/reset-password',
    { challengeId, code, newPassword, confirmPassword },
  )
  accessToken = null
  return data
}

export async function logout() {
  try {
    await request('/logout', {})
  } finally {
    accessToken = null
  }
}

export async function updateUsername(username: string) {
  return request<{ user: AccountUser }>('/account/username', { username }, 'PATCH')
}

export async function changePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
  const data = await request('/account/change-password', { currentPassword, newPassword, confirmPassword }, 'POST')
  accessToken = null
  return data
}

export async function updatePromptHistory(enabled: boolean, retentionDays: number) {
  return request<{ user: AccountUser }>('/account/history', { enabled, retentionDays }, 'PATCH')
}

export async function getPromptConversations(): Promise<PromptConversationList> {
  return request<PromptConversationList>('/conversations')
}

export async function createPromptConversation(
  agent: PromptConversation['agent'],
  turns: ConversationTurnInput[],
): Promise<PromptConversation> {
  const result = await request<{ conversation: PromptConversation }>('/conversations', { agent, turns })
  return result.conversation
}

export async function appendPromptConversation(
  conversationId: string,
  agent: PromptConversation['agent'],
  turns: ConversationTurnInput[],
): Promise<PromptConversation> {
  const result = await request<{ conversation: PromptConversation }>(
    `/conversations/${conversationId}`,
    { agent, turns },
    'PATCH',
  )
  return result.conversation
}

export async function updatePromptConversationFavorite(
  conversationId: string,
  isFavorite: boolean,
): Promise<{ conversation: PromptConversation | null; removed: boolean }> {
  return request<{ conversation: PromptConversation | null; removed: boolean }>(
    `/conversations/${conversationId}/favorite`,
    { isFavorite },
    'PATCH',
  )
}

export async function deletePromptConversation(conversationId: string) {
  return request<{ message: string }>(`/conversations/${conversationId}`, {}, 'DELETE')
}

export async function clearPromptConversations() {
  return request<{ message: string }>('/conversations', {}, 'DELETE')
}

export async function deleteAccount(password: string) {
  return request<{ message: string }>('/account', { password }, 'DELETE')
}

export async function getSessions(): Promise<SessionListResponse> {
  return request('/sessions')
}

export async function revokeSession(sessionId: string) {
  return request<{ message: string }>(`/sessions/${sessionId}`, {}, 'DELETE')
}

export async function revokeOtherSessions() {
  return request<{ message: string }>('/sessions/revoke-others', {}, 'POST')
}

export async function getMe(): Promise<{ user: AccountUser }> {
  return request('/me')
}

export function restoreSession() {
  if (restoreSessionPromise) return restoreSessionPromise

  restoreSessionPromise = (async () => {
    try {
      await ensureCsrf()
      const refreshData = await request<{ accessToken: string }>('/refresh', {}, 'POST')
      accessToken = refreshData.accessToken
      const meData = await getMe()
      return meData
    } catch {
      accessToken = null
      return null
    } finally {
      restoreSessionPromise = null
    }
  })()

  return restoreSessionPromise
}
