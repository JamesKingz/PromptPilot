import React, { useState, useRef, useEffect, useMemo } from 'react';
import './settings.css';
import brandMark from '../../../Logos/pagelogo2.png';
import defaultAvatar from '../../default-avatar.svg';
import { MobileAppHeader } from '../mobile-app-header/MobileAppHeader';
import {
  changePassword,
  clearPromptConversations,
  deleteAccount,
  getPromptConversations,
  getMe,
  getSessions,
  logout,
  revokeOtherSessions,
  revokeSession,
  updatePromptHistory,
  updateUsername,
} from '../services/authApi';

interface SessionDevice {
  id: string;
  badge: string;
  name: string;
  subtitle: string;
  isCurrent: boolean;
  expiresIn: string;
}

const INITIAL_SESSIONS: SessionDevice[] = [
  {
    id: 'macos-chrome',
    badge: 'M',
    name: 'Chrome on macOS',
    subtitle: 'This device',
    isCurrent: true,
    expiresIn: 'Expires in 7 days',
  },
  {
    id: 'iphone-safari',
    badge: 'I',
    name: 'Safari on iPhone',
    subtitle: 'Another signed-in device',
    isCurrent: false,
    expiresIn: 'Expires in 2 days',
  },
];

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', description: 'Bright and clear' },
  { id: 'dark', label: 'Dark', description: 'Soft on the eyes' },
  { id: 'system', label: 'System', description: 'Follows your device' },
] as const;

type SettingsProps = {
  username?: string;
  onUsernameChanged?: (username: string) => void;
  onLogout?: () => void;
  onPasswordChanged?: () => void;
  onOpenDashboard?: () => void;
  profilePicture?: string;
  onProfilePictureChanged?: (picture: string) => void;
  theme?: 'light' | 'dark' | 'system';
  onThemeChanged?: (theme: 'light' | 'dark' | 'system', origin?: { x: number; y: number }) => void;
  privateMode: boolean;
  onPrivateModeChanged: (enabled: boolean) => void;
};

export const PromptPilotSettings: React.FC<SettingsProps> = ({
  username: initialUsername = 'there',
  onUsernameChanged,
  onLogout,
  onPasswordChanged,
  onOpenDashboard,
  profilePicture = '',
  onProfilePictureChanged,
  theme = 'system',
  onThemeChanged,
  privateMode,
  onPrivateModeChanged,
}) => {
  // Settings navigation state
  const [activeNav, setActiveNav] = useState<string>('settings');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // Settings Search Filter
  const [searchQuery, setSearchQuery] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Account & Profile Picture State
  const [username, setUsername] = useState<string>(initialUsername);
  const [picture, setPicture] = useState<string>(profilePicture);
  const pictureInputRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState<string>('');
  const [isChangingUsername, setIsChangingUsername] = useState<boolean>(false);
  const [usernameInput, setUsernameInput] = useState<string>(initialUsername);
  const [deletePassword, setDeletePassword] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');

  // Image Cropper / Resizer State
  const [cropDraftSrc, setCropDraftSrc] = useState<string | null>(null);
  const [cropNaturalSize, setCropNaturalSize] = useState<{ w: number; h: number }>({ w: 1, h: 1 });
  const [cropZoom, setCropZoom] = useState<number>(1);
  const [cropOffset, setCropOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragOriginRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const cropImageRef = useRef<HTMLImageElement | null>(null);

  // Active Sessions State
  const [sessions, setSessions] = useState<SessionDevice[]>(INITIAL_SESSIONS);

  // Privacy & History State
  const [historyEnabled, setHistoryEnabled] = useState<boolean>(true);
  const [retentionDays, setRetentionDays] = useState<string>('30');
  const [confirmClearHistory, setConfirmClearHistory] = useState<boolean>(false);
  const [historyClearedToast, setHistoryClearedToast] = useState<boolean>(false);
  const [historyActionError, setHistoryActionError] = useState<string>('');
  const [isHistorySettingsPending, setIsHistorySettingsPending] = useState<boolean>(false);

  // Close transient settings actions on Escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmClearHistory(false);
        setCropDraftSrc(null);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    void getMe().then((result) => {
      setUsername(result.user.username)
      setUsernameInput(result.user.username)
      setEmail(result.user.email)
      setHistoryEnabled(result.user.promptHistoryEnabled)
      setRetentionDays(String(result.user.promptRetentionDays || 30))
    }).catch((error) => {
      setHistoryActionError(error instanceof Error ? error.message : 'Prompt history settings could not be loaded.')
    })

    void getSessions().then((result) => {
      setSessions(result.sessions.map((session) => ({
        id: session.id,
        badge: session.isCurrent ? 'T' : 'D',
        name: session.userAgent?.slice(0, 42) || 'Browser session',
        subtitle: session.ipAddress ? `IP: ${session.ipAddress}` : 'Signed-in device',
        isCurrent: session.isCurrent,
        expiresIn: `Expires ${new Date(session.expiresAt).toLocaleDateString()}`,
      })))
    }).catch(() => undefined)
  }, [])

  // Live section filtering when user searches settings
  const visibility = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return { account: true, sessions: true, privacy: true };
    }
    return {
      account:
        'account email address password security profile picture avatar username delete resize crop'.includes(q) ||
        q.includes('email') ||
        q.includes('pass') ||
        q.includes('picture') ||
        q.includes('avatar') ||
        q.includes('account'),
      sessions:
        'active sessions devices chrome macos safari iphone sign out'.includes(q) ||
        q.includes('session') ||
        q.includes('device') ||
        q.includes('mac') ||
        q.includes('iphone'),
      privacy:
        'privacy history retention 30 days saved prompt files clear cookies tokens theme appearance dark light system'.includes(q) ||
        q.includes('priv') ||
        q.includes('hist') ||
        q.includes('reten') ||
        q.includes('clear') ||
        q.includes('txt') ||
        q.includes('theme'),
    };
  }, [searchQuery]);

  const noResults = !visibility.account && !visibility.sessions && !visibility.privacy;

  const handleSelectPictureFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      window.alert('Please choose an image with at most 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        setCropNaturalSize({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
        setCropZoom(1);
        setCropOffset({ x: 0, y: 0 });
        setCropDraftSrc(src);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const clampCropOffset = (x: number, y: number, zoom: number) => {
    const frame = 200;
    const baseScale = Math.max(frame / cropNaturalSize.w, frame / cropNaturalSize.h);
    const renderedW = cropNaturalSize.w * baseScale * zoom;
    const renderedH = cropNaturalSize.h * baseScale * zoom;
    const maxX = Math.max(0, (renderedW - frame) / 2);
    const maxY = Math.max(0, (renderedH - frame) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  };

  const handleApplyCroppedPicture = () => {
    const img = cropImageRef.current;
    if (!img) return;
    const frame = 200;
    const outputSize = 256;
    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const naturalW = img.naturalWidth || cropNaturalSize.w;
    const naturalH = img.naturalHeight || cropNaturalSize.h;
    const baseScale = Math.max(frame / naturalW, frame / naturalH);
    const totalScale = baseScale * cropZoom;
    const renderedW = naturalW * totalScale;
    const renderedH = naturalH * totalScale;
    const ratio = outputSize / frame;

    const drawX = ((frame - renderedW) / 2 + cropOffset.x) * ratio;
    const drawY = ((frame - renderedH) / 2 + cropOffset.y) * ratio;

    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, drawX, drawY, renderedW * ratio, renderedH * ratio);

    const resizedDataUrl = canvas.toDataURL('image/webp', 0.9);
    setPicture(resizedDataUrl);
    onProfilePictureChanged?.(resizedDataUrl);
    setCropDraftSrc(null);
  };

  const handleRemovePicture = () => {
    setPicture('');
    onProfilePictureChanged?.('');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword.trim() || !newPassword.trim()) return;
    if (newPassword !== confirmNewPassword) {
      window.alert('New passwords do not match.');
      return;
    }
    try {
      await changePassword(currentPassword, newPassword, confirmNewPassword)
      setIsChangingPassword(false)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      onPasswordChanged?.()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Password could not be changed.')
    }
  };

  const handleRevokeSession = async (id: string) => {
    await revokeSession(id).catch(() => undefined)
    setSessions((prev) => prev.filter((session) => session.id !== id));
  };

  const handleSignOutOthers = async () => {
    await revokeOtherSessions().catch(() => undefined)
    setSessions((prev) => prev.filter((session) => session.isCurrent));
  };

  const saveHistorySettings = async (
    enabled: boolean,
    nextRetentionDays: string,
    previousEnabled: boolean,
    previousRetentionDays: string,
  ) => {
    setHistoryActionError('');
    setIsHistorySettingsPending(true);
    try {
      await updatePromptHistory(enabled, Number(nextRetentionDays));
    } catch (error) {
      setHistoryEnabled(previousEnabled);
      setRetentionDays(previousRetentionDays);
      setHistoryActionError(error instanceof Error ? error.message : 'Prompt history settings could not be saved.')
    } finally {
      setIsHistorySettingsPending(false);
    }
  };

  const handleClearRecentHistory = async () => {
    if (!confirmClearHistory) {
      setConfirmClearHistory(true);
      return;
    }
    setHistoryActionError('');
    try {
      await clearPromptConversations()
      setConfirmClearHistory(false);
      setHistoryClearedToast(true);
      setTimeout(() => setHistoryClearedToast(false), 2600);
    } catch (error) {
      setHistoryActionError(error instanceof Error ? error.message : 'Recent history could not be cleared.')
    }
  };

  const handleDownloadHistory = async () => {
    setHistoryActionError('');
    try {
      const history = await getPromptConversations()
      const text = history.conversations.map((conversation) => [
        `${conversation.title} (${conversation.agent})`,
        ...conversation.turns.map((turn) =>
          `${turn.role === 'user' ? username : 'PromptPilot'}: ${turn.content}`
        ),
      ].join('\n\n')).join('\n\n---\n\n')
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'promptpilot-history.txt'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      setHistoryActionError(error instanceof Error ? error.message : 'History could not be downloaded.')
    }
  };

  const cropBaseScale = Math.max(200 / cropNaturalSize.w, 200 / cropNaturalSize.h);
  return (
    <div className="pp-layout">
      <MobileAppHeader
        username={username}
        profilePicture={picture}
        theme={theme}
        onThemeChanged={onThemeChanged}
        onOpenNavigation={() => setMobileNavOpen(true)}
        navigationOpen={mobileNavOpen}
        privateMode={privateMode}
        onPrivateModeChanged={onPrivateModeChanged}
      />
      {/* Left Navigation Rail (Matched to Updated Dashboard) */}
      <aside className={`pp-sidebar ${mobileNavOpen ? 'is-mobile-open' : ''}`} aria-label="Workspace Navigation">
        <div className="pp-mobile-drawer-header">
          <button
            type="button"
            className="pp-mobile-drawer-close"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
          <span>PromptPilot</span>
        </div>
        <div className="pp-sidebar-top">
          <div className="pp-brand">
            <img className="pp-brand-mark" src={brandMark} alt="" />
            <span className="pp-brand-name">PromptPilot</span>
          </div>

          <nav className="pp-nav-group" aria-label="Workspace">
            <span className="pp-nav-label">WORKSPACE</span>
            <button
              type="button"
              className={`pp-nav-item ${activeNav === 'new-prompt' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('new-prompt')
                setMobileNavOpen(false)
                onOpenDashboard?.()
              }}
            >
              <svg className="pp-nav-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <span>New Prompt</span>
            </button>
            <button
              type="button"
              className={`pp-nav-item ${activeNav === 'recent' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('recent')
                setMobileNavOpen(false)
              }}
            >
              <svg className="pp-nav-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="2.5" y="3" width="11" height="10" rx="2" stroke="currentColor" strokeWidth="1.4" />
                <path d="M5.5 6.5h5M5.5 9.5h3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <span>Recent Conversations</span>
            </button>
            <button
              type="button"
              className={`pp-nav-item ${activeNav === 'saved' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('saved')
                setMobileNavOpen(false)
              }}
            >
              <svg className="pp-nav-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M4 2.5h8a1 1 0 0 1 1 1v10l-5-3-5 3v-10a1 1 0 0 1 1-1Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Saved Prompts</span>
            </button>
          </nav>

          <nav className="pp-nav-group" aria-label="Account">
            <span className="pp-nav-label">ACCOUNT</span>
            <button
              type="button"
              className={`pp-nav-item ${activeNav === 'history' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('history')
                setMobileNavOpen(false)
              }}
            >
              <svg className="pp-nav-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3 8a5 5 0 1 1 1.46 3.54M3 8V5m0 3h3"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Prompt History</span>
            </button>
          </nav>
        </div>

        <div className="pp-sidebar-bottom">
          <div className="pp-account-trigger">
            <div className="pp-account-badge" aria-hidden="true">
              {picture
                ? <img src={picture} alt="" />
                : <img src={defaultAvatar} alt="" />}
            </div>
            <div className="pp-account-meta">
              <span className="pp-account-name">{username}</span>
              <span className="pp-account-sub">PromptPilot account</span>
            </div>
          </div>
          <nav className="pp-account-actions" aria-label="Account actions">
            <button
              type="button"
              className="pp-account-action is-settings-action is-current"
              onClick={() => {
                setActiveNav('settings')
                setMobileNavOpen(false)
              }}
              aria-current="page"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="2.2" stroke="currentColor" strokeWidth="1.4" />
                <path
                  d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              <span>Settings</span>
            </button>
            <button
              type="button"
              className="pp-account-action is-danger"
              onClick={async () => {
                setMobileNavOpen(false)
                await logout().catch(() => undefined)
                onLogout?.()
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M6 2.5H4a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 4 13.5h2M10.5 11l3-3-3-3M13.5 8h-7"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Sign out</span>
            </button>
          </nav>
        </div>
      </aside>
      {/* Main Content Workspace */}
      <div className="pp-workspace">
        {/* Top Utility Search Bar */}
        <header className="pp-settings-topbar">
          <div className="pp-search-box">
            <svg
              className="pp-search-icon"
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10.5 10.5L13.5 13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              ref={searchInputRef}
              type="search"
              className="pp-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your favourite settings..."
              aria-label="Search settings"
            />
            {searchQuery ? (
              <button
                type="button"
                className="pp-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                ×
              </button>
            ) : (
              <kbd className="pp-search-kbd">⌘K</kbd>
            )}
          </div>

          <button type="button" className="pp-help-btn" aria-label="Security and privacy documentation">
            ?
          </button>
        </header>

        {/* Scrollable White Space Body */}
        <div className="pp-settings-scroll">
          <main className="pp-main">
            {/* Editorial Page Header */}
            <div className="pp-page-header">
              <h1 className="pp-page-title">Account &amp; security</h1>
              <p className="pp-page-subtitle">
                Manage your profile, appearance, prompt history, and signed-in devices.
              </p>
            </div>

            {noResults ? (
              <div className="pp-empty-search">
                <p>No settings match “{searchQuery}”.</p>
                <button type="button" className="pp-link-btn" onClick={() => setSearchQuery('')}>
                  Reset filter
                </button>
              </div>
            ) : (
              <div className="pp-settings-grid">
                {/* Left Column: Account & Active Sessions */}
                <div className="pp-settings-left">
                  {/* Account Card */}
                  {visibility.account && (
                    <section className="pp-card" aria-labelledby="account-card-heading">
                      <span id="account-card-heading" className="pp-eyebrow">
                        ACCOUNT
                      </span>

                      <div className="pp-setting-row">
                        <div className="pp-setting-info">
                          <span className="pp-field-label">Email address</span>
                          <div className="pp-field-value">{email || 'Signed-in account'}</div>
                        </div>
                        <span className="pp-verified-tag">Verified</span>
                      </div>

                      <div className="pp-divider" />

                      <div className="pp-setting-row">
                        <div className="pp-setting-info">
                          <span className="pp-field-label">Username</span>
                          <div className="pp-field-value">{username}</div>
                        </div>
                        <button
                          type="button"
                          className="pp-pill-btn"
                          onClick={() => {
                            setUsernameInput(username)
                            setIsChangingUsername((prev) => !prev)
                          }}
                        >
                          {isChangingUsername ? 'Cancel' : 'Edit'}
                        </button>
                      </div>

                      {isChangingUsername && (
                        <form
                          className="pp-password-drawer"
                          onSubmit={async (event) => {
                            event.preventDefault()
                            try {
                              const result = await updateUsername(usernameInput)
                              setUsername(result.user.username)
                              onUsernameChanged?.(result.user.username)
                              setIsChangingUsername(false)
                            } catch (error) {
                              window.alert(error instanceof Error ? error.message : 'Username could not be changed.')
                            }
                          }}
                        >
                          <label className="pp-input-label">
                            <span>New username</span>
                            <input
                              type="text"
                              className="pp-text-input"
                              value={usernameInput}
                              minLength={3}
                              maxLength={50}
                              onChange={(event) => setUsernameInput(event.target.value)}
                              required
                            />
                          </label>
                          <div className="pp-drawer-actions">
                            <button type="submit" className="pp-dark-btn">Save username</button>
                          </div>
                        </form>
                      )}

                      <div className="pp-divider" />

                      {/* Profile Picture Row with Upload, Resize & Delete */}
                      <div className="pp-profile-picture-row">
                        <div className="pp-profile-picture-preview">
                          {picture
                            ? <img src={picture} alt="Current profile" />
                            : <img src={defaultAvatar} alt="Default profile avatar" />}
                        </div>
                        <div className="pp-setting-info">
                          <span className="pp-field-label">Profile picture</span>
                          <strong className="pp-field-value-sm">
                            {picture ? 'Custom avatar active' : 'Default avatar'}
                          </strong>
                          <span className="pp-field-hint">PNG, JPG or WebP · Resize &amp; crop before saving</span>
                        </div>
                        <input
                          ref={pictureInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          hidden
                          onChange={handleSelectPictureFile}
                        />
                        <div className="pp-picture-actions">
                          <button
                            type="button"
                            className="pp-pill-btn"
                            onClick={() => pictureInputRef.current?.click()}
                          >
                            {picture ? 'Change' : 'Upload'}
                          </button>
                          {picture && (
                            <button
                              type="button"
                              className="pp-pill-btn is-danger"
                              onClick={handleRemovePicture}
                              aria-label="Remove profile picture"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="pp-divider" />

                      <div className="pp-setting-row">
                        <div className="pp-setting-info">
                          <span className="pp-field-label">Password</span>
                          <span className="pp-password-dots" aria-label="Password hidden">
                            ••••••••••••
                          </span>
                        </div>
                        <button
                          type="button"
                          className="pp-pill-btn"
                          onClick={() => setIsChangingPassword((prev) => !prev)}
                        >
                          {isChangingPassword ? 'Cancel' : 'Change'}
                        </button>
                      </div>

                      {isChangingPassword && (
                        <form className="pp-password-drawer" onSubmit={handlePasswordSubmit}>
                          <div className="pp-drawer-fields">
                            <label className="pp-input-label">
                              <span>Current password</span>
                              <input
                                type="password"
                                className="pp-text-input"
                                autoComplete="current-password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                placeholder="Enter current password"
                                required
                              />
                            </label>
                            <label className="pp-input-label">
                              <span>New password</span>
                              <input
                                type="password"
                                className="pp-text-input"
                                autoComplete="new-password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Enter a new password"
                                minLength={8}
                                required
                              />
                              <small className="pp-password-hint">
                                At least 8 characters, including uppercase, lowercase, and a number.
                              </small>
                            </label>
                            <label className="pp-input-label">
                              <span>Confirm new password</span>
                              <input
                                type="password"
                                className="pp-text-input"
                                autoComplete="new-password"
                                value={confirmNewPassword}
                                onChange={(e) => setConfirmNewPassword(e.target.value)}
                                placeholder="Re-enter your new password"
                                minLength={8}
                                required
                              />
                            </label>
                          </div>
                          <div className="pp-drawer-actions">
                            <button type="submit" className="pp-dark-btn">
                              Update password
                            </button>
                          </div>
                        </form>
                      )}
                    </section>
                  )}

                  {/* Active Sessions Card */}
                  {visibility.sessions && (
                    <section className="pp-card" aria-labelledby="sessions-card-heading">
                      <span id="sessions-card-heading" className="pp-eyebrow">
                        ACTIVE SESSIONS
                      </span>
                      <p className="pp-card-lead">Devices currently signed in to your account.</p>

                      <ul className="pp-session-list">
                        {sessions.map((device) => (
                          <li key={device.id} className="pp-session-row">
                            <div className="pp-session-left">
                              <div
                                className={`pp-device-badge ${device.isCurrent ? 'is-primary' : 'is-secondary'}`}
                                aria-hidden="true"
                              >
                                {device.badge}
                              </div>
                              <div>
                                <div className="pp-device-name">{device.name}</div>
                                <div className="pp-device-sub">{device.subtitle}</div>
                              </div>
                            </div>

                            <div className="pp-session-right">
                              <span className="pp-active-pill">ACTIVE</span>
                              <span className="pp-expiry-text">{device.expiresIn}</span>
                              {!device.isCurrent && (
                                <button
                                  type="button"
                                  className="pp-revoke-btn"
                                  onClick={() => handleRevokeSession(device.id)}
                                  title={`Sign out ${device.name}`}
                                >
                                  End
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>

                      <div className="pp-session-footer">
                        <span className="pp-muted-caption">
                          End individual sessions or sign out everywhere.
                        </span>
                        {sessions.length > 1 && (
                          <button
                            type="button"
                            className="pp-subtle-text-btn"
                            onClick={handleSignOutOthers}
                          >
                            Sign out other devices
                          </button>
                        )}
                      </div>
                    </section>
                  )}
                </div>

                {/* Right Column: Appearance, Privacy & History Card */}
                {visibility.privacy && (
                  <aside className="pp-card pp-privacy-card" aria-labelledby="privacy-card-heading">
                    <span id="privacy-card-heading" className="pp-eyebrow">
                      APPEARANCE &amp; PRIVACY
                    </span>

                    <div className="pp-theme-block">
                      <div>
                        <h2 className="pp-section-heading">Theme</h2>
                        <p className="pp-body-copy">
                          {privateMode
                            ? 'Private mode temporarily enforces dark mode. Your preferred theme returns when it is off.'
                            : 'Choose a look that feels right. Changes apply instantly.'}
                        </p>
                      </div>

                      <div className="pp-theme-options" role="group" aria-label="Color theme">
                        {THEME_OPTIONS.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={theme === option.id}
                            className={`pp-theme-option-card ${theme === option.id ? 'is-selected' : ''}`}
                            disabled={privateMode}
                            title={privateMode ? 'Turn off Private mode to change your preferred theme' : undefined}
                            onClick={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              onThemeChanged?.(option.id, {
                                x: rect.left + rect.width / 2,
                                y: rect.top + rect.height / 2,
                              });
                            }}
                          >
                            <span className={`pp-theme-preview is-${option.id}`} aria-hidden="true">
                              <span className="pp-theme-preview-sidebar" />
                              <span className="pp-theme-preview-content">
                                <span className="pp-theme-preview-heading" />
                                <span className="pp-theme-preview-card">
                                  <span />
                                  <span />
                                </span>
                              </span>
                            </span>
                            <span className="pp-theme-option-label">
                              <span>{option.label}</span>
                              {theme === option.id && (
                                <svg
                                  className="pp-theme-selected-icon"
                                  width="14"
                                  height="14"
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="m3.5 8.2 2.8 2.8 6.2-6.2"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </span>
                            <span className="pp-theme-option-description">{option.description}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pp-privacy-title-row">
                      <h2 className="pp-section-heading">Prompt history</h2>
                      <button
                        type="button"
                        className={`pp-toggle-switch ${historyEnabled ? 'is-on' : 'is-off'}`}
                        role="switch"
                        aria-label="Prompt history"
                        aria-checked={historyEnabled}
                        disabled={isHistorySettingsPending}
                        onClick={() => {
                          const enabled = !historyEnabled
                          const previousEnabled = historyEnabled
                          const previousRetentionDays = retentionDays
                          setHistoryEnabled(enabled)
                          void saveHistorySettings(enabled, retentionDays, previousEnabled, previousRetentionDays)
                        }}
                      >
                        <span className="pp-switch-track" aria-hidden="true">
                          <span className="pp-switch-thumb" />
                        </span>
                        <span className="pp-switch-label">{historyEnabled ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>

                    <p className="pp-body-copy">
                      Conversations are saved to your account while history is on. Use Private mode in the composer to
                      keep an individual conversation out of history.
                    </p>

                    <div className="pp-retention-block">
                      <label htmlFor="retention-select" className="pp-eyebrow-muted">
                        RETENTION
                      </label>
                      <div className="pp-select-wrap">
                        <select
                          id="retention-select"
                          className="pp-select"
                          value={retentionDays}
                          onChange={(e) => {
                            const nextRetentionDays = e.target.value
                            const previousEnabled = historyEnabled
                            const previousRetentionDays = retentionDays
                            setRetentionDays(nextRetentionDays)
                            void saveHistorySettings(
                              historyEnabled,
                              nextRetentionDays,
                              previousEnabled,
                              previousRetentionDays,
                            )
                          }}
                          disabled={!historyEnabled || isHistorySettingsPending}
                        >
                          <option value="7">7 days</option>
                          <option value="30">30 days</option>
                          <option value="90">90 days</option>
                        </select>
                        <svg
                          className="pp-select-chevron"
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 6l4 4 4-4"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </div>

                    <div className="pp-saved-files-block">
                      <h3 className="pp-sub-heading">History retention</h3>
                      <p className="pp-body-copy">
                        Favorites stay saved until you delete them. Other conversations expire after the selected period.
                        Turning history off stops new saves but does not delete existing conversations. Save .txt downloads
                        a copy to your device.
                      </p>
                    </div>

                    <div className="pp-privacy-actions">
                      <button
                        type="button"
                        className={`pp-danger-soft-btn ${confirmClearHistory ? 'is-confirming' : ''}`}
                        onClick={handleClearRecentHistory}
                      >
                        {confirmClearHistory
                          ? 'Click again to delete all conversations and favorites'
                          : 'Clear recent history'}
                      </button>

                      <button type="button" className="pp-outline-action-btn" onClick={handleDownloadHistory}>
                        Download history as .txt
                      </button>

                      {confirmDelete ? (
                        <form
                          className="pp-password-drawer"
                          onSubmit={async (event) => {
                            event.preventDefault()
                            try {
                              await deleteAccount(deletePassword)
                              onLogout?.()
                            } catch (error) {
                              window.alert(error instanceof Error ? error.message : 'Account could not be deleted.')
                            }
                          }}
                        >
                          <label className="pp-input-label">
                            <span>Enter password to confirm deletion</span>
                            <input
                              type="password"
                              className="pp-text-input"
                              value={deletePassword}
                              onChange={(event) => setDeletePassword(event.target.value)}
                              required
                            />
                          </label>
                          <div className="pp-drawer-actions">
                            <button type="submit" className="pp-danger-soft-btn">Delete account permanently</button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          className="pp-danger-soft-btn"
                          onClick={() => setConfirmDelete(true)}
                        >
                          Delete account
                        </button>
                      )}
                    </div>

                    {historyClearedToast && (
                      <div className="pp-inline-notice is-neutral" role="status">
                        Recent prompt history cleared.
                      </div>
                    )}
                    {historyActionError && (
                      <div className="pp-inline-notice is-neutral" role="alert">
                        {historyActionError}
                      </div>
                    )}

                    <div className="pp-security-footnotes">
                      <p>
                        Access tokens refresh silently when valid.
                        <br />
                        Refresh cookies remain HttpOnly and Secure.
                      </p>
                      <p className="pp-footnote-secondary">Manage sign-out from Active Sessions.</p>
                    </div>
                  </aside>
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Interactive Image Crop & Resize Modal */}
      {cropDraftSrc && (
        <div
          className="pp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crop-modal-title"
          onClick={() => setCropDraftSrc(null)}
        >
          <div className="pp-crop-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pp-crop-header">
              <div>
                <span className="pp-eyebrow">ADJUST AVATAR</span>
                <h2 id="crop-modal-title" className="pp-section-heading">Resize &amp; frame your photo</h2>
              </div>
              <button
                type="button"
                className="pp-help-btn"
                onClick={() => setCropDraftSrc(null)}
                aria-label="Close image editor"
              >
                ×
              </button>
            </div>

            <div
              className="pp-crop-stage"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragOriginRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: cropOffset.x,
                  origY: cropOffset.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragOriginRef.current) return;
                const nextX = dragOriginRef.current.origX + (e.clientX - dragOriginRef.current.startX);
                const nextY = dragOriginRef.current.origY + (e.clientY - dragOriginRef.current.startY);
                setCropOffset(clampCropOffset(nextX, nextY, cropZoom));
              }}
              onPointerUp={() => {
                dragOriginRef.current = null;
              }}
            >
              <img
                ref={cropImageRef}
                src={cropDraftSrc}
                alt="Crop preview"
                draggable={false}
                style={{
                  width: `${cropNaturalSize.w * cropBaseScale * cropZoom}px`,
                  height: `${cropNaturalSize.h * cropBaseScale * cropZoom}px`,
                  transform: `translate(calc(-50% + ${cropOffset.x}px), calc(-50% + ${cropOffset.y}px))`,
                }}
              />
              <div className="pp-crop-frame-ring" aria-hidden="true" />
            </div>

            <p className="pp-crop-hint">Drag image to reposition · Use slider to zoom</p>

            <label className="pp-zoom-control">
              <span>Zoom</span>
              <input
                type="range"
                min={1}
                max={2.6}
                step={0.02}
                value={cropZoom}
                onChange={(e) => {
                  const nextZoom = Number(e.target.value);
                  setCropZoom(nextZoom);
                  setCropOffset((prev) => clampCropOffset(prev.x, prev.y, nextZoom));
                }}
              />
              <span className="pp-zoom-value">{Math.round(cropZoom * 100)}%</span>
            </label>

            <div className="pp-crop-actions">
              <button
                type="button"
                className="pp-pill-btn"
                onClick={() => setCropDraftSrc(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="pp-dark-btn"
                onClick={handleApplyCroppedPicture}
              >
                Save picture
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PromptPilotSettings;