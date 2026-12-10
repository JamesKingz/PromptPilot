import { useMemo, useState } from 'react'
import type { PromptConversation } from './conversationTypes'
import './recent-conversations.css'

type RecentConversationsProps = {
  conversations: PromptConversation[]
  selectedConversationId: string | null
  username: string
  historyEnabled: boolean
  privateMode: boolean
  isLoading: boolean
  loadError: string
  onSelect: (conversationId: string) => void
  onContinue: (conversation: PromptConversation) => void
  onNewPrompt: () => void
  onRetryLoad: () => void
  onToggleFavorite: (conversationId: string, isFavorite: boolean) => Promise<void>
  onDelete: (conversationId: string) => Promise<void>
}

const getDayDifference = (timestamp: number) => {
  const date = new Date(timestamp)
  const today = new Date()
  const dateDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.floor((todayDay - dateDay) / 86_400_000)
}

const getGroupLabel = (timestamp: number) => {
  const dayDifference = getDayDifference(timestamp)
  if (dayDifference <= 0) return 'Today'
  if (dayDifference === 1) return 'Yesterday'
  if (dayDifference < 7) return 'Earlier this week'
  return 'Older'
}

const formatTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })

export function RecentConversations({
  conversations,
  selectedConversationId,
  username,
  historyEnabled,
  privateMode,
  isLoading,
  loadError,
  onSelect,
  onContinue,
  onNewPrompt,
  onRetryLoad,
  onToggleFavorite,
  onDelete,
}: RecentConversationsProps) {
  const [showFavorites, setShowFavorites] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [isActionPending, setIsActionPending] = useState(false)

  const groups = useMemo(() => {
    const filtered = conversations.filter((conversation) =>
      showFavorites ? conversation.isFavorite : true
    )
    const sorted = filtered.sort((a, b) => b.updatedAt - a.updatedAt)
    const grouped = new Map<string, PromptConversation[]>()

    sorted.forEach((conversation) => {
      const label = getGroupLabel(conversation.updatedAt)
      grouped.set(label, [...(grouped.get(label) ?? []), conversation])
    })

    return [...grouped.entries()]
  }, [conversations, showFavorites])

  const visibleConversations = groups.flatMap(([, items]) => items)
  const selectedConversation =
    visibleConversations.find((conversation) => conversation.id === selectedConversationId) ??
    visibleConversations[0] ??
    null

  const promptCount = selectedConversation
    ? selectedConversation.turns.filter((turn) => turn.role === 'user').length
    : 0

  return (
    <section className="pp-recent-page" aria-labelledby="recent-heading">
      <header className="pp-recent-header">
        <div>
          <span className="pp-eyebrow">YOUR WORKSPACE</span>
          <h1 id="recent-heading">Recent conversations</h1>
          <p>Pick up where you left off.</p>
        </div>
        <span className="pp-recent-privacy">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 1.8 13 4v3.7c0 3-2 5.2-5 6.5-3-1.3-5-3.5-5-6.5V4l5-2.2Z" />
            <path d="m5.8 7.8 1.4 1.4 3-3" />
          </svg>
          {privateMode ? 'PRIVATE MODE ON' : historyEnabled ? 'ACCOUNT HISTORY ON' : 'ACCOUNT HISTORY OFF'}
        </span>
      </header>

      <div className="pp-recent-layout">
        <aside className="pp-recent-list-card" aria-label="Your recent conversations">
          <div className="pp-recent-list-heading">
            <span className="pp-eyebrow">YOUR CONVERSATIONS</span>
            <span>{conversations.length}</span>
          </div>

          <div className="pp-recent-filters" role="group" aria-label="Filter conversations">
            <button
              type="button"
              className={!showFavorites ? 'is-active' : ''}
              aria-pressed={!showFavorites}
              onClick={() => setShowFavorites(false)}
            >
              All
            </button>
            <button
              type="button"
              className={showFavorites ? 'is-active' : ''}
              aria-pressed={showFavorites}
              onClick={() => setShowFavorites(true)}
            >
              <span aria-hidden="true">★</span> Favorites
            </button>
          </div>

          {isLoading ? (
            <p className="pp-recent-loading" role="status">Loading your saved conversations…</p>
          ) : loadError ? (
            <div className="pp-recent-load-error" role="alert">
              <p>{loadError}</p>
              <button type="button" className="pp-recent-text-action" onClick={onRetryLoad}>
                Try again
              </button>
            </div>
          ) : groups.length > 0 ? (
            <div className="pp-recent-groups">
              {groups.map(([label, items]) => (
                <section className="pp-recent-group" key={label} aria-label={label}>
                  <h2>{label}</h2>
                  {items.map((conversation) => {
                    const count = conversation.turns.filter((turn) => turn.role === 'user').length
                    const isSelected = selectedConversation?.id === conversation.id
                    return (
                      <button
                        key={conversation.id}
                        type="button"
                        className={`pp-recent-item${isSelected ? ' is-selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => onSelect(conversation.id)}
                      >
                        <strong>{conversation.title}</strong>
                        <span>
                          {count} {count === 1 ? 'prompt' : 'prompts'} · {conversation.agent} ·{' '}
                          {label === 'Today' ? formatTime(conversation.updatedAt) : formatDate(conversation.updatedAt)}
                        </span>
                        {conversation.isFavorite && <small>★ FAVORITE</small>}
                        {isSelected && <small>SELECTED</small>}
                      </button>
                    )
                  })}
                </section>
              ))}
            </div>
          ) : (
            <div className="pp-recent-list-empty">
              <span className="pp-recent-empty-icon" aria-hidden="true">↗</span>
              <strong>{showFavorites ? 'No favorites yet' : 'No saved conversations yet'}</strong>
              <p>
                {showFavorites
                  ? 'Mark a conversation as a favorite to keep it here until you delete it.'
                  : historyEnabled
                    ? 'Generated prompts are saved to this account unless you use Private mode.'
                    : 'Turn on Prompt history in Settings to save new conversations.'}
              </p>
              <button type="button" className="pp-recent-text-action" onClick={onNewPrompt}>
                Start a prompt
              </button>
            </div>
          )}
        </aside>

        <section className="pp-recent-detail-card" aria-label="Conversation details">
          {selectedConversation ? (
            <>
              <header className="pp-recent-detail-header">
                <div>
                  <h2>{selectedConversation.title}</h2>
                  <p>
                    Started {formatDate(selectedConversation.createdAt)} at {formatTime(selectedConversation.createdAt)}
                    {' · '}{promptCount} {promptCount === 1 ? 'prompt' : 'prompts'}
                  </p>
                </div>
                <div className="pp-recent-detail-actions">
                  <span className="pp-recent-agent">{selectedConversation.agent}</span>
                  <button
                    type="button"
                    className={`pp-recent-icon-btn${selectedConversation.isFavorite ? ' is-favorite' : ''}`}
                    aria-label={selectedConversation.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                    title={selectedConversation.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                    disabled={isActionPending}
                    onClick={async () => {
                      setActionError('')
                      setIsActionPending(true)
                      try {
                        await onToggleFavorite(selectedConversation.id, !selectedConversation.isFavorite)
                        if (showFavorites && selectedConversation.isFavorite) setShowFavorites(false)
                      } catch (error) {
                        setActionError(error instanceof Error ? error.message : 'Favorite could not be updated.')
                      } finally {
                        setIsActionPending(false)
                      }
                    }}
                  >
                    {selectedConversation.isFavorite ? '★' : '☆'}
                  </button>
                  <button
                    type="button"
                    className="pp-recent-icon-btn is-delete"
                    aria-label="Delete conversation"
                    title="Delete conversation"
                    disabled={isActionPending}
                    onClick={() => {
                      setActionError('')
                      setConfirmDeleteId(selectedConversation.id)
                    }}
                  >
                    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M2.5 4.5h11M6 4.5V3h4v1.5m2.5 0-.6 9h-7.8l-.6-9M6.5 7v4m3-4v4" />
                    </svg>
                  </button>
                </div>
              </header>

              <div className="pp-recent-turns" aria-live="polite">
                {selectedConversation.turns.map((turn) => (
                  <article className={`pp-recent-turn pp-recent-turn--${turn.role}`} key={turn.id}>
                    <span className="pp-recent-avatar" aria-hidden="true">
                      {turn.role === 'user' ? (username.trim().charAt(0) || 'U').toUpperCase() : 'P'}
                    </span>
                    <div className="pp-recent-turn-content">
                      <div className="pp-recent-turn-meta">
                        <strong>{turn.role === 'user' ? username : 'PromptPilot'}</strong>
                        <time dateTime={new Date(turn.createdAt).toISOString()}>{formatTime(turn.createdAt)}</time>
                      </div>
                      <p>{turn.content}</p>
                    </div>
                  </article>
                ))}
              </div>

              <footer className="pp-recent-detail-footer">
                {confirmDeleteId === selectedConversation.id ? (
                  <div className="pp-recent-delete-confirm" role="alert">
                    <span>Delete this conversation permanently?</span>
                    <button
                      type="button"
                      disabled={isActionPending}
                      onClick={async () => {
                        setIsActionPending(true)
                        setActionError('')
                        try {
                          await onDelete(selectedConversation.id)
                          setConfirmDeleteId(null)
                        } catch (error) {
                          setActionError(error instanceof Error ? error.message : 'Conversation could not be deleted.')
                        } finally {
                          setIsActionPending(false)
                        }
                      }}
                    >
                      Delete
                    </button>
                    <button type="button" onClick={() => setConfirmDeleteId(null)}>Cancel</button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="pp-recent-continue-btn"
                    onClick={() => onContinue(selectedConversation)}
                  >
                    Continue conversation
                    <span aria-hidden="true">→</span>
                  </button>
                )}
                <span>
                  {selectedConversation.isFavorite
                    ? 'Favorite · kept until you delete it.'
                    : selectedConversation.expiresAt
                      ? `History expires ${formatDate(selectedConversation.expiresAt)}.`
                      : 'History does not expire.'}
                </span>
              </footer>
              {privateMode && (
                <p className="pp-recent-private-note" role="status">
                  Private mode applies to new prompts. Previously saved conversations remain visible here.
                </p>
              )}
              {actionError && <p className="pp-recent-action-error" role="alert">{actionError}</p>}
            </>
          ) : (
            <div className="pp-recent-detail-empty">
              <span className="pp-recent-empty-icon" aria-hidden="true">✦</span>
              <h2>Your next idea starts here</h2>
              <p>
                {historyEnabled
                  ? 'Generated prompts are saved to this account unless you use Private mode.'
                  : 'Prompt history is off. Turn it on in Settings to save new conversations.'}
              </p>
              <button type="button" className="pp-recent-continue-btn" onClick={onNewPrompt}>
                Create a new prompt
                <span aria-hidden="true">→</span>
              </button>
            </div>
          )}
        </section>
      </div>
    </section>
  )
}
