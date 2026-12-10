export type ConversationAgent = 'Coding' | 'Research' | 'Image'

export interface ConversationTurn {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

export interface PromptConversation {
  id: string
  title: string
  agent: ConversationAgent
  isFavorite: boolean
  createdAt: number
  updatedAt: number
  expiresAt: number | null
  turns: ConversationTurn[]
}

export interface ConversationTurnInput {
  role: 'user' | 'assistant'
  content: string
}

export interface PromptConversationList {
  conversations: PromptConversation[]
  historyEnabled: boolean
  retentionDays: number
}
