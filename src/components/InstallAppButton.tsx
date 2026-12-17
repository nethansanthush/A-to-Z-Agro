import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getCanInstallPwa, subscribePwaInstall, triggerPwaInstall } from '../lib/pwa';

interface InstallAppButtonProps {
  variant?: 'utility' | 'drawer';
  onInstalled?: () => void;
}

export function InstallAppButton({ variant = 'utility', onInstalled }: InstallAppButtonProps) {
  const { lang } = useApp();
  const [canInstall, setCanInstall] = useState<boolean>(() => getCanInstallPwa());

  useEffect(() => {
    return subscribePwaInstall(setCanInstall);
  }, []);

  if (!canInstall) return null;

  const label =
    lang === 'si' ? 'ඇප් ස්ථාපනය' : lang === 'ta' ? 'செயலி நிறுவு' : 'Install App';

  async function handleClick() {
    const outcome = await triggerPwaInstall();
    if (outcome === 'accepted') {
      onInstalled?.();
    }
  }

  if (variant === 'drawer') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="w-full inline-flex items-center justify-center gap-1.5 border border-[#c6a34f] bg-[#f8faf7] text-[#143d27] font-semibold py-2 rounded-xl text-sm hover:bg-[#eef4ee] transition"
      >
        <Download className="w-4 h-4 text-[#8a6d28] shrink-0" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#143d27] border border-[#c6a34f]/70 text-[#f3e6be] hover:bg-[#1b4f33] text-xs font-medium transition whitespace-nowrap"
    >
      <Download className="w-3 h-3 text-[#c6a34f] shrink-0" />
      <span>{label}</span>
    </button>
  );
}
