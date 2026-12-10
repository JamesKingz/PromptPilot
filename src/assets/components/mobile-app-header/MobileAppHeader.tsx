import { useEffect } from 'react'
import defaultAvatar from '../../default-avatar.svg'
import { QuickThemeToggle } from '../quick-theme-toggle/QuickThemeToggle'
import '../mobile-app-header/mobile-app-header.css'

type ThemePreference = 'light' | 'dark' | 'system'

type MobileAppHeaderProps = {
  username: string
  profilePicture: string
  theme: ThemePreference
  onThemeChanged?: (theme: ThemePreference, origin?: { x: number; y: number }) => void
  onOpenNavigation: () => void
  navigationOpen: boolean
  onOpenSettings?: () => void
  privateMode: boolean
  onPrivateModeChanged: (enabled: boolean) => void
  privateModeDisabled?: boolean
}

export function MobileAppHeader({
  username,
  profilePicture,
  theme,
  onThemeChanged,
  onOpenNavigation,
  navigationOpen,
  onOpenSettings,
  privateMode,
  onPrivateModeChanged,
  privateModeDisabled = false,
}: MobileAppHeaderProps) {
  useEffect(() => {
    if (!navigationOpen) return

    const scrollY = window.scrollY
    const body = document.body
    const root = document.documentElement
    const previousBodyStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    }
    const previousRootOverflow = root.style.overflow

    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'
    root.style.overflow = 'hidden'

    return () => {
      body.style.position = previousBodyStyles.position
      body.style.top = previousBodyStyles.top
      body.style.left = previousBodyStyles.left
      body.style.right = previousBodyStyles.right
      body.style.width = previousBodyStyles.width
      body.style.overflow = previousBodyStyles.overflow
      root.style.overflow = previousRootOverflow
      window.scrollTo(0, scrollY)
    }
  }, [navigationOpen])

  const avatar = (
    <img src={profilePicture || defaultAvatar} alt="" />
  )

  return (
    <header className="pp-mobile-app-header">
      <button
        type="button"
        className="pp-mobile-menu-button"
        aria-label="Open navigation"
        onClick={onOpenNavigation}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 8h14M5 16h14" />
        </svg>
      </button>
      <span className="pp-mobile-app-name">PromptPilot</span>
      <div className="pp-mobile-header-actions">
        <QuickThemeToggle
          theme={privateMode ? 'dark' : theme}
          onThemeChanged={onThemeChanged}
          disabled={privateMode}
        />
        <button
          type="button"
          className={`pp-mobile-private-button${privateMode ? ' is-active' : ''}`}
          aria-label={privateMode ? 'Turn Private mode off' : 'Turn Private mode on'}
          aria-pressed={privateMode}
          title={privateMode ? 'Private mode is on' : 'Turn Private mode on'}
          disabled={privateModeDisabled}
          onClick={() => onPrivateModeChanged(!privateMode)}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M3 10.5c1.2-2.2 3.2-3.3 6-3.3h6c2.8 0 4.8 1.1 6 3.3l-1.1 5.2c-.2 1-1 1.7-2 1.7h-1.1c-1.1 0-2-.7-2.4-1.7l-.5-1.2h-3.8l-.5 1.2c-.4 1-1.3 1.7-2.4 1.7H6.1c-1 0-1.8-.7-2-1.7L3 10.5Z" />
            <path d="M8 11.2h2.5M9.25 10v2.5m4.75-.8c.5-.6 1.1-.9 1.8-.9.7 0 1.3.3 1.7.9" />
          </svg>
        </button>
        {onOpenSettings ? (
          <button
            type="button"
            className="pp-mobile-avatar"
            aria-label={`Open settings for ${username}`}
            onClick={onOpenSettings}
          >
            {avatar}
          </button>
        ) : (
          <span className="pp-mobile-avatar" role="img" aria-label={`${username} profile picture`}>
            {avatar}
          </span>
        )}
      </div>
    </header>
  )
}
