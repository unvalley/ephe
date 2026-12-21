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
    <div
      className={cx(
        "group absolute top-1/2 z-50 -translate-y-1/2 transition-[opacity,translate] ease-out focus-within:pointer-events-auto focus-within:translate-x-0 focus-within:opacity-100",
        isPrevious ? "left-4" : "right-4",
        isVisible
          ? "translate-x-0 opacity-100 duration-200"
          : cx("pointer-events-none opacity-0 duration-150", isPrevious ? "-translate-x-2" : "translate-x-2"),
      )}
    >
      <button
        type="button"
        aria-label={`${isPrevious ? "Previous" : "Next"} document: ${title ?? "Empty"}`}
        className="flex size-10 items-center justify-center rounded-full bg-white/90 text-neutral-500 shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.12)] backdrop-blur-xl transition-[background-color,color,scale] duration-150 ease-out hover:bg-white hover:text-neutral-950 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-400 active:scale-[0.96] dark:bg-neutral-900/90 dark:text-neutral-400 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_2px_8px_-2px_rgba(0,0,0,0.5)] dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
        onClick={onClick}
      >
        <Icon className="size-4" weight="bold" />
      </button>

      {/* Where the button goes, so a jump is never blind. */}
      <span
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute top-1/2 flex max-w-48 -translate-y-1/2 items-baseline gap-1.5 rounded-md bg-white px-2 py-1 text-[12px] leading-4 whitespace-nowrap text-neutral-700 opacity-0 shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_4px_6px_-1px_rgba(0,0,0,0.1)] transition-opacity duration-150 ease-out group-focus-within:opacity-100 group-hover:opacity-100 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_4px_6px_-1px_rgba(0,0,0,0.3)]",
          isPrevious ? "left-full ml-2" : "right-full mr-2",
        )}
      >
        <span className="text-neutral-400 tabular-nums dark:text-neutral-500">{number}</span>
        <span className="min-w-0 truncate">{title ?? "Empty"}</span>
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
