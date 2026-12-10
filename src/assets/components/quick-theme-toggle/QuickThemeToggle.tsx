import '../quick-theme-toggle/quick-theme-toggle.css'

type ThemePreference = 'light' | 'dark' | 'system'

type QuickThemeToggleProps = {
  theme: ThemePreference
  onThemeChanged?: (theme: ThemePreference, origin?: { x: number; y: number }) => void
  disabled?: boolean
}

export function QuickThemeToggle({ theme, onThemeChanged, disabled = false }: QuickThemeToggleProps) {
  const isDark = theme === 'dark' || (
    theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches
  )

  return (
    <button
      type="button"
      className="pp-theme-quick-toggle"
      aria-label={disabled ? 'Dark mode is enforced while Private mode is on' : `Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={disabled ? 'Dark mode is enforced while Private mode is on' : `Switch to ${isDark ? 'light' : 'dark'} mode`}
      disabled={disabled}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        onThemeChanged?.(isDark ? 'light' : 'dark', {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        })
      }}
    >
      {isDark ? (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="3.5" />
          <path d="M10 1.75v2M10 16.25v2M1.75 10h2M16.25 10h2M4.17 4.17l1.42 1.42m8.82 8.82 1.42 1.42m0-11.66-1.42 1.42m-8.82 8.82-1.42 1.42" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M16.3 12.7A7.4 7.4 0 0 1 7.3 3.7a7.5 7.5 0 1 0 9 9Z" />
        </svg>
      )}
    </button>
  )
}
