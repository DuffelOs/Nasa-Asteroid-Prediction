/** True when the visitor has asked their OS for reduced motion. */
export const prefersReducedMotion = () =>
  Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
