'use client';

import React, { useEffect, useState } from 'react';

export function TextGenerateEffect({
  words = '',
  className = '',
  style = {},
  delayStep = 90,
}) {
  const wordList = words.trim().split(/\s+/).filter(Boolean);
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    setVisibleCount(0);
    if (wordList.length === 0) return;

    const timer = setInterval(() => {
      setVisibleCount((prev) => {
        if (prev >= wordList.length) {
          clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, delayStep);

    return () => clearInterval(timer);
  }, [words, delayStep]);

  return (
    <span className={className} style={style}>
      {wordList.map((word, idx) => {
        const isVisible = idx < visibleCount;
        return (
          <span
            key={`${word}-${idx}`}
            style={{
              display: 'inline-block',
              marginRight: '0.28em',
              opacity: isVisible ? 1 : 0,
              filter: isVisible ? 'blur(0px)' : 'blur(7px)',
              transform: isVisible ? 'translateY(0px)' : 'translateY(8px)',
              transition:
                'opacity 0.4s ease, filter 0.4s ease, transform 0.4s ease',
            }}
          >
            {word}
          </span>
        );
      })}
    </span>
  );
}
