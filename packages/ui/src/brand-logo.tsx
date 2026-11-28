import { cn } from "./cn";

export interface BrandMarkProps {
  size?: number;
  className?: string;
  title?: string;
}

/** Concept C 1:1 favicon / badge: sharp matte-black square, DIN condensed 133, top-right TE orange corner bracket. */
export function BrandMark({ size = 28, className, title }: BrandMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={cn("inline-block shrink-0 select-none", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <rect width="32" height="32" fill="#181615" />
      <path d="M21 0H32V11H28.4V3.6H21V0Z" fill="#f15a22" />
      <path d="M5.8 12.1L7.7 10H9.7V23.8H7.7V12.8L5.8 13.8Z" fill="#faf9f6" />
      <g fill="none" stroke="#faf9f6" strokeWidth="1.95" strokeLinecap="butt" strokeLinejoin="round">
        <path d="M12.7 13.1V12.5A1.55 1.55 0 0 1 14.25 10.95H15.15A1.55 1.55 0 0 1 16.7 12.5V15.05A1.55 1.55 0 0 1 15.15 16.6H14.0" />
        <path d="M14.0 16.6H15.15A1.55 1.55 0 0 1 16.7 18.15V21.25A1.55 1.55 0 0 1 15.15 22.8H14.25A1.55 1.55 0 0 1 12.7 21.25V20.65" />
        <path d="M19.8 13.1V12.5A1.55 1.55 0 0 1 21.35 10.95H22.25A1.55 1.55 0 0 1 23.8 12.5V15.05A1.55 1.55 0 0 1 22.25 16.6H21.1" />
        <path d="M21.1 16.6H22.25A1.55 1.55 0 0 1 23.8 18.15V21.25A1.55 1.55 0 0 1 22.25 22.8H21.35A1.55 1.55 0 0 1 19.8 21.25V20.65" />
      </g>
    </svg>
  );
}

export interface BrandWordmarkProps {
  height?: number;
  className?: string;
  title?: string;
}

/** Concept C pure vector DIN-condensed silkscreen wordmark: EP-133 STUDIO with safety-orange hyphen. */
export function BrandWordmark({ height = 20, className, title = "EP-133 STUDIO" }: BrandWordmarkProps) {
  const width = Math.round((height * 139) / 24);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 139 24"
      width={width}
      height={height}
      className={cn("inline-block shrink-0 select-none text-te-ink", className)}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="butt" strokeLinejoin="round">
        {/* E */}
        <path d="M2.3 2V22M2.3 3.3H10.2M2.3 11.7H9.0M2.3 20.7H10.2" />
        {/* P */}
        <path d="M13.9 2V22M13.9 3.3H18.2A2.7 2.7 0 0 1 20.9 6.0V9.7A2.7 2.7 0 0 1 18.2 12.4H13.9" />
      </g>
      {/* Safety-orange dash */}
      <rect x="24.6" y="10.7" width="6.8" height="2.6" fill="#f15a22" />
      {/* 1 */}
      <path d="M33.8 5.2L36.6 2H39.3V22H36.7V5.4L33.8 7.5Z" fill="currentColor" />
      <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="butt" strokeLinejoin="round">
        {/* 3 */}
        <path d="M43.3 7.2V6.0A2.7 2.7 0 0 1 46.0 3.3H47.8A2.7 2.7 0 0 1 50.5 6.0V9.0A2.7 2.7 0 0 1 47.8 11.7H45.7" />
        <path d="M45.7 11.7H47.8A2.7 2.7 0 0 1 50.5 14.4V18.0A2.7 2.7 0 0 1 47.8 20.7H46.0A2.7 2.7 0 0 1 43.3 18.0V16.8" />
        {/* 3 */}
        <path d="M55.7 7.2V6.0A2.7 2.7 0 0 1 58.4 3.3H60.2A2.7 2.7 0 0 1 62.9 6.0V9.0A2.7 2.7 0 0 1 60.2 11.7H58.1" />
        <path d="M58.1 11.7H60.2A2.7 2.7 0 0 1 62.9 14.4V18.0A2.7 2.7 0 0 1 60.2 20.7H58.4A2.7 2.7 0 0 1 55.7 18.0V16.8" />
        {/* S */}
        <path d="M80.5 7.0V6.0A2.7 2.7 0 0 0 77.8 3.3H76.0A2.7 2.7 0 0 0 73.3 6.0V8.5A2.7 2.7 0 0 0 75.4 11.1L78.4 12.1A2.7 2.7 0 0 1 80.5 14.7V18.0A2.7 2.7 0 0 1 77.8 20.7H76.0A2.7 2.7 0 0 1 73.3 18.0V16.8" />
        {/* T */}
        <path d="M83.8 3.3H94.2M89.0 3.3V22" />
        {/* U */}
        <path d="M97.7 2V18.0A2.7 2.7 0 0 0 100.4 20.7H102.4A2.7 2.7 0 0 0 105.1 18.0V2" />
        {/* D */}
        <path d="M110.5 2V22M110.5 3.3H115.2A2.7 2.7 0 0 1 117.9 6.0V18.0A2.7 2.7 0 0 1 115.2 20.7H110.5" />
        {/* I */}
        <path d="M123.3 2V22" />
        {/* O */}
        <path d="M128.7 6.0A2.7 2.7 0 0 1 131.4 3.3H133.4A2.7 2.7 0 0 1 136.1 6.0V18.0A2.7 2.7 0 0 1 133.4 20.7H131.4A2.7 2.7 0 0 1 128.7 18.0Z" />
      </g>
    </svg>
  );
}

export interface BrandLockupProps {
  subtitle?: string;
  height?: number;
  className?: string;
}

export function BrandLockup({ subtitle, height = 19, className }: BrandLockupProps) {
  return (
    <span className={cn("inline-flex flex-col gap-0.5 select-none", className)}>
      <BrandWordmark height={height} />
      {subtitle ? (
        <span className="font-mono text-[9px] uppercase tracking-[0.11em] text-te-muted">{subtitle}</span>
      ) : null}
    </span>
  );
}
