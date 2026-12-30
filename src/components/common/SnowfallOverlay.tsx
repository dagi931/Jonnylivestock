import React from 'react';

interface SnowflakeConfig {
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
  isGlyph?: boolean;
}

const SNOWFLAKES: SnowflakeConfig[] = [
  { left: '3%', size: 5, duration: '9s', delay: '-2s', drift: '16px', opacity: 0.85 },
  { left: '7%', size: 12, duration: '13s', delay: '-7s', drift: '-14px', opacity: 0.65, isGlyph: true },
  { left: '11%', size: 4, duration: '8.5s', delay: '-4s', drift: '12px', opacity: 0.7 },
  { left: '15%', size: 6, duration: '11s', delay: '-1s', drift: '-18px', opacity: 0.9 },
  { left: '19%', size: 10, duration: '14s', delay: '-9s', drift: '20px', opacity: 0.55, isGlyph: true },
  { left: '23%', size: 4, duration: '7.5s', delay: '-3s', drift: '-10px', opacity: 0.75 },
  { left: '27%', size: 6, duration: '12s', delay: '-6s', drift: '15px', opacity: 0.85 },
  { left: '31%', size: 3.5, duration: '9.5s', delay: '-5s', drift: '-12px', opacity: 0.65 },
  { left: '35%', size: 13, duration: '15s', delay: '-11s', drift: '22px', opacity: 0.6, isGlyph: true },
  { left: '39%', size: 5, duration: '8.8s', delay: '-1.5s', drift: '-16px', opacity: 0.8 },
  { left: '43%', size: 4.5, duration: '10.5s', delay: '-8s', drift: '14px', opacity: 0.75 },
  { left: '47%', size: 6.5, duration: '12.5s', delay: '-4.5s', drift: '-20px', opacity: 0.9 },
  { left: '51%', size: 11, duration: '13.5s', delay: '-2.5s', drift: '16px', opacity: 0.6, isGlyph: true },
  { left: '55%', size: 4, duration: '8.2s', delay: '-6.5s', drift: '-14px', opacity: 0.75 },
  { left: '59%', size: 5.5, duration: '11.2s', delay: '-3.2s', drift: '18px', opacity: 0.85 },
  { left: '63%', size: 3.5, duration: '9.2s', delay: '-7.5s', drift: '-10px', opacity: 0.6 },
  { left: '67%', size: 12, duration: '14.5s', delay: '-5.5s', drift: '19px', opacity: 0.65, isGlyph: true },
  { left: '71%', size: 5, duration: '8.6s', delay: '-0.8s', drift: '-15px', opacity: 0.85 },
  { left: '75%', size: 6, duration: '11.8s', delay: '-9.5s', drift: '14px', opacity: 0.8 },
  { left: '79%', size: 4, duration: '9.8s', delay: '-4.2s', drift: '-18px', opacity: 0.7 },
  { left: '83%', size: 11, duration: '13.2s', delay: '-6.8s', drift: '16px', opacity: 0.55, isGlyph: true },
  { left: '87%', size: 5, duration: '10.2s', delay: '-2.2s', drift: '-12px', opacity: 0.85 },
  { left: '91%', size: 6.5, duration: '12.2s', delay: '-8.4s', drift: '20px', opacity: 0.9 },
  { left: '95%', size: 4, duration: '8.9s', delay: '-3.7s', drift: '-14px', opacity: 0.75 }
];

export const SnowfallOverlay: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-0 select-none"
    >
      {SNOWFLAKES.map((flake, idx) =>
        flake.isGlyph ? (
          <span
            key={idx}
            className="snowflake-particle flex items-center justify-center text-white/90 leading-none bg-transparent shadow-none"
            style={{
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              fontSize: `${flake.size}px`,
              background: 'transparent',
              boxShadow: 'none',
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              ['--snow-drift' as any]: flake.drift,
              ['--snow-opacity' as any]: flake.opacity
            }}
          >
            ❄
          </span>
        ) : (
          <span
            key={idx}
            className="snowflake-particle"
            style={{
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              ['--snow-drift' as any]: flake.drift,
              ['--snow-opacity' as any]: flake.opacity
            }}
          />
        )
      )}
    </div>
  );
};
