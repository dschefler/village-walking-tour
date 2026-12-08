/** A paragraph, or a bulleted list when it's an array */
export type TermsBlock = string | string[];

export interface TermsGateText { heading: string; paragraphs: string[]; checkbox: string; button: string }

export interface TourTerms {
  /** Raising this asks every visitor to accept again */
  version: string;
  /** Shown as "Effective …" when set */
  effective: string | null;
  title: string;
  /** The click-through screen shown before any tour content */
  gate: TermsGateText;
  /** The client's own translations of the acceptance screen, by locale */
  gateTranslations?: { es?: TermsGateText };
  summary: { heading: string; note: string; items: [string, string][] };
  notice: string;
  sections: { heading: string; blocks: TermsBlock[] }[];
}
