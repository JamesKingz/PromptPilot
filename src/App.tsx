import { useEffect, useRef, useState } from 'react'
import { Login } from './assets/components/login/login'
import { Registration } from './assets/components/registration/registration'
import PromptPilotDashboard from './assets/components/dashboard/dashboard'
import PromptPilotSettings from './assets/components/settings/settings'
import { restoreSession } from './assets/components/services/authApi'
import './App.css'

type AppPage = 'login' | 'registration' | 'dashboard' | 'settings'

const ACTIVE_PAGE_KEY = 'promptpilot_active_page'
const DEFAULT_THEME = 'light'
type ThemePreference = 'light' | 'dark' | 'system'

const themeStorageKey = (userId: string) => `promptpilot_theme_${userId}`

const getUserTheme = (userId: string): ThemePreference => {
  const savedTheme = localStorage.getItem(themeStorageKey(userId))
  return savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system'
    ? savedTheme
    : DEFAULT_THEME
}

const getSavedProtectedPage = (): 'dashboard' | 'settings' => {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === '/settings') return 'settings'
  if (path === '/dashboard') return 'dashboard'
  return sessionStorage.getItem(ACTIVE_PAGE_KEY) === 'settings' ? 'settings' : 'dashboard'
}

const getInitialAuthPage = (): 'login' | 'registration' => {
  const path = window.location.pathname.replace(/\/+$/, '')
  return path === '/registration' ? 'registration' : 'login'
}

const syncUrlPath = (targetPage: AppPage, replace = false) => {
  const nextPath = targetPage === 'dashboard' ? '/' : `/${targetPage}`
  if (window.location.pathname !== nextPath) {
    if (replace) {
      window.history.replaceState({ page: targetPage }, '', nextPath)
    } else {
      window.history.pushState({ page: targetPage }, '', nextPath)
    }
  }
}

function App() {
  const [page, setPage] = useState<AppPage>(getInitialAuthPage)
  const [username, setUsername] = useState('there')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [privateConversation, setPrivateConversation] = useState(false)
  const [showPrivateModeNotice, setShowPrivateModeNotice] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [profilePicture, setProfilePicture] = useState<string>(() =>
    localStorage.getItem('promptpilot_profile_picture') || ''
  )
  const [theme, setTheme] = useState<ThemePreference>(DEFAULT_THEME)
  const [restoringSession, setRestoringSession] = useState(true)
  const [direction, setDirection] = useState<'forward' | 'backward'>('backward')
  const [outgoingPage, setOutgoingPage] = useState<AppPage | null>(null)
  const [hasPlayedAuthIntro, setHasPlayedAuthIntro] = useState(false)
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const themeTransitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (transitionTimer.current) clearTimeout(transitionTimer.current)
    if (themeTransitionTimer.current) clearTimeout(themeTransitionTimer.current)
  }, [])

  useEffect(() => {
    if (!showPrivateModeNotice) return
    const timer = setTimeout(() => setShowPrivateModeNotice(false), 3000)
    return () => clearTimeout(timer)
  }, [showPrivateModeNotice])

  useEffect(() => {
    let active = true
    void restoreSession()
      .then((result) => {
        if (!active) return
        if (result?.user) {
          const targetPage = getSavedProtectedPage()
          setUserId(result.user.id)
          setUsername(result.user.username)
          setTheme(getUserTheme(result.user.id))
          setIsAuthenticated(true)
          sessionStorage.setItem(ACTIVE_PAGE_KEY, targetPage)
          setPage(targetPage)
          syncUrlPath(targetPage, true)
        } else {
          sessionStorage.removeItem(ACTIVE_PAGE_KEY)
          const authPage = getInitialAuthPage()
          setPage(authPage)
          syncUrlPath(authPage, true)
        }
      })
      .catch(() => {
        if (!active) return
        sessionStorage.removeItem(ACTIVE_PAGE_KEY)
        const authPage = getInitialAuthPage()
        setPage(authPage)
        syncUrlPath(authPage, true)
      })
      .finally(() => {
        if (active) setRestoringSession(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      setOutgoingPage(null)
      if (isAuthenticated) {
        const nextProtected = getSavedProtectedPage()
        sessionStorage.setItem(ACTIVE_PAGE_KEY, nextProtected)
        setPage(nextProtected)
      } else {
        setPage(getInitialAuthPage())
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [isAuthenticated])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const protectedPage = isAuthenticated && page !== 'login' && page !== 'registration'
      const resolved = !protectedPage
        ? 'light'
        : privateConversation
          ? 'dark'
          : theme === 'system'
          ? (media.matches ? 'dark' : 'light')
          : theme
      document.documentElement.dataset.theme = resolved
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [isAuthenticated, page, privateConversation, theme])

  useEffect(() => {
    if (userId) localStorage.setItem(themeStorageKey(userId), theme)
  }, [theme, userId])

  useEffect(() => {
    localStorage.removeItem('promptpilot_theme')
  }, [])

  const handleThemeChange = (
    nextTheme: 'light' | 'dark' | 'system',
    origin?: { x: number; y: number }
  ) => {
    if (nextTheme === theme) return

    const root = document.documentElement
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (origin) {
      root.style.setProperty('--theme-origin-x', `${origin.x}px`)
      root.style.setProperty('--theme-origin-y', `${origin.y}px`)
    } else {
      root.style.setProperty('--theme-origin-x', '50vw')
      root.style.setProperty('--theme-origin-y', '50vh')
    }

    const docWithTransition = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> }
    }

    if (!reducedMotion && typeof docWithTransition.startViewTransition === 'function') {
      root.classList.add('theme-view-transitioning')
      const transition = docWithTransition.startViewTransition(() => {
        const media = window.matchMedia('(prefers-color-scheme: dark)')
        const resolved = nextTheme === 'system' ? (media.matches ? 'dark' : 'light') : nextTheme
        root.dataset.theme = resolved
        setTheme(nextTheme)
      })
      void transition.finished.finally(() => {
        root.classList.remove('theme-view-transitioning')
      })
      return
    }

    root.classList.add('theme-transitioning')
    setTheme(nextTheme)
    if (themeTransitionTimer.current) clearTimeout(themeTransitionTimer.current)
    themeTransitionTimer.current = setTimeout(() => {
      root.classList.remove('theme-transitioning')
    }, 360)
  }

  const switchPage = (nextPage: 'login' | 'registration', nextDirection: 'forward' | 'backward') => {
    if (transitionTimer.current || nextPage === page) return
    setHasPlayedAuthIntro(true)
    setOutgoingPage(page)
    setDirection(nextDirection)
    setPage(nextPage)
    syncUrlPath(nextPage)
    transitionTimer.current = setTimeout(() => {
      setOutgoingPage(null)
      transitionTimer.current = null
    }, 360)
  }

  const showRegistration = () => {
    switchPage('registration', 'forward')
  }

  const showLogin = () => {
    switchPage('login', 'backward')
  }

  const openDashboard = (user: { id: string; username: string }) => {
    setPrivateConversation(false)
    setShowPrivateModeNotice(false)
    setUserId(user.id)
    setUsername(user.username.trim() || 'there')
    setTheme(getUserTheme(user.id))
    setIsAuthenticated(true)
    setAuthNotice('')
    setOutgoingPage(null)
    sessionStorage.setItem(ACTIVE_PAGE_KEY, 'dashboard')
    setPage('dashboard')
    syncUrlPath('dashboard')
  }

  const showDashboardLogin = () => {
    document.documentElement.dataset.theme = 'light'
    setHasPlayedAuthIntro(false)
    setIsAuthenticated(false)
    setUserId(null)
    setPrivateConversation(false)
    setShowPrivateModeNotice(false)
    setAuthNotice('')
    setOutgoingPage(null)
    sessionStorage.removeItem(ACTIVE_PAGE_KEY)
    setPage('login')
    syncUrlPath('login')
  }

  const showPasswordChangedLogin = () => {
    document.documentElement.dataset.theme = 'light'
    setHasPlayedAuthIntro(false)
    setIsAuthenticated(false)
    setUserId(null)
    setPrivateConversation(false)
    setShowPrivateModeNotice(false)
    setAuthNotice('Your password has been updated. Sign in again with your new password.')
    setOutgoingPage(null)
    sessionStorage.removeItem(ACTIVE_PAGE_KEY)
    setPage('login')
    syncUrlPath('login')
  }

  const openSettings = () => {
    setOutgoingPage(null)
    sessionStorage.setItem(ACTIVE_PAGE_KEY, 'settings')
    setPage('settings')
    syncUrlPath('settings')
  }

  const openDashboardPage = () => {
    setOutgoingPage(null)
    sessionStorage.setItem(ACTIVE_PAGE_KEY, 'dashboard')
    setPage('dashboard')
    syncUrlPath('dashboard')
  }

  const handlePrivateModeChanged = (enabled: boolean) => {
    setPrivateConversation(enabled)
    setShowPrivateModeNotice(enabled)
  }

  if (restoringSession) {
    return (
      <main className="session-restoring" aria-live="polite">
        <div className="session-restoring-card">
          <span className="session-restoring-dot" aria-hidden="true" />
          <span>Restoring your session...</span>
        </div>
      </main>
    )
  }

  const renderPage = (pageName: AppPage) =>
    pageName === 'login'
      ? <Login onSwitchToRegister={showRegistration} onAuthenticated={openDashboard} notice={authNotice} />
      : pageName === 'registration'
        ? <Registration onSwitchToLogin={showLogin} onAuthenticated={openDashboard} />
        : pageName === 'dashboard'
          ? <PromptPilotDashboard
              username={username}
              onLogout={showDashboardLogin}
              onOpenSettings={openSettings}
              onOpenDashboard={openDashboardPage}
              profilePicture={profilePicture}
              theme={theme}
              onThemeChanged={handleThemeChange}
              privateConversation={privateConversation}
              onPrivateConversationChanged={handlePrivateModeChanged}
            />
          : <PromptPilotSettings
              username={username}
              onUsernameChanged={(nextUsername) => setUsername(nextUsername)}
              onLogout={showDashboardLogin}
              onPasswordChanged={showPasswordChangedLogin}
              onOpenDashboard={openDashboardPage}
              profilePicture={profilePicture}
              onProfilePictureChanged={(picture) => {
                setProfilePicture(picture)
                if (picture) {
                  localStorage.setItem('promptpilot_profile_picture', picture)
                } else {
                  localStorage.removeItem('promptpilot_profile_picture')
                }
              }}
              theme={theme}
              onThemeChanged={handleThemeChange}
              privateMode={privateConversation}
              onPrivateModeChanged={handlePrivateModeChanged}
            />

  return (
    <>
    <div className={`auth-page-transition auth-page-transition--${direction}${outgoingPage ? ' auth-page-transition--switching' : ''}`}>
      {outgoingPage && (
        <div className="auth-page-layer auth-page-layer--outgoing" aria-hidden="true">
          {renderPage(outgoingPage)}
        </div>
      )}
      <div
        className={`${outgoingPage ? 'auth-page-layer auth-page-layer--incoming' : 'auth-page-layer'}${hasPlayedAuthIntro ? '' : ' auth-page-layer--initial'}`}
        key={page}
      >
        {renderPage(page)}
      </div>
    </div>
    {isAuthenticated && privateConversation && page !== 'login' && page !== 'registration' && (
      <div className="pp-private-watermark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M3 10.5c1.2-2.2 3.2-3.3 6-3.3h6c2.8 0 4.8 1.1 6 3.3l-1.1 5.2c-.2 1-1 1.7-2 1.7h-1.1c-1.1 0-2-.7-2.4-1.7l-.5-1.2h-3.8l-.5 1.2c-.4 1-1.3 1.7-2.4 1.7H6.1c-1 0-1.8-.7-2-1.7L3 10.5Z" />
          <path d="M8 11.2h2.5M9.25 10v2.5m4.75-.8c.5-.6 1.1-.9 1.8-.9.7 0 1.3.3 1.7.9" />
        </svg>
      </div>
    )}
    {isAuthenticated && privateConversation && showPrivateModeNotice && page !== 'login' && page !== 'registration' && (
      <div className="pp-private-mode-alert" role="status" aria-live="polite">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M2.5 8.8c1-1.8 2.7-2.8 5-2.8h5c2.3 0 4 1 5 2.8l-.9 4.3c-.2.8-.8 1.4-1.7 1.4H14c-.9 0-1.7-.6-2-1.4l-.4-1H8.4l-.4 1c-.3.8-1.1 1.4-2 1.4h-.9c-.9 0-1.5-.6-1.7-1.4l-.9-4.3Z" />
          <path d="M6.7 9.5h2m-1-1v2m3.9-1c.4-.5.9-.7 1.5-.7s1.1.2 1.4.7" />
        </svg>
        <span>You're now in private mode</span>
        <button type="button" onClick={() => handlePrivateModeChanged(false)}>
          Turn off
        </button>
      </div>
    )}
    </>
  )
}

export default App