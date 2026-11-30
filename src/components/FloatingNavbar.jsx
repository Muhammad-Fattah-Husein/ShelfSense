import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  CheckCircle2,
  Cpu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';

function ShelfSenseLogo() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className="h-8 w-8 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="25"
        height="25"
        rx="7.5"
        fill="#1C1E22"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1.25"
      />
      <path
        d="M7 18.5H21"
        stroke="#F4F4F5"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M9 18.5V21M19 18.5V21"
        stroke="#71717A"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M9.5 14.5C9.5 10.7 12.2 8 16.5 8C16.5 12.2 13.8 14.5 9.5 14.5Z"
        fill="rgba(52,211,153,0.16)"
        stroke="#34D399"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 7.2L20.15 8.95L21.9 9.6L20.15 10.25L19.5 12L18.85 10.25L17.1 9.6L18.85 8.95L19.5 7.2Z"
        fill="#E89B4C"
      />
    </svg>
  );
}

function getLocalAiBadgeMeta(localAiStatus) {
  switch (localAiStatus) {
    case 'available':
      return {
        label: 'Local AI: Ready',
        pillClass: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25',
        dotClass: 'bg-emerald-400',
      };
    case 'downloadable':
      return {
        label: 'Local AI: Downloadable',
        pillClass: 'bg-[#E89B4C]/12 text-[#F5B971] border-[#E89B4C]/30',
        dotClass: 'bg-[#E89B4C]',
      };
    case 'downloading':
      return {
        label: 'Local AI: Downloading',
        pillClass: 'bg-[#E89B4C]/12 text-[#F5B971] border-[#E89B4C]/30',
        dotClass: 'bg-[#E89B4C] animate-pulse',
      };
    default:
      return {
        label: 'Local AI: Unavailable',
        pillClass: 'bg-white/5 text-zinc-400 border-white/10',
        dotClass: 'bg-zinc-500',
      };
  }
}

function getAppCheckBadge(appCheckStatus) {
  switch (appCheckStatus) {
    case 'active':
      return { label: 'Active (reCAPTCHA)', tone: 'text-emerald-300', Icon: ShieldCheck };
    case 'debug':
      return { label: 'Debug Token Active', tone: 'text-indigo-300', Icon: ShieldCheck };
    case 'error':
      return { label: 'Error', tone: 'text-[#F5B971]', Icon: ShieldAlert };
    default:
      return { label: 'Not Configured', tone: 'text-zinc-400', Icon: ShieldAlert };
  }
}

export function FloatingNavbar({
  activeTab,
  onTabChange,
  savedCount = 0,
  isOnline = true,
  localAiStatus = 'unavailable',
  localAiDetail = '',
  onRefreshLocalAi,
  appCheckStatus = 'unconfigured',
  remoteConfig,
  isFirebaseConfigured = false,
  onRefreshConfig,
  isRefreshingConfig = false,
  user = null,
  onUpgradeToGoogle,
  isUpgradingAuth = false,
  authError = null,
}) {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!isConfigOpen) return undefined;

    const handleClickOutside = (event) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setIsConfigOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsConfigOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isConfigOpen]);

  const localAiMeta = getLocalAiBadgeMeta(localAiStatus);
  const appCheckMeta = getAppCheckBadge(appCheckStatus);
  const AppCheckIcon = appCheckMeta.Icon;
  const isGoogleLinked = Boolean(user && !user.isAnonymous);

  return (
    <header className="sticky top-3 z-40 mx-auto w-full max-w-6xl px-4 sm:px-6">
      <nav
        aria-label="Primary navigation"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#141518]/90 px-3.5 py-2.5 shadow-2xl shadow-black/45 backdrop-blur-xl transition-all duration-200 hover:border-white/15"
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 pr-1">
            <ShelfSenseLogo />
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-zinc-100">
                ShelfSense
              </span>
              <span className="hidden text-[11px] text-zinc-400 sm:block">
                Hybrid AI Kitchen Copilot
              </span>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Workspace views"
            className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0B0D]/80 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'scan'}
              onClick={() => onTabChange?.('scan')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'scan'
                  ? 'border border-white/10 bg-[#1C1E22] text-zinc-100 shadow-xs'
                  : 'border border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Camera
                className={`h-3.5 w-3.5 ${activeTab === 'scan' ? 'text-[#E89B4C]' : ''}`}
                aria-hidden="true"
              />
              <span>Scan &amp; Cook</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cookbook'}
              onClick={() => onTabChange?.('cookbook')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'cookbook'
                  ? 'border border-white/10 bg-[#1C1E22] text-zinc-100 shadow-xs'
                  : 'border border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${activeTab === 'cookbook' ? 'text-[#E89B4C]' : ''}`}
                aria-hidden="true"
              />
              <span>Saved Cookbook</span>
              <span
                className={`ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  activeTab === 'cookbook'
                    ? 'bg-[#E89B4C]/18 text-[#FDE68A]'
                    : 'bg-white/8 text-zinc-400'
                }`}
              >
                {savedCount}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              isOnline
                ? 'border-emerald-500/25 bg-emerald-500/12 text-emerald-300'
                : 'border-[#E89B4C]/30 bg-[#E89B4C]/12 text-[#F5B971]'
            }`}
          >
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </span>

          <button
            type="button"
            onClick={() => onRefreshLocalAi?.()}
            title={localAiDetail || 'Check on-device Gemini Nano availability'}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer ${localAiMeta.pillClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${localAiMeta.dotClass}`} aria-hidden="true" />
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{localAiMeta.label}</span>
          </button>

          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setIsConfigOpen((prev) => !prev)}
              aria-expanded={isConfigOpen}
              aria-haspopup="dialog"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1C1E22] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:text-zinc-100 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
              <span className="hidden md:inline">Config &amp; Security</span>
            </button>

            {isConfigOpen && (
              <div
                role="dialog"
                aria-label="Firebase Remote Config and App Check status"
                className="absolute right-0 mt-2 w-80 rounded-2xl border border-white/12 bg-[#141518] p-4 shadow-2xl shadow-black/70 z-50"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                      Firebase Status
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Remote Config &amp; App Check telemetry
                    </p>
                  </div>
                  {onRefreshConfig && (
                    <button
                      type="button"
                      onClick={onRefreshConfig}
                      disabled={!isOnline || isRefreshingConfig}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1C1E22] px-2 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${isRefreshingConfig ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Refresh</span>
                    </button>
                  )}
                </div>

                <dl className="mt-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-zinc-400">Firebase SDK</dt>
                    <dd className="inline-flex items-center gap-1 font-medium text-zinc-100">
                      {isFirebaseConfigured ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Connected</span>
                        </>
                      ) : (
                        <span className="text-[#F5B971]">Env Missing</span>
                      )}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-zinc-400">App Check</dt>
                    <dd className={`inline-flex items-center gap-1 font-medium ${appCheckMeta.tone}`}>
                      <AppCheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{appCheckMeta.label}</span>
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-zinc-400">Cloud Model</dt>
                    <dd className="rounded-md border border-indigo-500/25 bg-indigo-500/12 px-2 py-0.5 font-mono text-[11px] font-medium text-indigo-300">
                      {remoteConfig?.cloud_model_name || 'gemini-2.5-flash'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-zinc-400">Max Image Size</dt>
                    <dd className="font-mono text-[11px] text-zinc-200">
                      {remoteConfig?.max_image_dimension || 1024} px
                    </dd>
                  </div>

                  <div>
                    <dt className="mb-1.5 text-zinc-400">Remote Diet Filters</dt>
                    <dd className="flex flex-wrap gap-1">
                      {(remoteConfig?.dietFilters || ['Any', 'Under 15 Min', 'High-Protein', 'Vegetarian', 'Budget']).map(
                        (filter) => (
                          <span
                            key={filter}
                            className="rounded-md border border-white/10 bg-[#1C1E22] px-1.5 py-0.5 text-[11px] text-zinc-300"
                          >
                            {filter}
                          </span>
                        )
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isGoogleLinked ? (
              <div
                title={user.email || user.displayName || 'Google Account'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/12 px-2.5 py-1.5 text-xs font-medium text-emerald-300"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="max-w-[120px] truncate">
                  {user.displayName || user.email || 'Google Linked'}
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#0B0B0D]/80 p-0.5">
                <span className="px-2 py-1 text-xs font-medium text-zinc-400">
                  {isFirebaseConfigured ? 'Anonymous' : 'Local Guest'}
                </span>
                {isFirebaseConfigured && onUpgradeToGoogle && (
                  <button
                    type="button"
                    onClick={onUpgradeToGoogle}
                    disabled={!isOnline || isUpgradingAuth}
                    title={
                      isOnline
                        ? 'Link your Google account to sync recipes across devices'
                        : 'Reconnect to link a Google account'
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1C1E22] px-2.5 py-1 text-xs font-medium text-zinc-100 transition-colors hover:border-white/20 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
                  >
                    <UserPlus className="h-3 w-3 text-[#E89B4C]" aria-hidden="true" />
                    <span>{isUpgradingAuth ? 'Linking...' : 'Link Google'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </nav>

      {authError && (
        <div
          role="alert"
          className="mt-2 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/12 px-3.5 py-2 text-xs text-[#F5B971]"
        >
          {authError}
        </div>
      )}
    </header>
  );
}

export default FloatingNavbar;
