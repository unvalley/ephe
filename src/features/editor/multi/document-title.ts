// Leading Markdown syntax that says how a line is formatted rather than what it says:
// headings, list bullets, task boxes, ordered-list numbers and blockquote markers.
const MARKDOWN_LINE_PREFIX = /^\s*(?:#{1,6}(?:\s+|$)|[-*+](?:\s+|$)(?:\[[ xX]\]\s+)?|\d+[.)]\s+|>\s*)*/;

/**
 * The first line of a document that has words in it, without its Markdown prefix,
 * or null when the document is blank.
 */
export const getDocumentTitle = (content: string): string | null => {
  for (const line of content.split("\n")) {
    const text = line.replace(MARKDOWN_LINE_PREFIX, "").trim();
    if (text) return text;
  }
  return null;
};
