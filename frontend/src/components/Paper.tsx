import { cx } from "./ui";

/* Small "postal" pieces of the Paper & Post look. All decorative unless they carry the only copy of a label. */

/** Round, tilted postmark, e.g. ["Anonymous", "tbh"]. Decorative: hidden from screen readers. */
export function Postmark({ lines, className }: { lines: string[]; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex size-24 shrink-0 -rotate-12 flex-col items-center justify-center gap-0.5 rounded-full border-2 border-accent text-center text-[10px] font-semibold tracking-[0.15em] text-accent uppercase",
        className,
      )}
    >
      {lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </span>
  );
}

/** Perforated postage stamp with the wordmark. Decorative. */
export function Stamp({ caption, className }: { caption: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex h-22 w-19 shrink-0 flex-col items-center justify-center border-2 border-dashed border-accent text-accent",
        className,
      )}
    >
      <span className="font-display text-2xl font-semibold italic" dir="ltr">
        tbh
      </span>
      <span className="text-[9px] tracking-[0.15em] uppercase">{caption}</span>
    </span>
  );
}

/** Inline rubber-stamp label, e.g. "Anonymous". Readable text, so screen readers get it. */
export function StampLabel({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center border-[1.5px] border-dashed px-2 py-0.5 text-[11px] font-semibold tracking-[0.12em] uppercase",
        muted ? "border-fg/30 text-muted" : "border-accent text-accent",
      )}
    >
      {children}
    </span>
  );
}
