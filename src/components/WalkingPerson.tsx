/* eslint-disable @next/next/no-img-element -- animated GIF; next/image would freeze or re-encode it */

/**
 * The same walking stick figure as the Create Your Tour "Start Walking" GIF
 * (Tenor 19530863, self-hosted and cropped in public/). It's black on white,
 * so invert + screen blend turns it into a white figure on whatever color is
 * behind it. "Stop animations" and prefers-reduced-motion swap in a still frame.
 */
/** `dark` keeps it black (multiply blend), for light buttons. `transparent` is a
 *  white figure with a real transparent background, for photos (the blend
 *  trick leaves a black box where there's no solid color behind it). */
export function WalkingPerson({ className, dark, transparent }: { className?: string; dark?: boolean; transparent?: boolean }) {
  if (transparent) {
    return (
      <>
        <style>{`
          html.a11y-no-motion .walking-person-white { content: url(/walking-man-white-still.png); }
          @media (prefers-reduced-motion: reduce) { .walking-person-white { content: url(/walking-man-white-still.png); } }
        `}</style>
        <img
          src="/walking-man-white.webp"
          alt=""
          aria-hidden="true"
          width={92}
          height={154}
          className={`walking-person-white ${className ?? ''}`}
        />
      </>
    );
  }
  return (
    <>
      <style>{`
        html.a11y-no-motion .walking-person { content: url(/walking-man-still.png); }
        @media (prefers-reduced-motion: reduce) { .walking-person { content: url(/walking-man-still.png); } }
      `}</style>
      <img
        src="/walking-man.gif"
        alt=""
        aria-hidden="true"
        width={92}
        height={154}
        className={`walking-person ${dark ? 'mix-blend-multiply' : 'invert mix-blend-screen'} ${className ?? ''}`}
      />
    </>
  );
}
