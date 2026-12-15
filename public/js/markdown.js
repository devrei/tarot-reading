// Shows the model's answer as simple formatted text.
//
// Safe by construction: the text is HTML-escaped first, then only a few
// patterns are turned into tags — paragraphs, **bold**, *italic*, headings,
// bullet lists and horizontal rules. Nothing the model writes can become a
// link, an image or a script.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

function inline(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
}

const isBullet = (line) => /^\s*[-*•]\s/.test(line);

/** Converts model text to HTML. Blocks are separated by blank lines. */
export function renderMarkdown(text) {
  return escapeHtml(text)
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const b = block.trim();
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(b)) return "<hr>";
      if (/^#{1,6}\s/.test(b)) return `<h3>${inline(b.replace(/^#+\s*/, ""))}</h3>`;
      const lines = b.split("\n");
      if (lines.every(isBullet)) {
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*•]\s/, ""))}</li>`).join("")}</ul>`;
      }
      return `<p>${inline(b).replace(/\s*\n\s*/g, "<br>")}</p>`;
    })
    .join("");
}
