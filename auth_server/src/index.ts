import { readFileSync } from 'node:fs'
import { createServer } from 'node:https'
import path from 'node:path'
import { app } from './app'
import { env } from './config/env'
import { pool } from './db'

const startServer = (onListening: () => void) => {
  if (env.nodeEnv === 'development') {
    const certDirectory = path.resolve(process.cwd(), '.certs')
    return createServer({
      key: readFileSync(path.join(certDirectory, 'localhost-key.pem')),
      cert: readFileSync(path.join(certDirectory, 'localhost.pem')),
    }, app).listen(env.port, '127.0.0.1', onListening)
  }
  return app.listen(env.port, onListening)
}

const server = startServer(() => {
  console.info(env.nodeEnv === 'development'
    ? `PromptPilot auth server listening on https://localhost:${env.port}`
    : `PromptPilot auth server listening on port ${env.port}`)
})

async function shutdown(signal: string) {
  console.info(`${signal} received; shutting down`)
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))
