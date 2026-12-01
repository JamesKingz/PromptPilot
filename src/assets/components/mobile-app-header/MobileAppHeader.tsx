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
}

export function MobileAppHeader({
  username,
  profilePicture,
  theme,
  onThemeChanged,
  onOpenNavigation,
  navigationOpen,
  onOpenSettings,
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
        <QuickThemeToggle theme={theme} onThemeChanged={onThemeChanged} />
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
