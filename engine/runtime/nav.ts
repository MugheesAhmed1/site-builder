// Behaviour every generated site shares, beside the motion runtime (index.ts): the phone menu, the
// nav link of the section on screen, how far down the page the visitor is (--page, on the elements
// that use it), the timeline's line (--p), the opening panels, and the opening's list of scenes
// (a tab or a name per scene: click one to go to it).

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function navBoot(opts: { reduced: boolean }) {
  const html = document.documentElement;

  // The phone menu: a sheet that wipes down over the page with the links, the call to action and
  // the contact lines. Esc, a link or the button closes it; focus goes in and comes back.
  const btn = document.querySelector<HTMLButtonElement>(".nav-menu");
  const sheet = document.querySelector<HTMLElement>(".nav-sheet");
  if (btn && sheet) {
    const label = btn.querySelector("span");
    const set = (open: boolean) => {
      if (open === html.classList.contains("menu-open")) return;
      html.classList.toggle("menu-open", open);
      btn.setAttribute("aria-expanded", String(open));
      if (label) label.textContent = open ? "Close" : "Menu";
      if (open) {
        sheet.removeAttribute("inert");
        sheet.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
      } else sheet.setAttribute("inert", "");
    };
    btn.addEventListener("click", () => set(!html.classList.contains("menu-open")));
    sheet.addEventListener("click", (e) => {
      if ((e.target as Element).closest("a")) set(false);
    });
    addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !html.classList.contains("menu-open")) return;
      set(false);
      btn.focus();
    });
    matchMedia("(min-width: 821px)").addEventListener?.("change", (m) => m.matches && set(false));
  }

  // The link of the section in the middle of the screen is marked, in the nav and the menu.
  const marks = new Map<Element, HTMLAnchorElement[]>();
  document.querySelectorAll<HTMLAnchorElement>(".nav-links a, .nav-sheet a.ns-link").forEach((a) => {
    const id = a.getAttribute("href") ?? "";
    if (id.length < 2 || id === "#top") return;
    const target = document.querySelector(id);
    if (target) marks.set(target, [...(marks.get(target) ?? []), a]);
  });
  if (marks.size && "IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) =>
          marks.get(e.target)?.forEach((a) => {
            a.classList.toggle("on", e.isIntersecting);
            if (e.isIntersecting) a.setAttribute("aria-current", "true");
            else a.removeAttribute("aria-current");
          }),
        ),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    marks.forEach((_, t) => spy.observe(t));
  }

  // Scroll-linked values, written once a frame at most and only where they are used.
  const paged = Array.from(document.querySelectorAll<HTMLElement>(".nav, .band"));
  const lines = Array.from(document.querySelectorAll<HTMLElement>("[data-tl]"));
  let queued = false;
  let lastPage = "";
  const update = () => {
    queued = false;
    const max = Math.max(1, html.scrollHeight - innerHeight);
    const page = clamp(scrollY / max).toFixed(3);
    if (page !== lastPage) {
      lastPage = page;
      for (const el of paged) el.style.setProperty("--page", page);
    }
    // The timeline draws its line down to the step at the middle of the screen.
    const at = lines.map((el) => el.getBoundingClientRect());
    lines.forEach((el, i) => {
      const r = at[i];
      const p = opts.reduced ? 1 : clamp((innerHeight * 0.6 - r.top) / Math.max(1, r.height * 0.75));
      el.style.setProperty("--p", p.toFixed(3));
    });
  };
  addEventListener(
    "scroll",
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    },
    { passive: true },
  );
  addEventListener("resize", update);
  update();

  // Opening panels: the one under the mouse, in focus or tapped opens wide; it stays open after.
  document.querySelectorAll<HTMLElement>("[data-panels]").forEach((box) => {
    const items = Array.from(box.querySelectorAll<HTMLElement>(".pnl-i"));
    const open = (it: HTMLElement) => items.forEach((x) => x.classList.toggle("on", x === it));
    items.forEach((it) => {
      it.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && open(it));
      it.addEventListener("focus", () => open(it));
      it.addEventListener("click", () => open(it));
    });
  });

  // The opening's scene list (a tab, a name, a counter): a click goes to that scene of the film.
  const hero = document.querySelector<HTMLElement>(".hero-film");
  hero?.querySelectorAll<HTMLElement>(".fm-count li").forEach((li, i) =>
    li.addEventListener("click", () => {
      if (html.classList.contains("editing")) return;
      const run = hero.offsetHeight - innerHeight;
      const top = hero.getBoundingClientRect().top + scrollY + run * ([0.02, 0.5, 0.97][i] ?? 0);
      scrollTo({ top, behavior: opts.reduced ? "auto" : "smooth" });
    }),
  );
}
