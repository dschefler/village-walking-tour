import { ExternalLink } from 'lucide-react';
/** Translator for the two button lines; English as-is when none is passed */
type Translate = (text: string) => string;

/** "example.com" from a stored URL, for the button's second line */
function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Link to a stop's own website. It opens in a new window (in the installed
 * app, a browser sheet with a Done/close button), so the walking tour stays
 * exactly where the visitor left it.
 */
export function WebsiteLink({ url, t = (text) => text }: { url: string; t?: Translate }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-left transition-colors hover:bg-primary/10"
    >
      <ExternalLink className="w-5 h-5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-primary group-hover:underline">{t('Visit website for more information')}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {displayHost(url)} · {t('opens in a new window, close it to return to the tour')}
        </span>
      </span>
    </a>
  );
}
