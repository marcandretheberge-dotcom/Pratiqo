// Runs in the standalone voyages (public/voyages/*/index.html) before they read a lesson.
// Same rules and same question as components/yo/LearningOwner.tsx. After a change here or in
// learningOwner.ts: node scripts/build-learning-owner.mjs
import { answerOffer, openLessons, personNow, QUESTION, readSignIn, watchPerson } from "./learningOwner";
import { browserAccount, keepStops } from "./montevideoAccount";
import { VOYAGE_COURSE } from "./spanish/montevideoStops";

declare global {
  interface Window { semesterHost?: unknown; yoLearner?: { asking: boolean; check(): void;
    /** The Montevideo voyage keeps its finished days in the account. `open` adds days (0 to 4) and the stamp done elsewhere. */
    keep(open: (days: number[], stamp: boolean) => boolean): { run(): void; retry(): void } } }
}

// The app keeps these pages offline with its own storage for each account.
if (!window.semesterHost) {
  const visit = openLessons(), full = visit.saves === "full", asking = full || !!visit.offer;
  const changed = () => (personNow() ?? visit.person) !== visit.person;
  window.yoLearner = { asking, check() { if (full || changed()) throw Error("These lessons belong to someone else"); },
    keep: open => keepStops(browserAccount(async () => full ? null : readSignIn(document.cookie)), VOYAGE_COURSE,
      ids => open(ids.flatMap(id => /day-(\d)$/.test(id) ? [Number(id.slice(-1)) - 1] : []), ids.includes("week-1-stamp"))) };
  // Closes the page at once: the next person's lessons open after the reload.
  watchPerson(visit, undefined, () => { document.documentElement.hidden = true; location.reload(); });

  if (asking) document.addEventListener("DOMContentLoaded", () => {
    const wanted = new URLSearchParams(location.search).get("lang"), words = QUESTION[wanted === "en" || wanted === "es" ? wanted : "fr"];
    const box = document.createElement("dialog");
    box.className = "learner-question";
    const add = (tag: string, text: string, parent: HTMLElement = box) => {
      const part = document.createElement(tag); part.textContent = text; parent.append(part); return part;
    };
    if (full) add("p", words.full).setAttribute("role", "alert");
    else if (visit.offer) {
      const [title, text, yes, no] = words.question;
      const heading = add("h2", title); heading.id = "learnerQuestion";
      box.setAttribute("aria-labelledby", heading.id);
      add("p", text); add("small", words.note);
      const answers = add("div", "");
      for (const [label, agree] of [[yes, true], [no, false]] as const) {
        const button = add("button", label, answers);
        button.setAttribute("type", "button"); button.className = "second";
        button.onclick = () => {
          answerOffer(visit, agree);
          // The account's own lessons are already open behind the question.
          if (!agree) return box.close();
          if (navigator.onLine) return location.reload();
          box.replaceChildren(); add("p", words.offline).setAttribute("role", "status");
          window.addEventListener("online", () => location.reload());
        };
      }
    }
    // Both answers are one tap away; closing without answering is not one of them.
    box.addEventListener("cancel", event => event.preventDefault());
    document.body.append(box); box.showModal();
  });
}
