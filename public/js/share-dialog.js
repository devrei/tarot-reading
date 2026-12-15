// The share dialog: copy the link, post it to a social site, or use the
// device's own share menu where the browser offers one (most phones).
//
// Social sites are plain links to each site's public share address, so no
// third-party script is loaded and nothing is sent until the user clicks.

const dialog = document.querySelector("#share-dialog");
const linkInput = dialog.querySelector("#share-link");
const copyButton = dialog.querySelector("#share-copy");
const sitesList = dialog.querySelector("#share-sites");
const deviceButton = dialog.querySelector("#share-device");

let current = { url: "", text: "" };

const enc = encodeURIComponent;
const SITES = [
  ["X", ({ url, text }) => `https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`],
  ["Bluesky", ({ url, text }) => `https://bsky.app/intent/compose?text=${enc(`${text} ${url}`)}`],
  ["Facebook", ({ url }) => `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`],
  ["LinkedIn", ({ url }) => `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`],
  ["Reddit", ({ url, text }) => `https://www.reddit.com/submit?url=${enc(url)}&title=${enc(text)}`],
  ["WhatsApp", ({ url, text }) => `https://wa.me/?text=${enc(`${text} ${url}`)}`],
  ["Email", ({ url, text }) => `mailto:?subject=${enc("A tarot spread for you")}&body=${enc(`${text}\n\n${url}`)}`],
];

/** Opens the dialog for a link and its one-line description. */
export function openShareDialog(url, text) {
  current = { url, text };
  linkInput.value = url;
  copyButton.textContent = "Copy link";
  sitesList.replaceChildren(
    ...SITES.map(([name, build]) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = build(current);
      link.textContent = name;
      if (!link.href.startsWith("mailto:")) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      item.append(link);
      return item;
    })
  );
  deviceButton.hidden = !navigator.share;
  dialog.showModal();
}

copyButton.onclick = async () => {
  try {
    await navigator.clipboard.writeText(current.url);
    copyButton.textContent = "Copied";
  } catch {
    // Clipboard blocked (e.g. not a secure page): select it for manual copy.
    linkInput.select();
    copyButton.textContent = "Press ⌘C / Ctrl+C";
  }
};

deviceButton.onclick = async () => {
  try {
    await navigator.share({ title: "Tarot Reading", text: current.text, url: current.url });
    dialog.close();
  } catch {
    // Cancelled by the user, or not allowed: leave the dialog open.
  }
};

dialog.querySelector("#share-close").onclick = () => dialog.close();
// Clicking the dim backdrop closes the dialog too.
dialog.onclick = (event) => {
  if (event.target === dialog) dialog.close();
};
