// Tiny scroll-reveal helper (~1KB). Adds `.is-visible` to `.reveal` and
// `.reveal-group` elements when they enter the viewport, driving the CSS
// transitions defined in global.css. No animation library required.
//
// Respects prefers-reduced-motion by revealing immediately (CSS also guards).
export function initReveal(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.reveal, .reveal-group').forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const targets = document.querySelectorAll('.reveal, .reveal-group');
  if (targets.length === 0) return;

  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.12 }
  );

  targets.forEach((el) => observer.observe(el));
}

// Re-scan after client-side navigations / dynamic content (e.g. filtered grids).
export function refreshReveal(): void {
  if (typeof window === 'undefined') return;
  const targets = document.querySelectorAll('.reveal:not(.is-visible), .reveal-group:not(.is-visible)');
  if (targets.length === 0) return;
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.12 }
  );
  targets.forEach((el) => observer.observe(el));
}
