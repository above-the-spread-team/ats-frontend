import { cn } from "@/lib/utils";

/**
 * Header icons that move the way the theme toggle does: the picture changes with the state of
 * its button. The motion is CSS only (`.icon-globe` / `.icon-bell` in globals.css) and reads the
 * parent button: hover leans into the movement, `data-state="open"` completes it.
 */

/** Pole to pole along the right edge of the globe. CSS squeezes it sideways to its longitude. */
const MERIDIAN = "M12 3a9 9 0 0 1 0 18";

/** `spinning`: the new language is loading. */
export function GlobeIcon({
  spinning = false,
  className,
}: {
  spinning?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-spinning={spinning || undefined}
      className={cn("icon-globe h-5 w-5", className)}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path className="icon-globe-meridian" d={MERIDIAN} />
      <path className="icon-globe-meridian" d={MERIDIAN} />
      <path className="icon-globe-meridian" d={MERIDIAN} />
    </svg>
  );
}

/**
 * `filled`: there is something unread (an open menu fills it too).
 * `ringing`: swings once; `onRingEnd` tells the owner to set it back to false.
 */
export function BellIcon({
  filled = false,
  ringing = false,
  onRingEnd,
  className,
}: {
  filled?: boolean;
  ringing?: boolean;
  onRingEnd?: () => void;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-filled={filled || undefined}
      data-ringing={ringing || undefined}
      onAnimationEnd={(e) => {
        if (e.animationName === "bell-ring") onRingEnd?.();
      }}
      className={cn("icon-bell h-5 w-5", className)}
    >
      {/* Two groups because hover and ring both rotate: nested they add up, on one element the
          second would cancel the first */}
      <g className="icon-bell-lean">
        <g className="icon-bell-swing">
          <path
            className="icon-bell-body"
            d="M12 3.25a6 6 0 0 0-6 6v2.6c0 .9-.27 1.78-.78 2.52l-.9 1.32a1.2 1.2 0 0 0 1 1.86h13.36a1.2 1.2 0 0 0 1-1.86l-.9-1.32A4.5 4.5 0 0 1 18 11.85v-2.6a6 6 0 0 0-6-6Z"
          />
          <path className="icon-bell-clapper" d="M9.7 20.4a2.6 2.6 0 0 0 4.6 0" />
        </g>
      </g>
    </svg>
  );
}
