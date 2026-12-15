// The three-step wizard: Question → Reader → Cards. Each step is optional to
// change, so the step tabs can be used to jump anywhere. After a draw the
// wizard folds into a summary of the choices, with "Change" to reopen it.
//
// The form's data-state is "step" or "summary"; CSS and the buttons follow it.

const form = document.querySelector("#ask");
const steps = [...form.querySelectorAll(".step")];
const tabs = [...form.querySelectorAll("#wizard-steps button")];
const summary = form.querySelector("#summary");
const backButton = form.querySelector("#back");
const nextButton = form.querySelector("#next");
const changeButton = form.querySelector("#change");
const drawButton = form.querySelector("#draw");

let current = 0;
let drawLabels = { first: "Draw cards", again: "Draw again" };

const isLast = () => current === steps.length - 1;
const inSummary = () => form.dataset.state === "summary";

function render() {
  const folded = inSummary();
  steps.forEach((step, i) => (step.hidden = folded || i !== current));
  tabs.forEach((tab, i) => {
    tab.setAttribute("aria-current", !folded && i === current ? "step" : "false");
    tab.classList.toggle("is-done", folded || i < current);
  });
  summary.hidden = !folded;
  backButton.hidden = folded || current === 0;
  nextButton.hidden = folded || isLast();
  changeButton.hidden = !folded;
  drawButton.hidden = !folded && !isLast();
  drawButton.textContent = folded ? drawLabels.again : drawLabels.first;
}

/** Shows step `index` (0-based) and moves focus to its title. */
export function goTo(index, { focus = true } = {}) {
  form.dataset.state = "step";
  current = Math.max(0, Math.min(index, steps.length - 1));
  render();
  if (focus) steps[current].querySelector(".step-title").focus();
}

/**
 * Folds the wizard into a summary. `items` is [[label, value], …], e.g.
 * [["Question", "…"], ["Reader", "Gentle guide · OpenRouter"]].
 */
export function showSummary(items) {
  summary.replaceChildren(
    ...items.flatMap(([label, value]) => {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      return [dt, dd];
    })
  );
  form.dataset.state = "summary";
  render();
}

/** Sets the text of the draw button, e.g. for Shuffle & pick. */
export function setDrawLabels(labels) {
  drawLabels = labels;
  render();
}

backButton.onclick = () => goTo(current - 1);
nextButton.onclick = () => goTo(current + 1);
changeButton.onclick = () => goTo(0);
tabs.forEach((tab, i) => (tab.onclick = () => goTo(i)));

goTo(0, { focus: false });
