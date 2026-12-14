// Tiny scroll-reveal helper (~1KB). Adds `.is-visible` to `.reveal`,
// `.reveal-group`, and `.reveal-120` fallback elements when they enter the viewport.
// Respects prefers-reduced-motion by revealing immediately.

let activeObserver: IntersectionObserver | null = null;

function observeElements(targets: NodeListOf<Element>): void {
  if (typeof window === 'undefined' || targets.length === 0) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  if (activeObserver) {
    activeObserver.disconnect();
  }

  activeObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          activeObserver?.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.1 }
  );

  targets.forEach((el) => activeObserver?.observe(el));
}

export function initReveal(): void {
  if (typeof window === 'undefined') return;
  const targets = document.querySelectorAll('.reveal, .reveal-group, .reveal-120');
  observeElements(targets);
}

export function refreshReveal(): void {
  if (typeof window === 'undefined') return;
  const targets = document.querySelectorAll(
    '.reveal:not(.is-visible), .reveal-group:not(.is-visible), .reveal-120:not(.is-visible)'
  );
  observeElements(targets);
}
