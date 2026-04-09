import { useState, useRef, useEffect, useCallback, cloneElement, isValidElement, ReactElement } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

interface HoverHelpProps {
  help: string;
  delay?: number;
  side?: "top" | "bottom" | "left" | "right";
  children: ReactElement;
  tooltipClassName?: string;
}

export default function HoverHelp({
  help,
  delay = 1500,
  side = "top",
  children,
  tooltipClassName,
}: HoverHelpProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const timer = useRef<number | null>(null);
  const wrapperRef = useRef<HTMLSpanElement>(null);

  const clear = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => () => clear(), []);

  const updatePosition = useCallback(() => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const gap = 8;
    let top = 0;
    let left = 0;

    switch (side) {
      case "top":
        top = rect.top - gap;
        left = rect.left + rect.width / 2;
        break;
      case "bottom":
        top = rect.bottom + gap;
        left = rect.left + rect.width / 2;
        break;
      case "left":
        top = rect.top + rect.height / 2;
        left = rect.left - gap;
        break;
      case "right":
        top = rect.top + rect.height / 2;
        left = rect.right + gap;
        break;
    }
    setPos({ top, left });
  }, [side]);

  const handleEnter = () => {
    clear();
    timer.current = window.setTimeout(() => {
      updatePosition();
      setOpen(true);
    }, delay);
  };

  const handleLeave = () => {
    clear();
    setOpen(false);
  };

  const handleFocus = () => {
    updatePosition();
    setOpen(true);
  };

  if (!isValidElement(children)) {
    return children;
  }

  const childProps = children.props as Record<string, unknown> | null;
  const childWithoutTitle = childProps && "title" in childProps
    ? cloneElement(children, { title: undefined } as Record<string, unknown>)
    : children;

  const transformOrigin: Record<string, string> = {
    top: "translate(-50%, -100%)",
    bottom: "translate(-50%, 0)",
    left: "translate(-100%, -50%)",
    right: "translate(0, -50%)",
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
      {open && pos && createPortal(
        <span
          role="tooltip"
          style={{
            position: "fixed",
            top: pos.top,
            left: pos.left,
            transform: transformOrigin[side],
            zIndex: 9999,
          }}
          className={cn(
            "w-56 rounded-lg border bg-popover p-2.5 text-xs leading-relaxed text-popover-foreground shadow-md pointer-events-none animate-fade-in",
            tooltipClassName
          )}
        >
          {help}
        </span>,
        document.body
      )}
    </span>
  );
}
