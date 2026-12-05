import { useState } from 'react';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackIcon?: string;
  variant?: 'workspace' | 'office' | 'avatar';
}

function WorkspaceEditorialArt({ label }: { label: string }) {
  return (
    <svg
      viewBox="0 0 360 320"
      className="w-full h-full object-cover"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Warm linen backdrop + soft sunlit arch */}
      <rect width="360" height="320" className="fill-ed-linen dark:fill-ed-dark-linen" />
      <path
        d="M52 272V132C52 67.9 103.9 16 168 16H192C256.1 16 308 67.9 308 132V272H52Z"
        className="fill-ed-ground dark:fill-ed-dark-surface"
      />
      {/* Botanical Eucalyptus Leaf Sprig */}
      <path
        d="M254 226C262 178 276 130 296 86"
        stroke="#1B4332"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.7"
      />
      <ellipse cx="272" cy="116" rx="14" ry="7" transform="rotate(-38 272 116)" fill="#1B4332" opacity="0.22" />
      <ellipse cx="288" cy="136" rx="15" ry="7.5" transform="rotate(24 288 136)" fill="#1B4332" opacity="0.32" />
      <ellipse cx="261" cy="152" rx="16" ry="8" transform="rotate(-32 261 152)" fill="#1B4332" opacity="0.26" />
      <ellipse cx="277" cy="176" rx="16" ry="8" transform="rotate(26 277 176)" fill="#1B4332" opacity="0.22" />
      <ellipse cx="250" cy="188" rx="15" ry="7.5" transform="rotate(-26 250 188)" fill="#1B4332" opacity="0.18" />
      {/* Ceramic Vase */}
      <path
        d="M238 226H272L277 254C277.8 258.5 274.3 262.5 269.8 262.5H240.2C235.7 262.5 232.2 258.5 233 254L238 226Z"
        fill="#C2410C"
        opacity="0.88"
      />
      {/* Desk Surface Horizon */}
      <line x1="34" y1="263" x2="326" y2="263" className="stroke-ed-border dark:stroke-ed-dark-border" strokeWidth="1.5" />
      {/* Open Architectural Notebook / Dossier */}
      <rect x="76" y="138" width="144" height="106" rx="10" className="fill-ed-surface dark:fill-ed-dark-linen-deep stroke-ed-border dark:stroke-ed-dark-border" strokeWidth="1.5" />
      <rect x="88" y="152" width="46" height="6" rx="3" fill="#C2410C" opacity="0.85" />
      <rect x="88" y="166" width="108" height="7" rx="3.5" className="fill-ed-ink dark:fill-ed-dark-ink" opacity="0.72" />
      <rect x="88" y="180" width="84" height="5" rx="2.5" className="fill-ed-ink-muted dark:fill-ed-dark-ink-muted" opacity="0.4" />
      {/* Mini Editorial Chart Bars */}
      <rect x="88" y="216" width="16" height="16" rx="3" fill="#D8F3DC" opacity="0.8" />
      <rect x="110" y="206" width="16" height="26" rx="3" fill="#2D6A4F" opacity="0.75" />
      <rect x="132" y="196" width="16" height="36" rx="3" fill="#1B4332" />
      <rect x="154" y="210" width="16" height="22" rx="3" fill="#C2410C" opacity="0.85" />
      <rect x="176" y="202" width="16" height="30" rx="3" fill="#B45309" opacity="0.75" />
      {/* Coffee Cup */}
      <rect x="92" y="232" width="32" height="30" rx="6" fill="#1B4332" />
      <path d="M124 239H129C132.3 239 135 241.7 135 245C135 248.3 132.3 251 129 251H124" stroke="#1B4332" strokeWidth="2.5" />
      {/* Floating Sunlit Terracotta Accent Circle */}
      <circle cx="104" cy="84" r="22" fill="#FFEDD5" opacity="0.8" />
      <circle cx="104" cy="84" r="10" fill="#C2410C" opacity="0.88" />
      {/* Subtle Monospace Caption */}
      <text
        x="180"
        y="294"
        textAnchor="middle"
        className="fill-ed-ink-muted dark:fill-ed-dark-ink-muted"
        fontSize="10"
        fontFamily="JetBrains Mono, monospace"
        letterSpacing="1.6"
      >
        {label.toUpperCase()}
      </text>
    </svg>
  );
}

function OfficeEditorialArt({ label }: { label: string }) {
  return (
    <svg
      viewBox="0 0 380 280"
      className="w-full h-full object-cover"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="380" height="280" className="fill-ed-linen dark:fill-ed-dark-linen" />
      {/* Sunlit Warm Diagonal Wash */}
      <path d="M0 0H240L150 280H0V0Z" className="fill-ed-ground dark:fill-ed-dark-surface" opacity="0.55" />
      {/* Sun Disc */}
      <circle cx="302" cy="64" r="26" fill="#FFEDD5" opacity="0.85" />
      <circle cx="302" cy="64" r="12" fill="#C2410C" opacity="0.88" />
      {/* Architectural R&D Tower 1 (Deep Forest Glass) */}
      <rect x="54" y="66" width="112" height="168" rx="8" fill="#1B4332" />
      {/* Architectural Mullion Grid */}
      <g fill="#D8F3DC" opacity="0.22">
        <rect x="68" y="84" width="38" height="22" rx="2" />
        <rect x="114" y="84" width="38" height="22" rx="2" />
        <rect x="68" y="114" width="38" height="22" rx="2" />
        <rect x="114" y="114" width="38" height="22" rx="2" />
        <rect x="68" y="144" width="38" height="22" rx="2" />
        <rect x="114" y="144" width="38" height="22" rx="2" />
        <rect x="68" y="174" width="38" height="22" rx="2" />
        <rect x="114" y="174" width="38" height="22" rx="2" />
      </g>
      {/* Architectural Campus Wing 2 (Warm Stone & Terracotta Roofline) */}
      <rect x="150" y="118" width="162" height="116" rx="8" className="fill-ed-surface dark:fill-ed-dark-surface stroke-ed-border dark:stroke-ed-dark-border" strokeWidth="1.5" />
      <rect x="150" y="118" width="162" height="10" rx="4" fill="#C2410C" opacity="0.88" />
      <g className="fill-ed-linen-deep dark:fill-ed-dark-linen-deep">
        <rect x="168" y="142" width="54" height="28" rx="3" />
        <rect x="236" y="142" width="58" height="28" rx="3" />
        <rect x="168" y="182" width="54" height="36" rx="3" />
        <rect x="236" y="182" width="58" height="36" rx="3" fill="#D8F3DC" opacity="0.7" />
      </g>
      {/* Courtyard Foliage */}
      <circle cx="326" cy="212" r="22" fill="#1B4332" opacity="0.85" />
      <circle cx="304" cy="222" r="14" fill="#2D6A4F" opacity="0.85" />
      {/* Horizon Ground Line */}
      <line x1="28" y1="234" x2="352" y2="234" className="stroke-ed-border dark:stroke-ed-dark-border" strokeWidth="1.5" />
      {/* Monospace Architectural Plate Label */}
      <text
        x="190"
        y="260"
        textAnchor="middle"
        className="fill-ed-ink-muted dark:fill-ed-dark-ink-muted"
        fontSize="10"
        fontFamily="JetBrains Mono, monospace"
        letterSpacing="1.6"
      >
        {label.toUpperCase()}
      </text>
    </svg>
  );
}

export function EditorialImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel = 'Cadence Editorial',
  fallbackIcon = 'eco',
  variant,
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  const resolvedVariant =
    variant ??
    (className.includes('rounded-full')
      ? 'avatar'
      : fallbackIcon === 'auto_stories' || fallbackIcon === 'menu_book'
        ? 'workspace'
        : 'office');

  if (failed || !src) {
    if (resolvedVariant === 'avatar') {
      return (
        <div
          className={`flex items-center justify-center bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest font-serif font-bold text-[18px] tracking-tight ${className}`}
          role="img"
          aria-label={alt}
        >
          {fallbackLabel}
        </div>
      );
    }

    return (
      <div
        className={`overflow-hidden bg-ed-linen dark:bg-ed-dark-linen ${className}`}
        role="img"
        aria-label={alt}
      >
        {resolvedVariant === 'workspace' ? (
          <WorkspaceEditorialArt label={fallbackLabel} />
        ) : (
          <OfficeEditorialArt label={fallbackLabel} />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
