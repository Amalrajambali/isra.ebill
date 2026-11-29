"use client";

import { useEffect, useState } from 'react';
import { isFestiveSeason } from '@/lib/promotions';

type Flake = { left: number; size: number; duration: number; delay: number };

const FLAKE_COUNT = 35;

// Light snowfall overlay, shown only until FESTIVE_END_DATE.
export function Snowfall() {
  const [flakes, setFlakes] = useState<Flake[]>([]);

  useEffect(() => {
    if (!isFestiveSeason()) return;
    setFlakes(
      Array.from({ length: FLAKE_COUNT }, () => ({
        left: Math.random() * 100,
        size: 3 + Math.random() * 5,
        duration: 9 + Math.random() * 10,
        delay: -Math.random() * 18,
      })),
    );
  }, []);

  if (flakes.length === 0) return null;

  return (
    <div className="snowfall" aria-hidden="true">
      {flakes.map((flake, index) => (
        <span
          key={index}
          className="snowflake"
          style={{
            left: `${flake.left}%`,
            width: flake.size,
            height: flake.size,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
