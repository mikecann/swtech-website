// Prepare paused animations before releasing the first-paint guard. Without the
// guard (disabled JavaScript, reduced motion or a slow module), leave content visible.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const isHome = Boolean(document.querySelector(".home-hero"));
if (
  document.documentElement.classList.contains("motion-boot") &&
  !reducedMotion.matches &&
  "IntersectionObserver" in window
) {
  const pending = new Map<Element, Animation[]>();
  let preparing: Animation[] = [];
  const active = new Set<Animation>();
  const play = (
    element: Element,
    frames: Keyframe[],
    options: KeyframeAnimationOptions,
  ) => {
    const animation = element.animate(frames, options);
    animation.pause();
    preparing.push(animation);
    active.add(animation);
    animation.finished.then(
      () => active.delete(animation),
      () => active.delete(animation),
    );
    return animation;
  };
  const ease = "cubic-bezier(.22, 1, .36, 1)";
  const homeSelectors = [
    ".home-hero h1",
    ".hero-copy > p",
    ".hero-copy > .button",
    ".print-stack > .print",
    ".night-strip > div",
    ".night-steps > li",
    "main .section-heading",
    "main .event-row",
    "main .all-events-link",
    ".site-footer",
    "main .doodle",
  ];
  const pageSelectors = [
    "main h1",
    "main h2",
    "main h3",
    "main p",
    "main .print",
    "main .numbered",
    "main ol > li",
    "main .faq > div",
    "main .actions",
    "main .event-row",
    "main .glance tr",
    "main .button",
    "main .accent-link",
    "main .calendar-link",
    "main .back-link",
    "main .hand-note",
    "main .doodle",
    ".conduct-layout > nav",
    ".site-footer",
  ];
  const candidates = [
    ...document.querySelectorAll<HTMLElement>(
      (isHome ? homeSelectors : pageSelectors).join(","),
    ),
  ];
  const selected = new Set<Element>(candidates);
  // Reveal a content group once, rather than animating both it and every child.
  // Doodles retain their independent pen-stroke animation inside those groups.
  const targets = candidates.filter((element) => {
    if (element.matches(".doodle")) return true;
    for (
      let parent = element.parentElement;
      parent;
      parent = parent.parentElement
    ) {
      if (selected.has(parent)) return false;
    }
    return true;
  });
  targets.forEach((element, index) => {
    preparing = [];
    const delay = Math.min(index * 65, 195);
    if (element.matches(".doodle")) {
      element.querySelectorAll<SVGPathElement>("path").forEach((path) => {
        const length = path.getTotalLength();
        play(
          path,
          [
            {
              strokeDasharray: `${length}`,
              strokeDashoffset: length,
              opacity: 0,
            },
            {
              strokeDasharray: `${length}`,
              strokeDashoffset: length,
              opacity: 1,
              offset: 0.02,
            },
            {
              strokeDasharray: `${length}`,
              strokeDashoffset: 0,
              opacity: 1,
            },
          ],
          {
            duration: 1000,
            delay: 320,
            easing: "ease-in-out",
            fill: "backwards",
          },
        );
      });
      const label = element.querySelector("span");
      if (label)
        play(
          label,
          [
            { opacity: 0, translate: "0 6px" },
            { opacity: 1, translate: "0 0" },
          ],
          { duration: 500, delay: 180, easing: ease, fill: "backwards" },
        );
    } else if (element.matches(".print")) {
      const order = !isHome
        ? 0
        : element.matches(".stack-rocky")
          ? 0
          : element.matches(".stack-january")
            ? 1
            : 2;
      // Individual transform properties preserve the print's existing tilt and hover effect.
      play(
        element,
        [
          {
            opacity: 0,
            translate: "0 42px",
            rotate: `${isHome ? (order % 2 ? -7 : 7) : 3}deg`,
            scale: ".96",
          },
          { opacity: 1, translate: "0 0", rotate: "0deg", scale: "1" },
        ],
        {
          duration: 850,
          delay: 120 + order * 140,
          easing: ease,
          fill: "backwards",
        },
      );
    } else {
      play(
        element,
        [
          { opacity: 0, translate: "0 22px" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 650, delay, easing: ease, fill: "backwards" },
      );
    }
    pending.set(element, preparing);
  });
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        pending.get(entry.target)?.forEach((animation) => animation.play());
        pending.delete(entry.target);
      });
    },
    { threshold: 0, rootMargin: "0px 0px -24px 0px" },
  );
  targets.forEach((element) => observer.observe(element));
  document.documentElement.classList.remove("motion-boot");
  const finish = () => {
    observer.disconnect();
    pending.clear();
    active.forEach((animation) => animation.finish());
  };
  reducedMotion.addEventListener("change", (event) => {
    if (event.matches) finish();
  });
  // Back/forward restoration and keyboard navigation should show content immediately.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) finish();
  });
  document.addEventListener("focusin", finish);
}

// Also release the guard if the motion preference changed during module loading.
document.documentElement.classList.remove("motion-boot");
