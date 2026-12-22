import {
  type EditorView,
  Decoration,
  type DecorationSet,
  ViewPlugin,
  type ViewUpdate,
  hoverTooltip,
} from "@codemirror/view";
import { RangeSetBuilder } from "@codemirror/state";
import { getModifierKeyName, isLinkActivationModifier } from "../../../utils/platform";

const MARKDOWN_LINK_REGEX = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]()]+/g;

const urlDecoration = Decoration.mark({
  attributes: {
    style: "text-decoration: underline; text-underline-offset: 2px;",
  },
});

type Link = { url: string; from: number; to: number };

const matchLinks = (text: string, regex: RegExp, urlGroup: number): Link[] =>
  Array.from(text.matchAll(regex), (match) => ({
    url: match[urlGroup],
    from: match.index,
    to: match.index + match[0].length,
  }));

/** The links in one line of text, by position. A bare URL inside a Markdown link belongs to that link. */
const findLinks = (text: string): Link[] => {
  const markdownLinks = matchLinks(text, MARKDOWN_LINK_REGEX, 2);
  const bareUrls = matchLinks(text, URL_REGEX, 0).filter(
    (url) => !markdownLinks.some((link) => url.from < link.to && url.to > link.from),
  );
  return [...markdownLinks, ...bareUrls].sort((a, b) => a.from - b.from);
};

const createUrlDecorations = (view: EditorView): DecorationSet => {
  const builder = new RangeSetBuilder<Decoration>();
  const doc = view.state.doc;

  for (let i = 1; i <= doc.lines; i++) {
    const { from: lineStart, text } = doc.line(i);
    for (const { from, to } of findLinks(text)) {
      builder.add(lineStart + from, lineStart + to, urlDecoration);
    }
  }

  return builder.finish();
};

const findUrlAtPos = (view: EditorView, pos: number): Link | null => {
  const { from: lineFrom, text } = view.state.doc.lineAt(pos);
  const offset = pos - lineFrom;
  const link = findLinks(text).find(({ from, to }) => offset >= from && offset < to);
  return link ? { url: link.url, from: lineFrom + link.from, to: lineFrom + link.to } : null;
};

// Create tooltip DOM node once
const tooltipDom = document.createElement("div");
tooltipDom.textContent = `${getModifierKeyName()}+Click to open link`;

export const urlHoverTooltip = hoverTooltip((view, pos) => {
  const urlInfo = findUrlAtPos(view, pos);
  if (!urlInfo) return null;

  return {
    pos: urlInfo.from,
    end: urlInfo.to,
    above: true,
    create: () => ({ dom: tooltipDom }),
  };
});

export const urlClickPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = createUrlDecorations(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged) {
        this.decorations = createUrlDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
    eventHandlers: {
      mousedown: (event, view) => {
        if (!isLinkActivationModifier(event)) return false;

        const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (pos == null) return false;

        const urlInfo = findUrlAtPos(view, pos);
        if (!urlInfo) return false;

        window.open(urlInfo.url, "_blank", "noopener,noreferrer")?.focus();
        event.preventDefault();
        return true;
      },
    },
  },
);
