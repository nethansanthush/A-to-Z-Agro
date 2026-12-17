export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

export type PwaStateListener = (canInstall: boolean) => void;

const DISMISS_STORAGE_KEY = 'atoz_pwa_install_dismissed_at';
const DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
let isAppInstalledInSession = false;
const listeners = new Set<PwaStateListener>();

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    isAppInstalledInSession ||
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    nav.standalone === true
  );
}

export function isIosSafari(): boolean {
  if (typeof window === 'undefined' || isStandaloneMode()) return false;
  const ua = window.navigator.userAgent || '';
  const platform = window.navigator.platform || '';
  const maxTouchPoints = window.navigator.maxTouchPoints || 0;

  const isIosDevice =
    /iphone|ipad|ipod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1);
  if (!isIosDevice) return false;

  // Exclude third-party iOS browsers and in-app webviews (WhatsApp / Facebook / Instagram / Messenger)
  const isNonSafariIos =
    /crios|fxios|edgios|opios|duckduckgo|fban|fbav|instagram|whatsapp|line\/|twitter/i.test(ua);
  const isSafariEngine = /safari/i.test(ua) && /applewebkit/i.test(ua);
  return isSafariEngine && !isNonSafariIos;
}

export function isPwaBannerDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    if (Date.now() - timestamp < DISMISS_COOLDOWN_MS) {
      return true;
    }
    window.localStorage.removeItem(DISMISS_STORAGE_KEY);
    return false;
  } catch {
    return false;
  }
}

export function dismissPwaBanner(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
  } catch {
    // ignore storage errors in restricted contexts
  }
}

function notifyListeners() {
  const canInstall = getCanInstallPwa();
  listeners.forEach((cb) => {
    try {
      cb(canInstall);
    } catch {
      // ignore subscriber UI error
    }
  });
}

export function getCanInstallPwa(): boolean {
  return Boolean(deferredPrompt) && !isStandaloneMode();
}

export function subscribePwaInstall(listener: PwaStateListener): () => void {
  listeners.add(listener);
  listener(getCanInstallPwa());
  return () => {
    listeners.delete(listener);
  };
}

export async function triggerPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notifyListeners();

  try {
    await promptEvent.prompt();
    const result = await promptEvent.userChoice;
    if (result.outcome === 'accepted') {
      isAppInstalledInSession = true;
      notifyListeners();
    } else {
      dismissPwaBanner();
    }
    return result.outcome;
  } catch {
    return 'dismissed';
  }
}

export function initPwa() {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    isAppInstalledInSession = true;
    notifyListeners();
  });

  if ('serviceWorker' in navigator) {
    const registerSw = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Silently ignore if SW registration is blocked or unsupported in private mode
      });
    };

    if (document.readyState === 'complete') {
      registerSw();
    } else {
      window.addEventListener('load', registerSw, { once: true });
    }
  }
}
