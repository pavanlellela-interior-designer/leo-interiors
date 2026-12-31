import { m, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();
  const supportsScrollObserver = typeof IntersectionObserver !== "undefined";

  return (
    <m.div
      className={className}
      initial={reduceMotion || !supportsScrollObserver ? false : { opacity: 0, y: 24 }}
      animate={!supportsScrollObserver ? { opacity: 1, y: 0 } : undefined}
      whileInView={supportsScrollObserver ? { opacity: 1, y: 0 } : undefined}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </m.div>
  );
}
