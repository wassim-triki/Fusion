"use client";

import { useEffect, useRef, useState } from "react";

/** Adds `seen` once the block has come `after` of the way up the window, for a movement that plays a single time. */
export function Reveal({
  className,
  after,
  children,
}: {
  className: string;
  after: `${number}%`;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        setSeen(true);
      },
      { rootMargin: `0px 0px -${after} 0px` },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [after]);

  return (
    <div ref={ref} className={seen ? `${className} seen` : className}>
      {children}
    </div>
  );
}
