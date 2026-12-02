import { Fragment } from 'react';

/** Render a translated string, turning **text** into <strong>text</strong> */
export function rich(text: string) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>
  );
}
