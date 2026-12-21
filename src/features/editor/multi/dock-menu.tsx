import { useAtom, useAtomValue } from "jotai";
import { m, type Transition, useReducedMotion } from "motion/react";
import { type FocusEvent, type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from "react";
import { activeDocumentIndexAtom, documentsAtom } from "../../../utils/atoms/multi-document";
import { footerSurfaceClassName } from "../../../utils/components/footer";
import { currentFontValueAtom } from "../../../utils/hooks/use-font";
import { getDocumentTitle } from "./document-title";

const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(" ");

// Grace period after the pointer leaves, so a diagonal move from the dots up to a
// card does not shut the hand on the way.
const CLOSE_DELAY_MS = 120;

// Enough lines to fill a card at the miniature's line height.
const PREVIEW_LINE_COUNT = 16;

// The hand of cards. Each card turns about its bottom edge, and the outer ones sit
// lower, so the bottoms follow one arc the way cards held in a hand do.
const FAN = {
  spreadPx: 80, // centre to centre; a 104px card overlaps its neighbour by 24px
  tiltDeg: 3, // per step from the centre
  arcPx: 3.5, // drop per step², so the outer cards fall away faster than the inner
  liftPx: 14, // how far the card under the pointer rises out of the hand
  liftScale: 1.04,
  dropGapPx: 12, // how far each side moves apart to show where a dragged card lands
} as const;

const FAN_SPRING: Transition = { type: "spring", stiffness: 380, damping: 30, mass: 0.8 };

type CardPose = { x: number; y: number; rotate: number; scale: number; opacity: number };

const cardPose = ({
  offset,
  isOpen,
  isLifted,
  dropShift,
  reduceMotion,
}: {
  offset: number;
  isOpen: boolean;
  isLifted: boolean;
  dropShift: number;
  reduceMotion: boolean;
}): CardPose => {
  const open: CardPose = {
    x: offset * FAN.spreadPx + dropShift,
    y: offset * offset * FAN.arcPx - (isLifted ? FAN.liftPx : 0),
    rotate: offset * FAN.tiltDeg * (isLifted ? 0.5 : 1),
    scale: isLifted ? FAN.liftScale : 1,
    opacity: 1,
  };
  if (isOpen) return open;
  if (reduceMotion) return { ...open, opacity: 0 };
  // Folded away: gathered over the dots, small and sunk toward them
  return { x: offset * 16, y: 40, rotate: 0, scale: 0.6, opacity: 0 };
};

const keepEditorFocus = (event: MouseEvent<HTMLElement>) => {
  if (event.button === 0) event.preventDefault();
};

const moveItem = <T,>(items: readonly T[], from: number, to: number): T[] => {
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};

// Where the item at `index` ends up once the item at `from` is moved to `to`.
const indexAfterMove = (index: number, from: number, to: number): number => {
  if (index === from) return to;
  if (from < to && index > from && index <= to) return index - 1;
  if (from > to && index < from && index >= to) return index + 1;
  return index;
};

type DragState = { from: number; over: number | null };

// How far a card moves aside while another is dragged over the hand: the cards on
// either side of the landing slot part to open a gap there.
const dropShiftFor = (index: number, drag: DragState | null): number => {
  if (!drag || drag.over === null || drag.over === drag.from) return 0;
  // A card moved right lands after its target, one moved left lands before it.
  const lastBeforeGap = drag.from < drag.over ? drag.over : drag.over - 1;
  return index <= lastBeforeGap ? -FAN.dropGapPx : FAN.dropGapPx;
};

type DocumentDockProps = {
  onNavigate: (index: number) => void;
};

export const DocumentDock = ({ onNavigate }: DocumentDockProps) => {
  const [activeIndex, setActiveIndex] = useAtom(activeDocumentIndexAtom);
  const [documents, setDocuments] = useAtom(documentsAtom);
  const fontFamily = useAtomValue(currentFontValueAtom);
  const reduceMotion = useReducedMotion() ?? false;

  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const dockRef = useRef<HTMLDivElement>(null);
  const dotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), []);

  const isOpen = !isDismissed && (isHovered || hasFocus || drag !== null);
  const titles = documents.map((doc) => getDocumentTitle(doc.content));
  const centre = (documents.length - 1) / 2;
  // Roving tabindex: the dots are one stop in the tab order, arrow keys move within them.
  const tabStopIndex = focusIndex ?? activeIndex;

  const handleMouseEnter = () => {
    window.clearTimeout(closeTimerRef.current);
    setIsHovered(true);
    setIsDismissed(false);
  };

  const handleMouseLeave = () => {
    if (drag) return;
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setIsHovered(false);
      setHighlightedIndex(null);
    }, CLOSE_DELAY_MS);
  };

  const handleDotsBlur = (event: FocusEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setHasFocus(false);
    setFocusIndex(null);
    setHighlightedIndex(null);
  };

  const handleDotsKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      setIsDismissed(true);
      return;
    }
    const current = focusIndex ?? activeIndex;
    const last = documents.length - 1;
    const next =
      event.key === "ArrowLeft"
        ? Math.max(0, current - 1)
        : event.key === "ArrowRight"
          ? Math.min(last, current + 1)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    dotRefs.current[next]?.focus();
  };

  const reorder = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= documents.length || to >= documents.length) return;
    setDocuments((prev) => moveItem(prev, from, to));
    setActiveIndex((current) => indexAfterMove(current, from, to));
  };

  const endDrag = () => {
    setDrag(null);
    setIsHovered(dockRef.current?.matches(":hover") ?? false);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover only opens the previews; the dots below carry the keyboard path
    <div ref={dockRef} className="relative" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      {/* The hand. Its box spans the whole fan and the gap down to the dots, so the pointer never leaves the dock on the way up. */}
      <div
        aria-hidden="true"
        className={cx(
          "absolute bottom-full left-1/2 h-[200px] w-[512px] -translate-x-1/2",
          !isOpen && "pointer-events-none",
        )}
      >
        {documents.map((doc, index) => {
          const offset = index - centre;
          const isActive = index === activeIndex;
          const isDragged = drag?.from === index;
          const isLifted = isOpen && !drag && index === highlightedIndex;
          const pose = cardPose({
            offset,
            isOpen,
            isLifted,
            dropShift: dropShiftFor(index, drag),
            reduceMotion,
          });

          return (
            <m.div
              key={doc.id}
              className="absolute bottom-6 left-1/2 -ml-[52px] h-[136px] w-[104px] origin-bottom"
              style={{ zIndex: isLifted ? documents.length + 1 : index + 1 }}
              initial={false}
              animate={{ ...pose, opacity: isDragged ? 0.4 : pose.opacity }}
              transition={{
                default: reduceMotion ? { duration: 0 } : FAN_SPRING,
                // Open from the centre outward; fold away all at once
                delay: isOpen && !drag ? Math.abs(offset) * 0.025 : 0,
                opacity: { duration: isOpen ? 0.16 : 0.1, ease: "easeOut" },
              }}
            >
              <button
                type="button"
                tabIndex={-1}
                draggable
                className={cx(
                  "bg-paper relative block size-full cursor-pointer overflow-hidden rounded-lg text-left transition-shadow duration-200 ease-out focus:outline-none",
                  // The open page gets a quiet grey edge rather than a black one; lifting adds depth either way
                  isActive
                    ? isLifted
                      ? "shadow-[0_0_0_1.5px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.06),0_18px_36px_-10px_rgba(0,0,0,0.32)] dark:shadow-[0_0_0_1.5px_rgba(255,255,255,0.4),0_18px_36px_-10px_rgba(0,0,0,0.85)]"
                      : "shadow-[0_0_0_1.5px_rgba(0,0,0,0.28),0_1px_2px_rgba(0,0,0,0.05),0_8px_24px_-8px_rgba(0,0,0,0.2)] dark:shadow-[0_0_0_1.5px_rgba(255,255,255,0.4),0_8px_24px_-8px_rgba(0,0,0,0.75)]"
                    : isLifted
                      ? "shadow-[0_0_0_1px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,0,0,0.06),0_18px_36px_-10px_rgba(0,0,0,0.32)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.16),0_18px_36px_-10px_rgba(0,0,0,0.85)]"
                      : "shadow-[0_0_0_1px_rgba(0,0,0,0.07),0_1px_2px_rgba(0,0,0,0.05),0_8px_24px_-8px_rgba(0,0,0,0.2)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.09),0_8px_24px_-8px_rgba(0,0,0,0.75)]",
                )}
                onClick={() => onNavigate(index)}
                onMouseEnter={() => setHighlightedIndex(index)}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", `${index}`);
                  setDrag({ from: index, over: null });
                }}
                onDragOver={(event) => {
                  if (!drag) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  if (drag.over !== index) setDrag({ from: drag.from, over: index });
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (drag) reorder(drag.from, index);
                  endDrag();
                }}
                onDragEnd={endDrag}
              >
                {/* A half-scale miniature of the page: laid out at 12px, drawn at 6px. */}
                <span
                  className="absolute top-0 left-0 block w-[200%] origin-top-left scale-50 px-6 py-5 text-[12px] leading-5 break-words whitespace-pre-wrap text-neutral-600 dark:text-neutral-300"
                  style={{ fontFamily }}
                >
                  {doc.content.split("\n").slice(0, PREVIEW_LINE_COUNT).join("\n")}
                </span>
                {/* The label sits on the card itself; the page's lines fade out beneath it. */}
                <span className="absolute inset-x-0 bottom-0 flex items-baseline gap-1 bg-linear-to-t from-white from-55% to-white/0 px-2.5 pt-5 pb-2 text-[11px] leading-4 dark:from-[#0d1117] dark:to-[#0d1117]/0">
                  <span className="text-neutral-400 tabular-nums dark:text-neutral-500">{index + 1}</span>
                  <span
                    className={cx(
                      "min-w-0 truncate",
                      isActive ? "text-neutral-950 dark:text-neutral-50" : "text-neutral-500 dark:text-neutral-400",
                    )}
                  >
                    {titles[index] ?? "Empty"}
                  </span>
                </span>
              </button>
            </m.div>
          );
        })}
      </div>

      <nav
        aria-label="Documents"
        className={cx(footerSurfaceClassName, "px-[5px]")}
        onKeyDown={handleDotsKeyDown}
        onBlur={handleDotsBlur}
      >
        {documents.map((doc, index) => {
          const isActive = index === activeIndex;
          const isHighlighted = index === highlightedIndex;

          return (
            <button
              key={doc.id}
              ref={(element) => {
                dotRefs.current[index] = element;
              }}
              type="button"
              tabIndex={index === tabStopIndex ? 0 : -1}
              aria-label={`Document ${index + 1}: ${titles[index] ?? "Empty"}`}
              aria-current={isActive ? "page" : undefined}
              className="group flex h-9 items-center px-[5px] focus:outline-none"
              onMouseDown={keepEditorFocus}
              onMouseEnter={() => setHighlightedIndex(index)}
              onFocus={() => {
                setHasFocus(true);
                setIsDismissed(false);
                setFocusIndex(index);
                setHighlightedIndex(index);
              }}
              onClick={() => onNavigate(index)}
            >
              <span
                className={cx(
                  "block h-1.5 rounded-full transition-[width,background-color] duration-200 ease-out group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-neutral-400",
                  isActive
                    ? "w-4 bg-neutral-900 dark:bg-neutral-100"
                    : cx(
                        "w-1.5",
                        isHighlighted ? "bg-neutral-500 dark:bg-neutral-400" : "bg-neutral-300 dark:bg-neutral-700",
                      ),
                )}
              />
            </button>
          );
        })}
      </nav>
    </div>
  );
};
