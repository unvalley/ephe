import { useAtomValue } from "jotai";
import { useEffect, useRef, useState } from "react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { activeDocumentIndexAtom, documentsAtom } from "../../../utils/atoms/multi-document";
import { getDocumentTitle } from "./document-title";
import { useMultiDocument } from "./multi-context";

const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(" ");

// How close to a side edge the pointer has to be for that side's button to appear.
const EDGE_ZONE_PX = 96;
// Keeps the buttons away from the top of the page and the footer row.
const VERTICAL_INSET_PX = 80;

type Direction = "previous" | "next";

type NavigationButtonProps = {
  direction: Direction;
  isVisible: boolean;
  number: number;
  title: string | null;
  onClick: () => void;
};

const NavigationButton = ({ direction, isVisible, number, title, onClick }: NavigationButtonProps) => {
  const isPrevious = direction === "previous";
  const Icon = isPrevious ? CaretLeftIcon : CaretRightIcon;

  return (
    // Centred in the edge zone, so the caption under the circle has room on both sides. Only the circle takes
    // the pointer: the margin beside it still belongs to the editor.
    <div
      className={cx(
        "pointer-events-none absolute top-1/2 z-50 flex w-24 -translate-y-1/2 justify-center transition-[opacity,translate] ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:translate-x-0 focus-within:opacity-100",
        isPrevious ? "left-0" : "right-0",
        isVisible
          ? "translate-x-0 opacity-100 duration-200"
          : cx("opacity-0 duration-150", isPrevious ? "-translate-x-1.5" : "translate-x-1.5"),
      )}
    >
      {/* A flat raised circle, no edge or shadow, as Cosmos draws its round buttons (DESIGN.md). */}
      <button
        type="button"
        aria-label={`${isPrevious ? "Previous" : "Next"} document: ${title ?? "Empty"}`}
        className={cx(
          "flex size-10 items-center justify-center rounded-full bg-raised text-ink transition-[background-color,scale] duration-150 ease-out hover:bg-raised-hover focus:pointer-events-auto focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-400 active:scale-[0.96] dark:bg-white/8 dark:text-neutral-50 dark:hover:bg-white/12",
          isVisible ? "pointer-events-auto" : "pointer-events-none",
        )}
        onClick={onClick}
      >
        <Icon className="size-4" weight="bold" />
      </button>

      {/* Where the button goes, as a caption under it, so a jump is never blind. */}
      <span
        aria-hidden="true"
        className="absolute top-full left-1/2 mt-2 flex max-w-22 -translate-x-1/2 items-baseline gap-1 text-[12px] leading-4 tracking-[-0.02em] whitespace-nowrap"
      >
        <span className="font-mono text-[10px] text-ink-subtle tabular-nums dark:text-night-subtle">{number}</span>
        <span className="min-w-0 truncate text-ink-muted dark:text-night-muted">{title ?? "Empty"}</span>
      </span>
    </div>
  );
};

export const DocumentNavigation = () => {
  const activeIndex = useAtomValue(activeDocumentIndexAtom);
  const documents = useAtomValue(documentsAtom);
  const [visibleSide, setVisibleSide] = useState<Direction | null>(null);
  const eventBoundaryRef = useRef<HTMLSpanElement>(null);
  const { navigateToDocument } = useMultiDocument();

  const previous = activeIndex > 0 ? documents[activeIndex - 1] : undefined;
  const next = activeIndex < documents.length - 1 ? documents[activeIndex + 1] : undefined;

  useEffect(() => {
    const eventBoundary = eventBoundaryRef.current?.parentElement;
    if (!eventBoundary) return;

    const handleMouseMove = (event: MouseEvent) => {
      const bounds = eventBoundary.getBoundingClientRect();
      const inVerticalRange =
        event.clientY > bounds.top + VERTICAL_INSET_PX && event.clientY < bounds.bottom - VERTICAL_INSET_PX;
      if (!inVerticalRange) return setVisibleSide(null);
      if (event.clientX < bounds.left + EDGE_ZONE_PX) return setVisibleSide("previous");
      if (event.clientX > bounds.right - EDGE_ZONE_PX) return setVisibleSide("next");
      setVisibleSide(null);
    };
    const handleMouseLeave = () => setVisibleSide(null);

    eventBoundary.addEventListener("mousemove", handleMouseMove);
    eventBoundary.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      eventBoundary.removeEventListener("mousemove", handleMouseMove);
      eventBoundary.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return (
    <>
      <span ref={eventBoundaryRef} className="hidden" aria-hidden="true" />
      {previous ? (
        <NavigationButton
          direction="previous"
          isVisible={visibleSide === "previous"}
          number={activeIndex}
          title={getDocumentTitle(previous.content)}
          onClick={() => navigateToDocument(activeIndex - 1)}
        />
      ) : null}
      {next ? (
        <NavigationButton
          direction="next"
          isVisible={visibleSide === "next"}
          number={activeIndex + 2}
          title={getDocumentTitle(next.content)}
          onClick={() => navigateToDocument(activeIndex + 1)}
        />
      ) : null}
    </>
  );
};
