import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  PlusSquare,
  Share,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  getCanInstallPwa,
  isIosSafari,
  isStandaloneMode,
  subscribePwaInstall,
  triggerPwaInstall,
} from '../lib/pwa';

export function InstallPage() {
  const { lang } = useApp();
  const [canInstall, setCanInstall] = useState<boolean>(() => getCanInstallPwa());
  const [standalone, setStandalone] = useState<boolean>(() => isStandaloneMode());
  const [installing, setInstalling] = useState(false);
  const [installOutcome, setInstallOutcome] = useState<'idle' | 'accepted' | 'dismissed'>('idle');

  const iosSafari = !canInstall && !standalone && isIosSafari();

  useEffect(() => {
    const previousTitle =
      document.title && document.title !== 'A to Z Agro — Install App'
        ? document.title
        : 'A to Z Agro | Creating a Sustainable Agriculture World';
    document.title = 'A to Z Agro — Install App';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribePwaInstall((available) => {
      setCanInstall(available);
      setStandalone(isStandaloneMode());
    });

    const onInstalled = () => {
      setStandalone(true);
      setInstallOutcome('accepted');
    };
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      unsubscribe();
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (installing) return;
    setInstalling(true);
    try {
      const outcome = await triggerPwaInstall();
      if (outcome === 'accepted') {
        setInstallOutcome('accepted');
        setStandalone(true);
      } else if (outcome === 'dismissed') {
        setInstallOutcome('dismissed');
      }
    } finally {
      setInstalling(false);
    }
  }

  const isAlreadyInstalled = standalone || installOutcome === 'accepted';

  const copy =
    lang === 'si'
      ? {
          badge: 'නිල ඇප් ස්ථාපනය',
          title: 'Install A to Z Agro',
          subtitle: 'ඉක්මන් සහ පහසු පිවිසුම සඳහා A to Z Agro ඔබගේ උපාංගයේ ස්ථාපනය කරන්න.',
          installCta: 'INSTALL A TO Z AGRO',
          installingCta: 'ස්ථාපනය ආරම්භ වෙමින්...',
          openAppCta: 'OPEN A TO Z AGRO',
          openWebCta: 'OPEN WEB',
          installedNotice: 'A to Z Agro ඔබගේ උපාංගයේ ස්ථාපනය කර ඇත. පහත බොත්තමෙන් විවෘත කරන්න.',
          dismissedNotice: 'ස්ථාපනය අවලංගු කෙරිණි. ඔබට ඕනෑම වේලාවක වෙබ් අඩවිය විවෘත කළ හැකිය.',
          iosTitle: 'Install on iPhone / iPad',
          iosStep: 'Tap Share → Add to Home Screen',
          iosDetail: 'Safari බ්‍රවුසරයේ Share අයිකනය ඔබා "Add to Home Screen" තෝරන්න.',
          unavailableTitle: 'මෙම බ්‍රවුසරයේ සෘජු ස්ථාපන විකල්පය දැනට නොමැත',
          unavailableDetail:
            'මෙම බ්‍රවුසරය ස්වයංක්‍රීය Install බොත්තම සපයන්නේ නැත. බ්‍රවුසරයේ මෙනුවෙන් "Add to Home Screen / Install app" භාවිතා කරන්න හෝ වෙබ් අඩවිය විවෘත කරන්න.',
        }
      : lang === 'ta'
      ? {
          badge: 'அதிகாரப்பூர்வ செயலி நிறுவல்',
          title: 'Install A to Z Agro',
          subtitle: 'விரைவான மற்றும் எளிதான அணுகலுக்கு A to Z Agro ஐ உங்கள் சாதனத்தில் நிறுவவும்.',
          installCta: 'INSTALL A TO Z AGRO',
          installingCta: 'நிறுவல் தொடங்குகிறது...',
          openAppCta: 'OPEN A TO Z AGRO',
          openWebCta: 'OPEN WEB',
          installedNotice: 'A to Z Agro உங்கள் சாதனத்தில் நிறுவப்பட்டுள்ளது.',
          dismissedNotice: 'நிறுவல் ரத்து செய்யப்பட்டது. நீங்கள் எப்போது வேண்டுமானாலும் இணையதளத்தைத் திறக்கலாம்.',
          iosTitle: 'Install on iPhone / iPad',
          iosStep: 'Tap Share → Add to Home Screen',
          iosDetail: 'Safari இல் Share என்பதைத் தட்டி, "Add to Home Screen" என்பதைத் தேர்ந்தெடுக்கவும்.',
          unavailableTitle: 'இந்த உலாவியில் நேரடி நிறுவல் விருப்பம் தற்போது இல்லை',
          unavailableDetail:
            'இந்த உலாவி தற்போது நேரடி நிறுவலை வழங்கவில்லை. உலாவி மெனுவிலிருந்து "Install app / Add to Home screen" பயன்படுத்தவும் அல்லது இணையதளத்தைத் திறக்கவும்.',
        }
      : {
          badge: 'Official Web App',
          title: 'Install A to Z Agro',
          subtitle: 'Install A to Z Agro on your device for quick and easy access.',
          installCta: 'INSTALL A TO Z AGRO',
          installingCta: 'Opening Install Prompt...',
          openAppCta: 'OPEN A TO Z AGRO',
          openWebCta: 'OPEN WEB',
          installedNotice: 'A to Z Agro is installed on your device. Tap below to open the app.',
          dismissedNotice:
            'Installation was cancelled. You can install later from your browser menu or continue on the website.',
          iosTitle: 'Install on iPhone / iPad',
          iosStep: 'Tap Share → Add to Home Screen',
          iosDetail:
            'In Safari, tap the Share icon in the browser toolbar, then select "Add to Home Screen".',
          unavailableTitle: 'Direct install prompt is unavailable in this browser',
          unavailableDetail:
            'Your current browser is not offering a one-tap install dialog right now. Open this link in Chrome, Edge, or Safari—or tap OPEN WEB below to browse immediately.',
        };

  return (
    <section className="min-h-[75vh] bg-gradient-to-b from-[#eef5ef] via-[#f7f9f7] to-white px-4 py-10 sm:py-16 flex items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#dce6dc] shadow-lg overflow-hidden">
        {/* Top Green Accent Band */}
        <div className="bg-[#143d27] px-6 py-5 text-center border-b-2 border-[#c6a34f]/60">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0d2618] border border-[#c6a34f]/50 text-[#e7cf8b] text-[11px] font-semibold tracking-wide uppercase">
            <Smartphone className="w-3.5 h-3.5 text-[#c6a34f]" />
            <span>{copy.badge}</span>
          </div>
          <div className="mt-4 flex justify-center">
            <img
              src="/assets/logo.jpg"
              alt="A to Z Agro Logo"
              className="w-24 h-24 rounded-2xl bg-white object-contain p-1.5 border-2 border-[#c6a34f]/70 shadow-md"
            />
          </div>
          <h1 className="mt-4 text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {copy.title}
          </h1>
          <p className="mt-2 text-sm text-[#d8e5dc] leading-relaxed">{copy.subtitle}</p>
        </div>

        {/* Action Body */}
        <div className="p-6 space-y-5">
          {isAlreadyInstalled ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#eef6f0] border border-[#b9dec3] p-4 flex items-start gap-3 text-sm text-[#143d27]">
                <CheckCircle2 className="w-5 h-5 text-[#1b6b3a] shrink-0 mt-0.5" />
                <p className="font-medium leading-relaxed">{copy.installedNotice}</p>
              </div>
              <Link
                to="/"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#143d27] hover:bg-[#0d2a1a] text-white font-bold text-sm tracking-wide py-3.5 px-5 border border-[#c6a34f]/60 shadow-sm transition"
              >
                <ExternalLink className="w-4 h-4 text-[#c6a34f]" />
                <span>{copy.openAppCta}</span>
              </Link>
            </div>
          ) : canInstall ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleInstallClick}
                disabled={installing}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-60 text-white font-bold text-sm tracking-wide py-3.5 px-5 border border-[#c6a34f]/60 shadow-sm transition cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#c6a34f]" />
                <span>{installing ? copy.installingCta : copy.installCta}</span>
              </button>
              <Link
                to="/"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-white hover:bg-[#f2f6f2] text-[#143d27] font-semibold text-sm tracking-wide py-3 px-5 border border-[#cfdcd0] transition"
              >
                <ExternalLink className="w-4 h-4 text-[#55695c]" />
                <span>{copy.openWebCta}</span>
              </Link>
            </div>
          ) : iosSafari ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#f5f8f5] border border-[#d6e2d7] p-4 space-y-2.5 text-left">
                <h2 className="text-sm font-bold text-[#0f2e1d]">{copy.iosTitle}</h2>
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#143d27]">
                  <Share className="w-4 h-4 text-[#8a6d28] shrink-0" />
                  <span>{copy.iosStep}</span>
                  <PlusSquare className="w-4 h-4 text-[#143d27] shrink-0" />
                </p>
                <p className="text-xs text-[#495b50] leading-relaxed">{copy.iosDetail}</p>
              </div>
              <Link
                to="/"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#143d27] hover:bg-[#0d2a1a] text-white font-bold text-sm tracking-wide py-3.5 px-5 border border-[#c6a34f]/60 shadow-sm transition"
              >
                <ExternalLink className="w-4 h-4 text-[#c6a34f]" />
                <span>{copy.openWebCta}</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {installOutcome === 'dismissed' ? (
                <div className="rounded-2xl bg-[#f8f9f8] border border-[#dce6dc] p-4 flex items-start gap-2.5 text-xs text-[#495b50] leading-relaxed">
                  <Info className="w-4 h-4 text-[#8a6d28] shrink-0 mt-0.5" />
                  <p>{copy.dismissedNotice}</p>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#f8f9f8] border border-[#dce6dc] p-4 space-y-1.5 text-left">
                  <div className="flex items-start gap-2">
                    <Info className="w-4 h-4 text-[#8a6d28] shrink-0 mt-0.5" />
                    <p className="text-xs font-semibold text-[#143d27]">{copy.unavailableTitle}</p>
                  </div>
                  <p className="text-xs text-[#495b50] leading-relaxed pl-6">
                    {copy.unavailableDetail}
                  </p>
                </div>
              )}
              <Link
                to="/"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#143d27] hover:bg-[#0d2a1a] text-white font-bold text-sm tracking-wide py-3.5 px-5 border border-[#c6a34f]/60 shadow-sm transition"
              >
                <ExternalLink className="w-4 h-4 text-[#c6a34f]" />
                <span>{copy.openWebCta}</span>
              </Link>
            </div>
          )}

          <p className="text-center text-[11px] text-[#6d8074]">
            A to Z Agro — Creating a Sustainable Agriculture World
          </p>
        </div>
      </div>
    </section>
  );
}
