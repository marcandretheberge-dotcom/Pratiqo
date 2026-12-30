// Runs in the standalone voyages (public/voyages/*/index.html) before they read a lesson.
// Same rules and same question as components/yo/LearningOwner.tsx. After a change here or in
// learningOwner.ts: node scripts/build-learning-owner.mjs
import { productLoginHref } from "../auth/productReturn";
import { GUEST_WORDS, MISSION_DONE, whenCalm } from "./guestVisit";
import { answerOffer, endVisit, guestTold, openLessons, personNow, QUESTION, readSignIn, tellGuest, VISITOR, watchPerson } from "./learningOwner";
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
  const unwatch = watchPerson(visit, undefined, () => { document.documentElement.hidden = true; location.reload(); });

  const wanted = new URLSearchParams(location.search).get("lang"), language = wanted === "en" || wanted === "es" ? wanted : "fr";
  const add = (parent: HTMLElement, tag: string, text: string, className = "") => {
    const part = document.createElement(tag); part.textContent = text; part.className = className; parent.append(part); return part;
  };
  const press = (parent: HTMLElement, text: string, act: () => void, className = "") => {
    const button = add(parent, "button", text, className); button.setAttribute("type", "button"); button.onclick = act;
  };

  if (asking) document.addEventListener("DOMContentLoaded", () => {
    const words = QUESTION[language], box = document.createElement("dialog");
    box.className = "learner-question";
    if (full) add(box, "p", words.full).setAttribute("role", "alert");
    else if (visit.offer) {
      const [title, text, yes, no] = words.question;
      const heading = add(box, "h2", title); heading.id = "learnerQuestion";
      box.setAttribute("aria-labelledby", heading.id);
      add(box, "p", text); add(box, "small", words.note);
      const answers = add(box, "div", "");
      for (const [label, agree] of [[yes, true], [no, false]] as const) press(answers, label, () => {
        answerOffer(visit, agree);
        // The account's own lessons are already open behind the question.
        if (!agree) return box.close();
        if (navigator.onLine) return location.reload();
        box.replaceChildren(); add(box, "p", words.offline).setAttribute("role", "status");
        window.addEventListener("online", () => location.reload());
      }, "second");
    }
    // Both answers are one tap away; closing without answering is not one of them.
    box.addEventListener("cancel", event => event.preventDefault());
    document.body.append(box); box.showModal();
  });

  // Without an account: the notice, Yoppo's offer after the first finished lesson, and « Terminer ma visite ». See ./guestVisit.ts.
  if (!full && visit.owner === VISITOR) document.addEventListener("DOMContentLoaded", () => {
    const words = GUEST_WORDS[language];
    // Voyages aren't pages to come back to after signing in: their course is, and it opens the voyage.
    const course = location.pathname.includes("montevideo") ? "/yo/langues/espagnol/cours/uruguay" : "/yo/langues/italien/parcours";
    const signIn = (parent: HTMLElement, text: string, className = "") => {
      const link = add(parent, "a", text, className); link.setAttribute("href", productLoginHref(course + "?lang=" + language)); return link;
    };
    const sheet = (title: string, text: string, picture = "") => {
      const box = document.createElement("dialog"), heading = document.createElement("h2");
      box.className = "learner-question"; heading.textContent = title; heading.id = "guestVisit"; box.setAttribute("aria-labelledby", heading.id);
      if (picture) { const image = document.createElement("img"); image.src = picture; image.alt = ""; box.append(image); }
      box.append(heading); add(box, "p", text); box.addEventListener("close", () => box.remove());
      document.body.append(box);
      return box;
    };

    let notice: HTMLElement | null = null;
    const noticed = () => { tellGuest({ notice: true }); notice?.remove(); notice = null; };
    if (!guestTold().notice) {
      const [before, link, after] = words.notice;
      notice = document.createElement("aside"); notice.className = "guest-notice";
      const text = add(notice, "p", before); signIn(text, link); text.append(after);
      press(notice, words.gotIt, noticed);
      document.body.prepend(notice);
      // It comes before the first lesson. Whoever starts one has seen it, and it leaves the lesson its whole screen.
      document.addEventListener("click", event => { if ((event.target as Element).closest?.('[data-act^="start:"]')) noticed(); });
    }

    let offered = false;
    const offer = () => {
      if (offered || guestTold().offer === "done") return;
      offered = true; tellGuest({ offer: "due" });
      whenCalm(() => {
        if (guestTold().offer === "done") return;
        const [title, text, keep, later] = words.offer, box = sheet(title, text, "../yoppo.png"), answers = add(box, "div", "");
        box.classList.add("guest-offer");
        const answered = () => { tellGuest({ offer: "done" }); noticed(); };
        signIn(answers, keep, "primary").addEventListener("click", answered);
        press(answers, later, () => box.close(), "second");
        box.addEventListener("close", answered);
        box.showModal();
      });
    };
    window.addEventListener(MISSION_DONE, offer);
    // Read or answered in another tab: this one follows.
    window.addEventListener("storage", () => {
      const told = guestTold();
      if (told.notice) { notice?.remove(); notice = null; }
      if (told.offer === "done") document.querySelector<HTMLDialogElement>("dialog.guest-offer")?.close();
    });
    if (guestTold().offer === "due") offer();

    const foot = add(document.body, "footer", "", "guest-foot");
    signIn(foot, words.signIn);
    press(foot, words.end, () => {
      const [title, text, yes, no] = words.ask, box = sheet(title, text), answers = add(box, "div", "");
      press(answers, yes, () => {
        unwatch(); endVisit(visit);
        const [ended, left, again] = words.ended, page = document.createElement("main");
        page.className = "guest-ended pad stack"; add(page, "h1", ended).tabIndex = -1; add(page, "p", left);
        // A whole new page: nothing of the previous visit stays in memory.
        add(page, "a", again, "primary").setAttribute("href", "/yo?lang=" + language);
        document.body.replaceChildren(page); page.querySelector("h1")?.focus();
      }, "primary");
      press(answers, no, () => box.close(), "second");
      box.showModal();
    });
  });
}
