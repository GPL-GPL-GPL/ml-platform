import { useState, useRef, useEffect, cloneElement, isValidElement, ReactElement } from "react";
import { cn } from "@/lib/utils";

interface HoverHelpProps {
  /** Plain-language explanation shown after the user hovers for `delay` ms. */
  help: string;
  /** Hover delay in milliseconds before the tooltip appears (default 1500ms). */
  delay?: number;
  /** Where to anchor the tooltip relative to the wrapped element. */
  side?: "top" | "bottom" | "left" | "right";
  /** Element being wrapped. Must be a single React element (a button, link, etc). */
  children: ReactElement;
  /** Optional className for the tooltip itself. */
  tooltipClassName?: string;
}

/**
 * Wrap any clickable / interactive element to give it a delayed hover tooltip
 * with a plain-language explanation. Designed to be applied liberally across
 * the UI so non-experts can discover what every button does without trial and
 * error. Default delay is 1.5s — long enough that incidental mouseovers don't
 * trigger it, short enough that intentional hovers do.
 *
 * Usage:
 *   <HoverHelp help="Starts a new training run from scratch.">
 *     <button onClick={launch}>Launch</button>
 *   </HoverHelp>
 *
 * The wrapped child must be a single element. We attach a span around it
 * (rather than cloning event handlers) so HoverHelp doesn't interfere with
 * the child's own onMouseEnter/onMouseLeave or focus handling.
 */
export default function HoverHelp({
  help,
  delay = 1500,
  side = "top",
  children,
  tooltipClassName,
}: HoverHelpProps) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);
  const wrapperRef = useRef<HTMLSpanElement>(null);

  const clear = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => () => clear(), []);

  const handleEnter = () => {
    clear();
    timer.current = window.setTimeout(() => setOpen(true), delay);
  };

  const handleLeave = () => {
    clear();
    setOpen(false);
  };

  const handleFocus = () => {
    // Keyboard users get the tooltip on focus, instantly — no delay needed
    // because the focus action is intentional.
    setOpen(true);
  };

  if (!isValidElement(children)) {
    return children;
  }

  // Strip the native browser title attribute from the wrapped child if present,
  // so we don't get a duplicate tooltip on top of ours.
  const childProps = children.props as Record<string, unknown> | null;
  const childWithoutTitle = childProps && "title" in childProps
    ? cloneElement(children, { title: undefined } as Record<string, unknown>)
    : children;

  const sideClasses: Record<string, string> = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  return (
    <span
      ref={wrapperRef}
      className="relative inline-flex"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleFocus}
      onBlur={handleLeave}
    >
      {childWithoutTitle}
      {open && (
        <span
          role="tooltip"
          className={cn(
            "absolute z-[60] w-60 rounded-md border bg-popover p-2.5 text-xs leading-relaxed text-popover-foreground shadow-lg pointer-events-none",
            sideClasses[side],
            tooltipClassName
          )}
        >
          {help}
        </span>
      )}
    </span>
  );
}
