import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, Share, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  dismissPwaBanner,
  getCanInstallPwa,
  isIosSafari,
  isPwaBannerDismissed,
  isStandaloneMode,
  subscribePwaInstall,
  triggerPwaInstall,
} from '../lib/pwa';

const COPY = {
  en: {
    title: 'Install A to Z Agro',
    subtitle: 'Install A to Z Agro on your phone for quick access.',
    iosHint: 'To install A to Z Agro, tap Share and choose Add to Home Screen.',
    installBtn: 'Install',
    notNowBtn: 'Not now',
    closeLabel: 'Dismiss install prompt',
  },
  si: {
    title: 'A to Z Agro ස්ථාපනය කරන්න',
    subtitle: 'ඉක්මන් පිවිසුම සඳහා A to Z Agro ඔබගේ දුරකථනයේ ස්ථාපනය කරන්න.',
    iosHint: 'A to Z Agro ස්ථාපනය කිරීමට Share ඔබා Add to Home Screen තෝරන්න.',
    installBtn: 'ස්ථාපනය',
    notNowBtn: 'පසුව',
    closeLabel: 'ස්ථාපන දැන්වීම වසන්න',
  },
  ta: {
    title: 'A to Z Agro செயலியை நிறுவுக',
    subtitle: 'விரைவான அணுகலுக்கு A to Z Agro ஐ உங்கள் தொலைபேசியில் நிறுவவும்.',
    iosHint: 'A to Z Agro ஐ நிறுவ Share என்பதைத் தட்டி Add to Home Screen ஐத் தேர்ந்தெடுக்கவும்.',
    installBtn: 'நிறுவு',
    notNowBtn: 'இப்போது வேண்டாம்',
    closeLabel: 'நிறுவல் அறிவிப்பை மூடு',
  },
} as const;

export function InstallPromptBanner() {
  const { lang } = useApp();
  const { pathname } = useLocation();
  const [canInstall, setCanInstall] = useState<boolean>(() => getCanInstallPwa());
  const [dismissed, setDismissed] = useState<boolean>(() => isPwaBannerDismissed());
  const [installing, setInstalling] = useState(false);

  const standalone = isStandaloneMode();
  const iosSafari = !canInstall && !standalone && isIosSafari();

  useEffect(() => {
    return subscribePwaInstall((available) => {
      setCanInstall(available);
    });
  }, []);

  // Keep admin workspace & dedicated /install page uncluttered and suppress if installed or dismissed
  if (standalone || dismissed || pathname.startsWith('/admin') || pathname === '/install') {
    return null;
  }

  // Only show when native install prompt is available or on iOS Safari
  if (!canInstall && !iosSafari) {
    return null;
  }

  const copy = COPY[lang] || COPY.en;

  function handleDismiss() {
    dismissPwaBanner();
    setDismissed(true);
  }

  async function handleInstall() {
    if (installing) return;
    setInstalling(true);
    try {
      const outcome = await triggerPwaInstall();
      if (outcome !== 'accepted') {
        dismissPwaBanner();
        setDismissed(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  return (
    <aside
      role="region"
      aria-label={copy.title}
      className="fixed bottom-3 inset-x-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[360px] z-30 rounded-2xl bg-white border border-[#c6a34f]/60 shadow-xl p-3.5 sm:p-4 text-[#111814]"
    >
      <div className="flex items-start gap-3">
        <img
          src="/icons/icon-192x192.png"
          alt="A to Z Agro"
          className="w-11 h-11 rounded-xl border border-[#e3eae3] bg-white object-contain p-0.5 shrink-0"
        />
        <div className="min-w-0 flex-1 pr-5">
          <h2 className="text-sm font-bold text-[#0f2e1d] leading-snug">{copy.title}</h2>
          <p className="mt-1 text-xs text-[#495b50] leading-relaxed">
            {canInstall ? (
              copy.subtitle
            ) : (
              <span className="inline-flex items-start gap-1.5">
                <Share className="w-3.5 h-3.5 text-[#143d27] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{copy.iosHint}</span>
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={copy.closeLabel}
          className="p-1 rounded-lg text-[#55695c] hover:bg-[#eef4ef] hover:text-[#143d27] transition shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleDismiss}
          className="px-3 py-1.5 rounded-xl text-xs font-medium text-[#495b50] hover:bg-[#eef4ef] transition"
        >
          {copy.notNowBtn}
        </button>
        {canInstall && (
          <button
            type="button"
            onClick={handleInstall}
            disabled={installing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-60 text-white text-xs font-semibold border border-[#c6a34f]/50 transition shadow-xs"
          >
            <Download className="w-3.5 h-3.5 text-[#c6a34f]" />
            <span>{copy.installBtn}</span>
          </button>
        )}
      </div>
    </aside>
  );
}
