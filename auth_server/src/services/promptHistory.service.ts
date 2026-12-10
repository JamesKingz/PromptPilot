import crypto from 'node:crypto'
import { and, desc, eq, gt, isNotNull, isNull, lte, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db'
import { promptConversations, users } from '../db/schema'
import { HttpError } from '../utils/http'

const agentSchema = z.enum(['Coding', 'Research', 'Image'])
const turnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(16_000).refine((content) => content.trim().length > 0),
})
const turnsSchema = z.tuple([turnSchema, turnSchema]).refine(
  (turns) => turns[0].role === 'user' && turns[1].role === 'assistant',
  'A conversation update must contain a user prompt and a generated response',
)

type ConversationTurn = {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

function parseConversationInput(agentValue: unknown, turnsValue: unknown) {
  const agentResult = agentSchema.safeParse(agentValue)
  const turnsResult = turnsSchema.safeParse(turnsValue)
  if (!agentResult.success || !turnsResult.success) {
    throw new HttpError(400, 'Conversation data is invalid')
  }

  const now = Date.now()
  const turns: ConversationTurn[] = turnsResult.data.map((turn, index) => ({
    ...turn,
    id: crypto.randomUUID(),
    createdAt: now + index,
  }))

  return { agent: agentResult.data, turns }
}

async function getHistoryPreferences(userId: string) {
  const [user] = await db.select({
    promptHistoryEnabled: users.promptHistoryEnabled,
    promptRetentionDays: users.promptRetentionDays,
  }).from(users).where(eq(users.id, userId)).limit(1)

  if (!user) throw new HttpError(404, 'Account unavailable')
  return user
}

function toConversationResponse(conversation: typeof promptConversations.$inferSelect) {
  return {
    id: conversation.id,
    title: conversation.title,
    agent: conversation.agent,
    isFavorite: conversation.isFavorite,
    createdAt: conversation.createdAt.getTime(),
    updatedAt: conversation.updatedAt.getTime(),
    expiresAt: conversation.expiresAt?.getTime() ?? null,
    turns: conversation.turns,
  }
}

function getExpiryDate(retentionDays: number, from = new Date()) {
  if (retentionDays === -1) return null
  const safeRetentionDays = [7, 30, 90].includes(retentionDays) ? retentionDays : 30
  return new Date(from.getTime() + safeRetentionDays * 24 * 60 * 60 * 1000)
}

export async function listPromptConversations(userId: string) {
  const preferences = await getHistoryPreferences(userId)
  const now = new Date()

  await db.delete(promptConversations).where(and(
    eq(promptConversations.userId, userId),
    eq(promptConversations.isFavorite, false),
    isNotNull(promptConversations.expiresAt),
    lte(promptConversations.expiresAt, now),
  ))

  const rows = await db.select().from(promptConversations)
    .where(eq(promptConversations.userId, userId))
    .orderBy(desc(promptConversations.updatedAt))

  return {
    conversations: rows.map(toConversationResponse),
    historyEnabled: preferences.promptHistoryEnabled,
    retentionDays: preferences.promptRetentionDays,
  }
}

export async function createPromptConversation(userId: string, agentValue: unknown, turnsValue: unknown) {
  const preferences = await getHistoryPreferences(userId)
  if (!preferences.promptHistoryEnabled) {
    throw new HttpError(409, 'Prompt history is turned off', 'HISTORY_DISABLED')
  }

  const { agent, turns } = parseConversationInput(agentValue, turnsValue)
  const titleText = turns[0].content.replace(/\s+/g, ' ').trim()
  const title = titleText.length > 120 ? `${titleText.slice(0, 117).trimEnd()}…` : titleText
  const now = new Date()
  const [conversation] = await db.insert(promptConversations).values({
    userId,
    title,
    agent,
    turns,
    createdAt: now,
    updatedAt: now,
    expiresAt: getExpiryDate(preferences.promptRetentionDays, now),
  }).returning()

  return toConversationResponse(conversation)
}

export async function appendPromptConversation(
  userId: string,
  conversationId: string,
  agentValue: unknown,
  turnsValue: unknown,
) {
  const preferences = await getHistoryPreferences(userId)
  if (!preferences.promptHistoryEnabled) {
    throw new HttpError(409, 'Prompt history is turned off', 'HISTORY_DISABLED')
  }

  const { agent, turns } = parseConversationInput(agentValue, turnsValue)
  const now = new Date()
  const [conversation] = await db.update(promptConversations).set({
    agent,
    turns: sql`${promptConversations.turns} || ${JSON.stringify(turns)}::jsonb`,
    updatedAt: now,
    expiresAt: getExpiryDate(preferences.promptRetentionDays, now),
  }).where(and(
    eq(promptConversations.id, conversationId),
    eq(promptConversations.userId, userId),
    or(
      eq(promptConversations.isFavorite, true),
      isNull(promptConversations.expiresAt),
      gt(promptConversations.expiresAt, now),
    ),
  )).returning()

  if (!conversation) throw new HttpError(404, 'Conversation not found')
  return toConversationResponse(conversation)
}

export async function setPromptConversationFavorite(
  userId: string,
  conversationId: string,
  favoriteValue: unknown,
) {
  const favoriteResult = z.boolean().safeParse(favoriteValue)
  if (!favoriteResult.success) throw new HttpError(400, 'Favorite state is invalid')

  const [conversation] = await db.update(promptConversations).set({
    isFavorite: favoriteResult.data,
    updatedAt: new Date(),
  }).where(and(
    eq(promptConversations.id, conversationId),
    eq(promptConversations.userId, userId),
    or(
      eq(promptConversations.isFavorite, true),
      isNull(promptConversations.expiresAt),
      gt(promptConversations.expiresAt, new Date()),
    ),
  )).returning()

  if (!conversation) throw new HttpError(404, 'Conversation not found')

  if (!favoriteResult.data && conversation.expiresAt && conversation.expiresAt <= new Date()) {
    await db.delete(promptConversations).where(and(
      eq(promptConversations.id, conversationId),
      eq(promptConversations.userId, userId),
    ))
    return { conversation: null, removed: true }
  }

  return { conversation: toConversationResponse(conversation), removed: false }
}

export async function deletePromptConversation(userId: string, conversationId: string) {
  const [deleted] = await db.delete(promptConversations).where(and(
    eq(promptConversations.id, conversationId),
    eq(promptConversations.userId, userId),
  )).returning({ id: promptConversations.id })

  if (!deleted) throw new HttpError(404, 'Conversation not found')
}

export async function clearPromptConversations(userId: string) {
  await db.delete(promptConversations).where(eq(promptConversations.userId, userId))
}

export async function purgeExpiredPromptConversations() {
  await db.delete(promptConversations).where(and(
    eq(promptConversations.isFavorite, false),
    isNotNull(promptConversations.expiresAt),
    lte(promptConversations.expiresAt, new Date()),
  ))
}
