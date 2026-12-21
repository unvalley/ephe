import { useAtom } from "jotai";
import { activeDocumentIndexAtom, documentsAtom } from "../../../utils/atoms/multi-document";
import { CodeMirrorEditor } from "../codemirror/codemirror-editor";
import { useRef, useEffect, useImperativeHandle, useCallback, useState } from "react";
import { DocumentNavigation } from "./document-navigation";
import { MultiDocumentProvider } from "./multi-context";
import type { SingleEditorRef, MultiEditorRef } from "../editor-ref";
import { AnimatePresence, m, useReducedMotion, type Variants } from "motion/react";

// How far a page travels as it slides out and the next one slides in.
const PAGE_SHIFT_PX = 24;

// The outgoing page leaves quickly so the incoming one is not kept waiting; the
// incoming page decelerates into place.
const pageVariants: Variants = {
  enter: ({ direction, shift }: PageTransition) => ({ opacity: 0, x: direction * shift }),
  center: { opacity: 1, x: 0, transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] } },
  exit: ({ direction, shift }: PageTransition) => ({
    opacity: 0,
    x: direction * -shift,
    transition: { duration: 0.12, ease: [0.4, 0, 1, 1] },
  }),
};

type PageTransition = { direction: 1 | -1; shift: number };

type MultiDocumentEditorProps = {
  ref?: React.Ref<MultiEditorRef>;
  transitionsEnabled?: boolean;
  navigationEnabled?: boolean;
};

export const MultiDocumentEditor = ({
  ref,
  transitionsEnabled = true,
  navigationEnabled = true,
}: MultiDocumentEditorProps) => {
  const [activeIndex, setActiveIndex] = useAtom(activeDocumentIndexAtom);
  const [documents, setDocuments] = useAtom(documentsAtom);
  const editorRef = useRef<SingleEditorRef | null>(null);
  const reduceMotion = useReducedMotion();

  // Which way the last move went, so the page slides the same way as the arrow pointed
  const [previousIndex, setPreviousIndex] = useState(activeIndex);
  const [direction, setDirection] = useState<1 | -1>(1);
  if (previousIndex !== activeIndex) {
    setPreviousIndex(activeIndex);
    setDirection(activeIndex > previousIndex ? 1 : -1);
  }
  const pageTransition: PageTransition = { direction, shift: reduceMotion ? 0 : PAGE_SHIFT_PX };

  // Save document content immediately when user types
  const saveDocument = useCallback(
    (content: string) => {
      setDocuments((prev) => {
        const updated = [...prev];
        updated[activeIndex] = {
          ...updated[activeIndex],
          content,
          lastModified: Date.now(),
        };
        return updated;
      });
    },
    [activeIndex, setDocuments],
  );

  const navigateToDocument = useCallback(
    (newIndex: number) => {
      if (newIndex < 0 || newIndex >= documents.length || newIndex === activeIndex) return;

      // Save current document content before switching
      const currentEditor = editorRef.current;
      if (currentEditor?.view) {
        const currentContent = currentEditor.view.state.doc.toString();
        setDocuments((prev) => {
          const updated = [...prev];
          updated[activeIndex] = {
            ...updated[activeIndex],
            content: currentContent,
            lastModified: Date.now(),
          };
          return updated;
        });
      }

      setActiveIndex(newIndex);
    },
    [activeIndex, documents.length, setDocuments],
  );

  useImperativeHandle(
    ref,
    () => ({
      get view() {
        return editorRef.current?.view || null;
      },
      getCurrentContent: () => {
        return editorRef.current?.getCurrentContent() ?? documents[activeIndex]?.content ?? "";
      },
      setContent: (content: string) => {
        // Update document in state
        setDocuments((prev) => {
          const updated = [...prev];
          updated[activeIndex] = {
            ...updated[activeIndex],
            content,
            lastModified: Date.now(),
          };
          return updated;
        });

        // Update editor view
        editorRef.current?.setContent(content);
      },
      navigateToDocument,
    }),
    [navigateToDocument, documents, activeIndex, setDocuments],
  );

  // Reset scroll position immediately when document changes
  useEffect(() => {
    const view = editorRef.current?.view;
    if (view) {
      // Force immediate scroll to top
      view.scrollDOM.scrollTop = 0;
      view.scrollDOM.scrollLeft = 0;

      // Set cursor to beginning and focus
      view.dispatch({
        selection: { anchor: 0, head: 0 },
      });
      view.focus();
    }
  }, [activeIndex]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <AnimatePresence mode={transitionsEnabled ? "wait" : "sync"} custom={pageTransition} initial={false}>
        <m.div
          key={documents[activeIndex].id}
          className="h-full w-full"
          custom={pageTransition}
          variants={pageVariants}
          initial={transitionsEnabled ? "enter" : false}
          animate="center"
          exit={transitionsEnabled ? "exit" : undefined}
        >
          <CodeMirrorEditor
            ref={editorRef}
            initialContent={documents[activeIndex].content}
            documentId={documents[activeIndex].id}
            onChange={saveDocument}
          />
        </m.div>
      </AnimatePresence>

      {navigationEnabled && (
        <MultiDocumentProvider navigateToDocument={navigateToDocument}>
          <DocumentNavigation />
        </MultiDocumentProvider>
      )}
    </div>
  );
};
