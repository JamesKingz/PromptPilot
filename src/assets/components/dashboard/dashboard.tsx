import React, { useEffect, useMemo, useState } from 'react';
import './dashboard.css';
import {
  appendPromptConversation,
  createPromptConversation,
  deletePromptConversation,
  getPromptConversations,
  logout,
  updatePromptConversationFavorite,
} from '../services/authApi';
import brandMark from '../../../Logos/pagelogo2.png';
import defaultAvatar from '../../default-avatar.svg';
import { MobileAppHeader } from '../mobile-app-header/MobileAppHeader';
import { QuickThemeToggle } from '../quick-theme-toggle/QuickThemeToggle';
import { RecentConversations } from '../recent-conversations/RecentConversations';
import type { PromptConversation } from '../recent-conversations/conversationTypes';
import {
  recommendTargetAgent,
  TARGET_AI_AGENTS,
  type TargetAiAgent,
} from './targetAgentRecommendation';
import { buildNaturalPrompt } from './naturalPromptBuilder';

type AgentType = 'Coding' | 'Research' | 'Image';
const TARGET_AGENT_RECOMMENDATION_DELAY_MS = 700;

interface StarterTemplate {
  id: string;
  label: string;
  dotColor: 'indigo' | 'sky' | 'emerald';
  sampleText: string;
}

interface AnatomySignal {
  key: 'role' | 'task' | 'context' | 'format';
  label: string;
  detected: boolean;
  detail: string;
  quickFix?: string;
}

const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'coding',
    label: 'Coding',
    dotColor: 'indigo',
    sampleText:
      'I want to build a clean, modern landing page for my new budgeting app. It should explain the value clearly, show pricing, and feel trustworthy. I also want it to work really well on mobile.',
  },
  {
    id: 'research',
    label: 'Research',
    dotColor: 'sky',
    sampleText:
      'Act as a principal product strategist. Synthesize the top five competitive advantages of local-first web applications in 2026, comparing latency, offline reliability, and privacy in a structured executive brief.',
  },
  {
    id: 'image',
    label: 'Image idea',
    dotColor: 'emerald',
    sampleText:
      'Editorial architectural photography of a sunlit minimalist study with warm walnut shelving, raw linen textures, and soft morning shadows, shot on 35mm medium format film.',
  },
];

type DashboardProps = {
  username?: string;
  onLogout?: () => void;
  onOpenSettings?: () => void;
  onOpenDashboard?: () => void;
  profilePicture?: string;
  theme?: 'light' | 'dark' | 'system';
  onThemeChanged?: (theme: 'light' | 'dark' | 'system', origin?: { x: number; y: number }) => void;
  privateConversation: boolean;
  onPrivateConversationChanged: (enabled: boolean) => void;
};

export const PromptPilotDashboard: React.FC<DashboardProps> = ({
  username = 'there',
  onLogout,
  onOpenSettings,
  profilePicture = '',
  theme = 'light',
  onThemeChanged,
  privateConversation,
  onPrivateConversationChanged,
}) => {
  const [activeNav, setActiveNav] = useState<string>('new-prompt');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [conversations, setConversations] = useState<PromptConversation[]>([]);
  const [historyEnabled, setHistoryEnabled] = useState<boolean>(true);
  const [isLoadingConversations, setIsLoadingConversations] = useState<boolean>(true);
  const [conversationLoadError, setConversationLoadError] = useState<string>('');
  const [conversationSaveError, setConversationSaveError] = useState<string>('');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [ideaText, setIdeaText] = useState<string>('');
  const [analyzedIdeaText, setAnalyzedIdeaText] = useState<string | null>('');
  const [previousDraft, setPreviousDraft] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [selectedAgentOverride, setSelectedAgentOverride] = useState<AgentType | null>(null);
  const [selectedTargetAgent, setSelectedTargetAgent] = useState<TargetAiAgent | null>(null);
  const [generatedPrompt, setGeneratedPrompt] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [copyError, setCopyError] = useState<string>('');

  const updateIdeaText = (text: string) => {
    setIdeaText(text);
    setAnalyzedIdeaText(null);
  };

  useEffect(() => {
    let active = true;
    void getPromptConversations().then((history) => {
      if (!active) return;
      setConversations(history.conversations);
      setHistoryEnabled(history.historyEnabled);
      setConversationLoadError('');
    }).catch((error) => {
      if (!active) return;
      setConversationLoadError(error instanceof Error ? error.message : 'Recent conversations could not be loaded.');
    }).finally(() => {
      if (active) setIsLoadingConversations(false);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(
      () => setAnalyzedIdeaText(ideaText.trim()),
      TARGET_AGENT_RECOMMENDATION_DELAY_MS
    );
    return () => window.clearTimeout(timeoutId);
  }, [ideaText]);

  const handleRetryLoadConversations = async () => {
    setIsLoadingConversations(true);
    try {
      const history = await getPromptConversations();
      setConversations(history.conversations);
      setHistoryEnabled(history.historyEnabled);
      setConversationLoadError('');
    } catch (error) {
      setConversationLoadError(error instanceof Error ? error.message : 'Recent conversations could not be loaded.');
    } finally {
      setIsLoadingConversations(false);
    }
  };

  // Live Prompt Anatomy & Agent Detection
  const { signals, detectedAgent, readinessCount } = useMemo(() => {
    const normalized = ideaText.trim().toLowerCase();

    const hasRole =
      /\b(act as|you are|as a|role:|designer|engineer|developer|strategist|copywriter|architect|photographer|expert|analyst)\b/.test(
        normalized
      );
    const hasTask =
      normalized.length > 12 &&
      /\b(build|create|write|design|synthesize|explain|generate|make|draft|audit|compare|show|develop|photograph)\b/.test(
        normalized
      );
    const hasContext =
      normalized.length > 35 &&
      /\b(for|because|app|product|audience|users|trustworthy|pricing|2026|latency|privacy|study|minimalist|value|budgeting)\b/.test(
        normalized
      );
    const hasFormat =
      /\b(landing page|mobile|brief|table|list|json|code|component|photography|photograph|shot on|35mm|essay|markdown|step-by-step|summary)\b/.test(
        normalized
      );

    let inferredAgent: AgentType = 'Coding';
    if (
      /\b(photograph|photo|illustration|render|lighting|sunlit|editorial|35mm|film|visual|portrait|3d|cinematic|textures)\b/.test(
        normalized
      )
    ) {
      inferredAgent = 'Image';
    } else if (
      /\b(synthesize|analyze|compare|advantages|study|market|trends|report|strategist|brief|research)\b/.test(
        normalized
      )
    ) {
      inferredAgent = 'Research';
    }

    const items: AnatomySignal[] = [
      {
        key: 'role',
        label: 'Role',
        detected: hasRole,
        detail: hasRole ? 'Persona & perspective defined' : 'Optional · Sharpen voice with a persona',
        quickFix: 'Act as a senior product designer and conversion copywriter. ',
      },
      {
        key: 'task',
        label: 'Task',
        detected: hasTask,
        detail: hasTask ? 'Core deliverable identified' : 'Describe what you want created',
      },
      {
        key: 'context',
        label: 'Context',
        detected: hasContext,
        detail: hasContext ? 'Audience, tone & intent captured' : 'Add who this is for or why it matters',
      },
      {
        key: 'format',
        label: 'Format',
        detected: hasFormat,
        detail: hasFormat ? 'Medium & constraints specified' : 'Specify layout, length, or medium',
      },
    ];

    return {
      signals: items,
      detectedAgent: inferredAgent,
      readinessCount: items.filter((i) => i.detected).length,
    };
  }, [ideaText]);

  const activeAgent = selectedAgentOverride ?? detectedAgent;
  const isTargetAgentAnalyzing = analyzedIdeaText === null;
  const targetAgentRecommendation = useMemo(() => {
    if (isTargetAgentAnalyzing) {
      return { agent: null, reason: 'Analyzing your prompt…' };
    }
    return recommendTargetAgent(analyzedIdeaText);
  }, [analyzedIdeaText, isTargetAgentAnalyzing]);
  const activeTargetAgent = selectedTargetAgent ?? targetAgentRecommendation.agent;

  const handleTemplateSelect = (template: StarterTemplate) => {
    const isCustomUserText =
      ideaText.trim().length > 0 &&
      !STARTER_TEMPLATES.some((t) => t.sampleText.trim() === ideaText.trim());

    if (isCustomUserText) {
      setPreviousDraft(ideaText);
    } else {
      setPreviousDraft(null);
    }

    updateIdeaText(template.sampleText);
    setSelectedAgentOverride(null);
    setSelectedTargetAgent(null);
    setGeneratedPrompt(null);
  };

  const handleUndoTemplate = () => {
    if (previousDraft !== null) {
      updateIdeaText(previousDraft);
      setSelectedTargetAgent(null);
      setPreviousDraft(null);
    }
  };

  const handleApplyQuickRole = (prefix: string) => {
    updateIdeaText(`${prefix}${ideaText.trimStart()}`);
    setSelectedTargetAgent(null);
  };

  const handleClear = () => {
    setPreviousDraft(ideaText.trim() ? ideaText : null);
    updateIdeaText('');
    setGeneratedPrompt(null);
    setSelectedAgentOverride(null);
    setSelectedTargetAgent(null);
  };

  const handlePrivateModeChange = (enabled: boolean) => {
    onPrivateConversationChanged(enabled);
    setActiveConversationId(null);
    setSelectedConversationId(null);
    setConversationSaveError('');
  };

  const handleGenerate = () => {
    const raw = ideaText.trim();
    const targetAgent = activeTargetAgent;
    if (!raw || !targetAgent || isGenerating) return;

    setIsGenerating(true);
    setCopied(false);
    setConversationSaveError('');

    setTimeout(() => {
      void (async () => {
        const structured = buildNaturalPrompt(raw, activeAgent);

        setGeneratedPrompt(structured);
        const turns = [
          { role: 'user' as const, content: raw },
          { role: 'assistant' as const, content: structured },
        ];

        try {
          if (privateConversation) {
            setActiveConversationId(null);
            setConversationSaveError('Private mode is on. This conversation was not saved.');
          } else if (!historyEnabled) {
            setActiveConversationId(null);
            setConversationSaveError('Prompt history is off. This conversation was not saved.');
          } else {
            const conversation = activeConversationId
              ? await appendPromptConversation(activeConversationId, activeAgent, turns)
              : await createPromptConversation(activeAgent, turns);
            setConversations((previous) => [
              conversation,
              ...previous.filter((item) => item.id !== conversation.id),
            ]);
            setActiveConversationId(conversation.id);
            setSelectedConversationId(conversation.id);
            setConversationSaveError('');
          }
        } catch (error) {
          setConversationSaveError(
            error instanceof Error
              ? `Prompt generated, but it could not be saved to recent conversations: ${error.message}`
              : 'Prompt generated, but it could not be saved to recent conversations.'
          );
          setActiveConversationId(null);
        } finally {
          setIsGenerating(false);
        }
      })();
    }, 320);
  };

  const handleOpenRecent = () => {
    setActiveNav('recent');
    setMobileNavOpen(false);
    setSelectedConversationId((current) =>
      conversations.some((conversation) => conversation.id === current)
        ? current
        : conversations[0]?.id ?? null
    );
  };

  const handleContinueConversation = (conversation: PromptConversation) => {
    const latestUserTurn = [...conversation.turns].reverse().find((turn) => turn.role === 'user');
    const latestAssistantTurn = [...conversation.turns].reverse().find((turn) => turn.role === 'assistant');
    if (latestUserTurn) updateIdeaText(latestUserTurn.content);
    setSelectedTargetAgent(null);
    setGeneratedPrompt(latestAssistantTurn?.content ?? null);
    setSelectedAgentOverride(conversation.agent);
    setActiveConversationId(conversation.id);
    setSelectedConversationId(conversation.id);
    setActiveNav('new-prompt');
    setMobileNavOpen(false);
  };

  const handleToggleFavorite = async (conversationId: string, isFavorite: boolean) => {
    const result = await updatePromptConversationFavorite(conversationId, isFavorite);
    setConversations((previous) => result.conversation
      ? [result.conversation, ...previous.filter((item) => item.id !== conversationId)]
      : previous.filter((item) => item.id !== conversationId));
    if (result.removed && selectedConversationId === conversationId) {
      setSelectedConversationId(null);
      setActiveConversationId(null);
    }
  };

  const handleDeleteConversation = async (conversationId: string) => {
    await deletePromptConversation(conversationId);
    setConversations((previous) => previous.filter((item) => item.id !== conversationId));
    if (selectedConversationId === conversationId) setSelectedConversationId(null);
    if (activeConversationId === conversationId) setActiveConversationId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleGenerate();
    }
  };

  const handleCopyPrompt = async () => {
    if (!generatedPrompt) return;
    setCopied(false);
    setCopyError('');
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('Could not access the clipboard. Check browser permissions and try again.');
    }
  };

  const handleSaveTxt = () => {
    if (!generatedPrompt) return;
    const blob = new Blob([generatedPrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `promptpilot-${activeAgent.toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="pp-layout pp-dashboard-layout">
      <MobileAppHeader
        username={username}
        profilePicture={profilePicture}
        theme={theme}
        onThemeChanged={onThemeChanged}
        onOpenNavigation={() => setMobileNavOpen(true)}
        navigationOpen={mobileNavOpen}
        onOpenSettings={onOpenSettings}
        privateMode={privateConversation}
        onPrivateModeChanged={handlePrivateModeChange}
        privateModeDisabled={isGenerating}
      />
      {/* Left Navigation Rail */}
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
                setActiveConversationId(null)
                setSelectedConversationId(null)
                setGeneratedPrompt(null)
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
              onClick={handleOpenRecent}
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
            <span className="pp-account-badge">
              {profilePicture ? <img src={profilePicture} alt="" /> : <img src={defaultAvatar} alt="" />}
            </span>
            <span className="pp-account-meta">
              <strong className="pp-account-name">{username}</strong>
              <small className="pp-account-sub">PromptPilot account</small>
            </span>
          </div>
          <nav className="pp-account-actions" aria-label="Account actions">
            <button
              type="button"
              className={`pp-account-action is-settings-action ${activeNav === 'settings' ? 'is-current' : ''}`}
              onClick={() => {
                setActiveNav('settings')
                setMobileNavOpen(false)
                onOpenSettings?.()
              }}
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
      {/* Main Warm Editorial Canvas */}
      <div className="pp-workspace">
        <main className="pp-main">
          {activeNav === 'recent' ? (
            <RecentConversations
              conversations={conversations}
              selectedConversationId={selectedConversationId}
              username={username}
              historyEnabled={historyEnabled}
              privateMode={privateConversation}
              isLoading={isLoadingConversations}
              loadError={conversationLoadError}
              onSelect={setSelectedConversationId}
              onContinue={handleContinueConversation}
              onRetryLoad={() => void handleRetryLoadConversations()}
              onToggleFavorite={handleToggleFavorite}
              onDelete={handleDeleteConversation}
              onNewPrompt={() => {
                setActiveNav('new-prompt')
                setActiveConversationId(null)
                setGeneratedPrompt(null)
              }}
            />
          ) : (
            <>
          {/* Streamlined Header Row */}
          <header className="pp-header-row">
            <div>
              <h1 className="pp-greeting">Good morning, {username}</h1>
              <p className="pp-subtitle">What would you like to make clearer today?</p>
            </div>

            <div className="pp-header-controls">
              <div className="pp-dashboard-desktop-theme-toggle">
                <QuickThemeToggle
                  theme={privateConversation ? 'dark' : theme}
                  onThemeChanged={onThemeChanged}
                  disabled={privateConversation}
                />
              </div>
              <div className="pp-help-wrap">
                <button
                  type="button"
                  className="pp-help-btn"
                  onClick={() => setShowHelp(!showHelp)}
                  aria-expanded={showHelp}
                  aria-label="Workspace shortcuts and tips"
                >
                  ?
                </button>
                {showHelp && (
                  <div className="pp-help-popover">
                    <div className="pp-help-title">Studio Shortcuts</div>
                    <ul className="pp-help-list">
                      <li>
                        <span>Structure prompt</span>
                        <kbd>⌘ + Enter</kbd>
                      </li>
                      <li>
                        <span>Live anatomy</span>
                        <span>Updates as you type</span>
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Two-Column Studio Grid */}
          <div className="pp-grid">
            {/* Left Composer Column */}
            <div className="pp-primary-column">
              <section className="pp-card pp-editor-card" aria-labelledby="editor-heading">
                <div className="pp-card-top">
                  <div>
                    <span className="pp-eyebrow">YOUR IDEA</span>
                    <h2 id="editor-heading" className="pp-card-title">
                      Start with what is on your mind.
                    </h2>
                    <p className="pp-card-desc">
                      No special format needed. Describe your rough intent and let PromptPilot structure it.
                    </p>
                  </div>
                </div>

                <div className={`pp-private-mode${privateConversation ? ' is-private' : ''}`}>
                  <div>
                    <strong>Private conversation</strong>
                    <span>
                      {privateConversation
                        ? 'This conversation stays out of history. Dark mode is active while Private mode is on.'
                        : 'Turn on to keep this conversation out of account history.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="pp-private-switch"
                    role="switch"
                    aria-label="Private conversation"
                    aria-checked={privateConversation}
                    disabled={isGenerating}
                    onClick={() => {
                      handlePrivateModeChange(!privateConversation)
                    }}
                  >
                    <span aria-hidden="true" />
                  </button>
                </div>

                <div className="pp-textarea-shell">
                  <div className="pp-textarea-bar">
                    <span className="pp-textarea-label">RAW BRIEF</span>
                    {ideaText.length > 0 && (
                      <button type="button" className="pp-clear-btn" onClick={handleClear}>
                        Clear
                      </button>
                    )}
                  </div>

                  <textarea
                    className="pp-textarea"
                    value={ideaText}
                    onChange={(e) => {
                      updateIdeaText(e.target.value);
                      setSelectedTargetAgent(null);
                      setGeneratedPrompt(null);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Describe the outcome you want, who it is for, or any constraints..."
                    rows={6}
                  />

                  <div className="pp-textarea-footer">
                    <span>Your rough thoughts are enough.</span>
                    <span className="pp-char-count">{ideaText.trim().length} chars</span>
                  </div>
                </div>

                {/* Starter Chips & Primary CTA */}
                <div className="pp-controls-row">
                  <div className="pp-starters">
                    <div className="pp-starters-header">
                      <span className="pp-eyebrow-muted">TRY A STARTING POINT</span>
                      {previousDraft !== null && (
                        <button type="button" className="pp-undo-link" onClick={handleUndoTemplate}>
                          Undo overwrite
                        </button>
                      )}
                    </div>
                    <div className="pp-chip-group">
                      {STARTER_TEMPLATES.map((tpl) => {
                        const isCurrent = ideaText.trim() === tpl.sampleText.trim();
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            className={`pp-chip ${isCurrent ? 'is-selected' : ''}`}
                            onClick={() => handleTemplateSelect(tpl)}
                          >
                            <span className={`pp-chip-dot pp-chip-dot--${tpl.dotColor}`} />
                            <span>{tpl.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="pp-primary-btn"
                    onClick={handleGenerate}
                    disabled={isGenerating || !ideaText.trim() || !activeTargetAgent}
                  >
                    <span>{isGenerating ? 'Structuring...' : 'Generate prompt'}</span>
                    <kbd className="pp-btn-kbd">⌘↵</kbd>
                  </button>
                </div>
              </section>

              {/* Tactile Output Card (Revealed on Generate) */}
              {generatedPrompt && (
                <section
                  className="pp-card pp-output-card"
                  aria-label="Structured Prompt Output"
                >
                  <div className="pp-output-header">
                    <div>
                      <span className="pp-eyebrow">STRUCTURED PROMPT</span>
                      <h3 className="pp-output-title">Ready for {activeTargetAgent}</h3>
                    </div>

                    <div className="pp-output-actions">
                      <button type="button" className="pp-secondary-btn" onClick={handleSaveTxt}>
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                          <path
                            d="M8 2.5v7.5m0 0L5 7m3 3 3-3M3 12.5h10"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span>Save .txt</span>
                      </button>

                      <button type="button" className="pp-secondary-btn is-accent" onClick={handleCopyPrompt}>
                        <span>{copied ? 'Copied ✓' : 'Copy prompt'}</span>
                      </button>
                    </div>
                  </div>

                  {copyError && <p className="pp-copy-error" role="status">{copyError}</p>}
                  {conversationSaveError && (
                    <p className={`pp-conversation-status${privateConversation ? ' is-private' : ''}`} role="status">
                      {conversationSaveError}
                    </p>
                  )}
                  <pre className="pp-output-pre">{generatedPrompt}</pre>
                </section>
              )}
            </div>

            {/* Right Live Prompt Anatomy Card */}
            <aside className="pp-card pp-anatomy-card" aria-labelledby="anatomy-heading">
              <div className="pp-anatomy-header">
                <div>
                  <span className="pp-eyebrow-muted">LIVE PROMPT ANATOMY</span>
                  <h2 id="anatomy-heading" className="pp-guide-title">
                    Structure readiness
                  </h2>
                </div>
                <span className="pp-readiness-badge">{readinessCount}/4 signals</span>
              </div>

              <p className="pp-card-desc">
                Detected automatically as you write so nothing important gets left out.
              </p>

              {/* Live 4-Part Signal Checklist */}
              <ul className="pp-anatomy-list">
                {signals.map((item) => (
                  <li
                    key={item.key}
                    className={`pp-anatomy-item ${item.detected ? 'is-detected' : 'is-missing'}`}
                  >
                    <div className="pp-anatomy-indicator" aria-hidden="true">
                      {item.detected ? '✓' : '○'}
                    </div>
                    <div className="pp-anatomy-body">
                      <div className="pp-anatomy-row">
                        <span className="pp-anatomy-label">{item.label}</span>
                        {!item.detected && item.quickFix && (
                          <button
                            type="button"
                            className="pp-quickfix-btn"
                            onClick={() => handleApplyQuickRole(item.quickFix!)}
                          >
                            + Add role
                          </button>
                        )}
                      </div>
                      <p className="pp-anatomy-detail">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Recommended Target Agent Selector */}
              <div className="pp-agent-box">
                <div className="pp-agent-top">
                  <span className="pp-eyebrow-muted">RECOMMENDED AGENT</span>
                  {isTargetAgentAnalyzing ? (
                    <span className="pp-agent-tag is-pending">Analyzing prompt</span>
                  ) : targetAgentRecommendation.agent ? (
                    <span className="pp-agent-tag">Best match: {targetAgentRecommendation.agent}</span>
                  ) : ideaText.trim() ? (
                    <span className="pp-agent-tag is-pending">Add more detail</span>
                  ) : (
                    <span className="pp-agent-tag is-pending">Waiting for prompt</span>
                  )}
                </div>

                <div className="pp-agent-pills" role="group" aria-label="Target agent">
                  {TARGET_AI_AGENTS.map((agent) => (
                    <button
                      key={agent}
                      type="button"
                      className={`pp-agent-pill${activeTargetAgent === agent ? ' is-active' : ''}${targetAgentRecommendation.agent === agent ? ' is-recommended' : ''}`}
                      aria-pressed={activeTargetAgent === agent}
                      aria-label={`${agent}${targetAgentRecommendation.agent === agent ? ', recommended for this prompt' : ''}`}
                      disabled={!targetAgentRecommendation.agent}
                      onClick={() => {
                        setSelectedTargetAgent(agent === targetAgentRecommendation.agent ? null : agent);
                        setGeneratedPrompt(null);
                      }}
                    >
                      {agent}
                    </button>
                  ))}
                </div>

                <p className="pp-agent-desc">{targetAgentRecommendation.reason}</p>
                <span className="pp-agent-method">Matches task, output, domain, and modality cues in your prompt.</span>
              </div>

              {/* Recent Conversation Quick Link */}
              {conversations[0] && (
                <div className="pp-anatomy-footer">
                  <span className="pp-eyebrow-muted">CONTINUE RECENT</span>
                  <button
                    type="button"
                    className="pp-recent-link"
                    onClick={() => {
                      setSelectedConversationId(conversations[0].id)
                      setActiveNav('recent')
                    }}
                  >
                    <span>{conversations[0].title}</span>
                    <span className="pp-open-tag">Open →</span>
                  </button>
                </div>
              )}
            </aside>
          </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default PromptPilotDashboard;