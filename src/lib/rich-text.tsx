import { Fragment, type ReactNode } from 'react';

/**
 * Stop descriptions are plain text with one bit of markup: *asterisks* around
 * a title (an exhibit, a book, a film) show it in italics on the stop's page.
 */
const ITALIC = /\*([^*\n]+)\*/g;

/** The text without the markup: for previews, pop-ups, search snippets and narration */
export function plainText(text: string): string;
export function plainText(text: string | null | undefined): string | null | undefined;
export function plainText(text: string | null | undefined) {
  return typeof text === 'string' ? text.replace(ITALIC, '$1') : text;
}

/** The text with *titles* in italics */
export function RichText({ text }: { text: string }): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  const re = new RegExp(ITALIC.source, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(<em key={m.index}>{m[1]}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</>;
}
