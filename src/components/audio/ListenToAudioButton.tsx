'use client';

import { useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AudioPlayer } from './AudioPlayer';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { useLocale } from '@/lib/i18n/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ListenToAudioButtonProps {
  audioUrl?: string | null;
  siteId: string;
  siteName: string;
  className?: string;
}

export function ListenToAudioButton({
  audioUrl,
  siteId,
  siteName,
  className = '',
}: ListenToAudioButtonProps) {
  const accent = !!useTenantOptional();
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useLocale();

  const hasAudio = !!audioUrl;

  return (
    <>
      <Button
        onClick={() => hasAudio && setIsOpen(true)}
        className={`w-full font-semibold ${accent ? 'bg-secondary text-secondary-foreground hover:bg-secondary/80' : 'bg-primary hover:bg-primary/80 text-primary-foreground'} ${className}`}
        size="lg"
        disabled={!hasAudio}
      >
        <Volume2 className="w-5 h-5 mr-2" />
        <span>{hasAudio ? t('Listen to Audio') : t('Audio Coming Soon')}</span>
      </Button>

      {hasAudio && (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Volume2 className="w-5 h-5" />
                {t('Audio Guide')}
              </DialogTitle>
            </DialogHeader>
            <AudioPlayer
              audioUrl={audioUrl}
              siteId={siteId}
              siteName={siteName}
              autoPlay
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
