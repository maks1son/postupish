'use client';
import { useEffect, useRef, useState } from 'react';

export interface AnimationProps {
  paused?: boolean;
}

export function useAnimation(paused: boolean = false) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(!paused);

  useEffect(() => {
    if (paused) {
      setActive(false);
      return;
    }

    if (typeof window === 'undefined') return;

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setActive(!paused && !media.matches);
    };

    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [paused]);

  return { ref, active };
}
