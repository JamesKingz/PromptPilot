import { app } from './app'
import { env } from './config/env'
import { pool } from './db'
import { purgeExpiredPromptConversations } from './services/promptHistory.service'

const startServer = (onListening: () => void) => {
  if (env.nodeEnv === 'development') {
    return app.listen(env.port, '127.0.0.1', onListening)
  }
  return app.listen(env.port, onListening)
}

const server = startServer(() => {
  console.info(env.nodeEnv === 'development'
    ? `PromptPilot auth server listening on http://localhost:${env.port}`
    : `PromptPilot auth server listening on port ${env.port}`)
})

const conversationCleanupTimer = setInterval(() => {
  void purgeExpiredPromptConversations().catch((error: unknown) => {
    console.error('Conversation retention cleanup failed', error)
  })
}, 60 * 60 * 1000)
conversationCleanupTimer.unref()
void purgeExpiredPromptConversations().catch((error: unknown) => {
  console.error('Conversation retention cleanup failed', error)
})

async function shutdown(signal: string) {
  console.info(`${signal} received; shutting down`)
  clearInterval(conversationCleanupTimer)
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))
