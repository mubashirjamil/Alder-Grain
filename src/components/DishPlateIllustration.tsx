import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { IllustrationKind, MenuItem } from '../types/pos';

interface DishMediaProps {
  item: MenuItem;
  className?: string;
}

const ILLUSTRATION_PALETTES: Record<IllustrationKind, { bg: string; plate: string; stroke: string; accent: string }> = {
  flatbread: { bg: '#EFEAE0', plate: '#FAF7F2', stroke: '#7A6B56', accent: '#4C5C4B' },
  clams: { bg: '#EAECEB', plate: '#F8F7F4', stroke: '#4E5D61', accent: '#8E6D49' },
  chicken: { bg: '#EFE8DC', plate: '#FBF8F3', stroke: '#7D5C3E', accent: '#56644B' },
  risotto: { bg: '#F2ECE0', plate: '#FCF9F2', stroke: '#9B7A3B', accent: '#5B6751' },
  wine: { bg: '#EDE7E6', plate: '#F9F5F4', stroke: '#6E3B42', accent: '#8C7A6B' },
  espresso: { bg: '#ECE8E2', plate: '#F8F6F2', stroke: '#4A3F35', accent: '#8D7761' },
};

function EditorialPlateSvg({ kind, title }: { kind: IllustrationKind; title: string }) {
  const p = ILLUSTRATION_PALETTES[kind];

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
      style={{ backgroundColor: p.bg }}
      role="img"
      aria-label={title}
    >
      <svg
        viewBox="0 0 320 240"
        className="h-full w-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`shadow-${kind}`} cx="50%" cy="54%" r="36%">
            <stop offset="0%" stopColor="#23201C" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#23201C" stopOpacity="0" />
          </radialGradient>
        </defs>

        <line x1="0" y1="196" x2="320" y2="196" stroke="#23201C" strokeOpacity="0.06" strokeWidth="1" />
        <ellipse cx="164" cy="128" rx="86" ry="76" fill={`url(#shadow-${kind})`} />

        {kind === 'wine' ? (
          <g transform="translate(160, 120)">
            <circle cx="0" cy="0" r="68" fill={p.plate} stroke={p.stroke} strokeOpacity="0.18" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="56" stroke={p.stroke} strokeOpacity="0.12" strokeWidth="1" />
            <circle cx="0" cy="0" r="30" fill={p.stroke} fillOpacity="0.14" stroke={p.stroke} strokeWidth="1.4" />
            <circle cx="0" cy="0" r="22" fill={p.stroke} fillOpacity="0.72" />
            <path d="M-12 -8C-7 -15 3 -17 11 -13" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M36 -28L52 -42" stroke={p.accent} strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="52" cy="-42" r="2.2" fill={p.accent} />
          </g>
        ) : kind === 'espresso' ? (
          <g transform="translate(160, 120)">
            <circle cx="0" cy="0" r="70" fill={p.plate} stroke={p.stroke} strokeOpacity="0.2" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="52" stroke={p.stroke} strokeOpacity="0.12" strokeWidth="1" />
            <path d="M26 -8H42C48 -8 48 8 42 8H26" stroke={p.stroke} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="0" cy="0" r="28" fill={p.plate} stroke={p.stroke} strokeWidth="1.6" />
            <circle cx="0" cy="0" r="21" fill={p.stroke} fillOpacity="0.82" />
            <circle cx="-4" cy="-3" r="10" fill="#F4EDE2" fillOpacity="0.86" />
            <path d="M-10 -6C-6 -10 2 -10 6 -6" stroke={p.accent} strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        ) : (
          <g transform="translate(160, 120)">
            <circle cx="0" cy="0" r="74" fill={p.plate} stroke={p.stroke} strokeOpacity="0.2" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="62" stroke={p.stroke} strokeOpacity="0.1" strokeWidth="1" strokeDasharray="2 4" />

            {kind === 'flatbread' && (
              <>
                <rect x="-42" y="-30" width="84" height="60" rx="26" fill="#E3D2B6" stroke={p.stroke} strokeWidth="1.3" />
                <path d="M-26 -8C-12 -18 12 -12 24 -2" stroke={p.stroke} strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M-24 10C-8 4 8 16 22 8" stroke={p.stroke} strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />
                <circle cx="-12" cy="-14" r="3" fill={p.accent} fillOpacity="0.7" />
                <circle cx="14" cy="14" r="3" fill={p.accent} fillOpacity="0.7" />
                <circle cx="2" cy="-2" r="2.2" fill={p.accent} fillOpacity="0.7" />
                <path d="M-18 16L-8 8" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
                <path d="M10 -12L22 -18" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
              </>
            )}

            {kind === 'clams' && (
              <>
                <circle cx="0" cy="0" r="44" fill="#EFEAE0" fillOpacity="0.7" stroke={p.stroke} strokeOpacity="0.2" strokeWidth="1" />
                <path d="M-32 4C-30 -16 -6 -22 -4 -2C-10 10 -24 12 -32 4Z" fill="#D5CEC2" stroke={p.stroke} strokeWidth="1.3" />
                <path d="M4 -20C22 -24 34 -4 18 6C6 6 0 -8 4 -20Z" fill="#C9C3B8" stroke={p.stroke} strokeWidth="1.3" />
                <path d="M-8 14C8 4 28 16 18 30C2 32 -12 24 -8 14Z" fill="#DDD6CA" stroke={p.stroke} strokeWidth="1.3" />
                <path d="M-24 2C-16 -6 -10 -4 -6 0" stroke={p.stroke} strokeOpacity="0.35" strokeWidth="1" />
                <circle cx="-4" cy="-6" r="2.5" fill={p.accent} />
                <circle cx="10" cy="10" r="2.2" fill={p.accent} />
                <circle cx="-18" cy="-14" r="2" fill="#5D6D56" />
              </>
            )}

            {kind === 'chicken' && (
              <>
                <ellipse cx="-2" cy="2" rx="38" ry="26" fill="#CFA677" fillOpacity="0.75" stroke={p.stroke} strokeWidth="1.4" />
                <path d="M-24 -6C-10 -16 14 -14 26 -2" stroke="#F8EFE2" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="-30" cy="24" r="8" fill="#D8C29E" stroke={p.stroke} strokeWidth="1.1" />
                <circle cx="-14" cy="30" r="7" fill="#CEB48C" stroke={p.stroke} strokeWidth="1.1" />
                <path d="M12 -24C22 -28 32 -22 30 -12C22 -10 14 -14 12 -24Z" fill="#E3C66E" fillOpacity="0.8" stroke={p.stroke} strokeWidth="1.1" />
                <path d="M14 20C22 14 34 18 36 24" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
              </>
            )}

            {kind === 'risotto' && (
              <>
                <circle cx="0" cy="0" r="44" fill="#EBDCAA" fillOpacity="0.82" stroke={p.stroke} strokeWidth="1.2" />
                <circle cx="0" cy="0" r="32" fill="#F4E9C6" fillOpacity="0.65" />
                <path d="M-20 -4C-8 -16 12 -14 22 0C14 14 -8 18 -20 4" stroke={p.accent} strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M-12 -10C-4 -18 4 -12 -2 -4C-8 -2 -14 -4 -12 -10Z" fill={p.accent} fillOpacity="0.75" />
                <path d="M8 6C16 2 22 8 14 16C8 14 4 10 8 6Z" fill={p.accent} fillOpacity="0.75" />
                <circle cx="2" cy="-2" r="2" fill={p.stroke} fillOpacity="0.5" />
                <circle cx="-14" cy="12" r="2" fill={p.stroke} fillOpacity="0.4" />
                <circle cx="16" cy="-12" r="1.8" fill={p.stroke} fillOpacity="0.4" />
              </>
            )}
          </g>
        )}
      </svg>
      <span className="sr-only">{title}</span>
    </div>
  );
}

export function DishMedia({ item, className = '' }: DishMediaProps) {
  const [imgError, setImgError] = useState(false);

  if (item.imageUrl && !imgError) {
    return (
      <img
        src={item.imageUrl}
        alt={item.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  if (item.illustration) {
    return <EditorialPlateSvg kind={item.illustration} title={item.name} />;
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-surface-muted p-4 text-center text-ink-muted">
      <UtensilsCrossed className="h-6 w-6 opacity-50" strokeWidth={1.5} />
      <span className="font-display text-sm text-ink">{item.name}</span>
    </div>
  );
}
