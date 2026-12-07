'use client';

import { Smartphone } from 'lucide-react';
import { useLocale } from '@/lib/i18n/client';
import { OPEN_INSTALL_EVENT } from './InstallChoice';

/** Reopens the "two ways to use" card (home page, phone menu) */
export function OpenInstallButton({ className, onClick }: { className?: string; onClick?: () => void }) {
  const { t } = useLocale();
  return (
    <button
      type="button"
      className={className}
      onClick={() => { onClick?.(); window.dispatchEvent(new Event(OPEN_INSTALL_EVENT)); }}
    >
      <Smartphone className="w-5 h-5" aria-hidden="true" />
      <span>{t('Add to Home Screen')}</span>
    </button>
  );
}
