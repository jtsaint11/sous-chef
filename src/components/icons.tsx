import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      {children}
    </svg>
  );
}

export const chefHatPath =
  "M50 1.2C57.2 1.2 62.6 5.4 64.6 12.2C70.4 10.2 77.6 13.4 80.6 20.2C88.2 18.2 97.4 24.6 98.6 34.6C99.6 43.2 94.2 51.2 86.4 55.4C83.2 63.6 81.2 74.2 80.6 85.6C71.2 83.8 61 82.8 50 82.6C39 82.8 28.8 83.8 19.4 85.6C18.8 74.2 16.8 63.6 13.6 55.4C5.8 51.2 0.4 43.2 1.4 34.6C2.6 24.6 11.8 18.2 19.4 20.2C22.4 13.4 29.6 10.2 35.4 12.2C37.4 5.4 42.8 1.2 50 1.2ZM18.8 90.4C28.6 88.4 39 87.4 50 87.2C61 87.4 71.4 88.4 81.2 90.4L81.6 101.6C81.6 102.6 80.6 103.2 79.4 103.2H20.6C19.4 103.2 18.4 102.6 18.4 101.6Z";

export function ChefHatMark({ size = 30, color = "#E85D04" }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 100 104" width={size} height={size * 1.04} aria-hidden>
      <path fill={color} d={chefHatPath} />
    </svg>
  );
}

export function Wordmark({ className = "", mark = 30 }: { className?: string; mark?: number }) {
  return (
    <span className={`inline-flex items-center gap-1.5 overflow-visible whitespace-nowrap ${className}`}>
      <ChefHatMark size={mark} />
      <span
        className="wordmark-text font-wordmark tracking-normal text-ink"
        style={{ fontSize: mark * 0.84 }}
      >
        passata
      </span>
    </span>
  );
}

export function FlameIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3s1 3 1 5c1.2-1.2 2-3 2-3 2.5 2.2 4 5 4 8a7 7 0 0 1-14 0c0-2.2.8-4 2.2-5.6C8 9 9 7.2 9 7.2 9.4 8.6 10.2 10 12 10c0-2.4 0-7 0-7z" />
    </Svg>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2H4.5L6 16z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </Svg>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 11.5 12 4l8 7.5" />
      <path d="M7 10.5V20h10v-9.5" />
    </Svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="6" />
      <path d="m16 16 4 4" />
    </Svg>
  );
}

export function PencilIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
    </Svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12h14" />
    </Svg>
  );
}

export function TrophyIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 4h8v6a4 4 0 0 1-8 0V4z" />
      <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M9 18h6M12 14v4" />
    </Svg>
  );
}

const likeCrownPath =
  "M50 1.2C57.2 1.2 62.6 5.4 64.6 12.2C70.4 10.2 77.6 13.4 80.6 20.2C88.2 18.2 97.4 24.6 98.6 34.6C99.6 43.2 94.2 51.2 86.4 55.4C83.2 63.6 81.2 74.2 80.6 85.6C71.2 83.8 61 82.8 50 82.6C39 82.8 28.8 83.8 19.4 85.6C18.8 74.2 16.8 63.6 13.6 55.4C5.8 51.2 0.4 43.2 1.4 34.6C2.6 24.6 11.8 18.2 19.4 20.2C22.4 13.4 29.6 10.2 35.4 12.2C37.4 5.4 42.8 1.2 50 1.2Z";
const likeBandPath =
  "M18.8 90.4C28.6 88.4 39 87.4 50 87.2C61 87.4 71.4 88.4 81.2 90.4L81.6 101.6C81.6 102.6 80.6 103.2 79.4 103.2H20.6C19.4 103.2 18.4 102.6 18.4 101.6Z";

export function HeartIcon({ filled, size = 20, ...props }: IconProps & { filled?: boolean }) {
  const paint = filled ? "#E85D04" : "currentColor";
  return (
    <svg viewBox="-6 -6 112 118" width={size} height={size} aria-hidden {...props}>
      <path
        d={likeCrownPath}
        fill={filled ? paint : "none"}
        stroke={paint}
        strokeWidth={filled ? 0 : 8}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={likeBandPath}
        fill={filled ? paint : "none"}
        stroke={paint}
        strokeWidth={filled ? 0 : 7.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

const openBookLeft =
  "M11.15 6.55C9.4 5.05 7.15 4.45 4.15 4.55C3.45 4.57 2.9 5.12 2.9 5.82V16.85C2.9 17.55 3.45 18.1 4.15 18.12C7.05 18.22 9.35 18.85 11.15 20.35Z";
const openBookRight =
  "M12.85 6.55C14.6 5.05 16.85 4.45 19.85 4.55C20.55 4.57 21.1 5.12 21.1 5.82V16.85C21.1 17.55 20.55 18.1 19.85 18.12C16.95 18.22 14.65 18.85 12.85 20.35Z";

export function CookbookIcon({ filled, size = 20, ...props }: IconProps & { filled?: boolean }) {
  const paint = filled ? "#E85D04" : "currentColor";
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden {...props}>
      <path d={openBookLeft} fill={filled ? paint : "none"} stroke={paint} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" />
      <path d={openBookRight} fill={filled ? paint : "none"} stroke={paint} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M12 6.7v13.4" stroke={filled ? "#FFF8F2" : paint} strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function BookmarkIcon({ filled, ...props }: IconProps & { filled?: boolean }) {
  return (
    <Svg {...props} fill={filled ? "currentColor" : "none"}>
      <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.2L6 20V5a1 1 0 0 1 1-1z" />
    </Svg>
  );
}

export function CommentIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 16.5 4 20l4.2-1.4A8 8 0 1 0 6 16.5z" />
    </Svg>
  );
}

export function ChefHatIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 14v5h10v-5" />
      <path d="M6 14a3 3 0 0 1-1-5.7A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 7 2.3A3 3 0 0 1 18 14H6z" />
    </Svg>
  );
}

export function ListIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 7h12M8 12h12M8 17h12" />
      <path d="M4 7h.01M4 12h.01M4 17h.01" />
    </Svg>
  );
}

export function GroceryIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 8h12l-1 12H7L6 8z" />
      <path d="M9 8V7a3 3 0 0 1 6 0v1" />
    </Svg>
  );
}

export function LeafIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 19c8-1 13-7 14-14-7 1-13 6-14 14z" />
      <path d="M5 19c3-4 7-7 12-9" />
    </Svg>
  );
}

export function BeefIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 14c-2-1-3-3-3-5 0-3 3-6 8-6 4 0 7 2 8 5 1 3-1 6-4 7" />
      <path d="M8 14c1 3 3 5 6 5 2 0 4-1 5-3" />
      <circle cx="10" cy="9" r="1" />
    </Svg>
  );
}

export function MilkIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 3h8l1 4H7l1-4z" />
      <path d="M7 7h10v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V7z" />
    </Svg>
  );
}

export function ArchiveIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 7h16v3H4z" />
      <path d="M6 10v9h12v-9" />
      <path d="M10 14h4" />
    </Svg>
  );
}

export function CroissantIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 14c2-6 6-9 8-9s6 3 8 9" />
      <path d="M6 14c1 3 3 5 6 5s5-2 6-5" />
      <path d="M9 8.5c.5 2 1 4 1 6M15 8.5c-.5 2-1 4-1 6" />
    </Svg>
  );
}

export function FlaskIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 3h6" />
      <path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 18l-5-9V3" />
    </Svg>
  );
}

export function SnowflakeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3v18M5 7l14 10M19 7 5 17" />
    </Svg>
  );
}

export function PackageIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8 12 4l8 4-8 4-8-4z" />
      <path d="M4 8v8l8 4 8-4V8" />
      <path d="M12 12v8" />
    </Svg>
  );
}

export function StepsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 6h4v4H5zM5 14h4v4H5z" />
      <path d="M12 8h7M12 16h7" />
    </Svg>
  );
}

export function UtensilsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 3v8M6 3v4a2 2 0 0 0 4 0V3M8 11v10M16 3v18M16 3c2 2 2 5 0 6" />
    </Svg>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.2 2.2M15.8 15.8 18 18M18 6l-2.2 2.2M8.2 15.8 6 18" />
    </Svg>
  );
}

export function TimerIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="13" r="7" />
      <path d="M12 13V9M9 3h6M18 6l1.5-1.5" />
    </Svg>
  );
}

export function AwardIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="9" r="5" />
      <path d="m8.5 13 1 7 2.5-1.6L14.5 20l1-7" />
    </Svg>
  );
}

export function MicIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" />
    </Svg>
  );
}

export function CitrusIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="13" r="7" />
      <path d="M12 6c.4-2 1.6-3 3-3M12 13V6M8.5 10.5 12 13l3.5-2.5M8.5 15.5 12 13l3.5 2.5" />
    </Svg>
  );
}

export function PepperIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M13 4c0 2-1 3-2 3 2 2 3 5 3 8a4 4 0 0 1-8 0c0-4 2-7 5-9" />
      <path d="M13 4c1.5 0 3 1 3 2" />
    </Svg>
  );
}

export function RemixIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 7h9l-2-2M17 17H8l2 2" />
      <path d="M16 7a6 6 0 0 1 0 10M8 17a6 6 0 0 1 0-10" />
    </Svg>
  );
}

export function SendIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 12 20 4l-6 16-2.5-6.5L4 12z" />
    </Svg>
  );
}

export function MessageIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 6h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H9l-4 3v-3H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" />
    </Svg>
  );
}

export function ChevronIcon({ dir = "left", ...props }: IconProps & { dir?: "left" | "right" }) {
  return (
    <Svg {...props}>
      <path d={dir === "left" ? "M14 6 8 12l6 6" : "M10 6l6 6-6 6"} />
    </Svg>
  );
}

export function MoreIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="6" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function VolumeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
      <path d="M16 9a5 5 0 0 1 0 6" />
      <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />
    </Svg>
  );
}

export function VolumeOffIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
      <path d="m16 9 5 5" />
      <path d="m21 9-5 5" />
    </Svg>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </Svg>
  );
}

export function GripIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="7" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15" cy="7" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="9" cy="17" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15" cy="17" r="0.9" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 7.2v9.6l8-4.8-8-4.8z" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 6.5h2.6v11H8zM13.4 6.5H16v11h-2.6z" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v1.5M12 19.5V21M4.9 4.9l1.1 1.1M18 18l1.1 1.1M3 12h1.5M19.5 12H21M4.9 19.1 6 18M18 6l1.1-1.1" />
    </Svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M16.5 13.5A6.5 6.5 0 0 1 10 4.2 7 7 0 1 0 19.8 14a6.4 6.4 0 0 1-3.3-.5z" />
    </Svg>
  );
}

export function MonitorIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="4.5" width="17" height="12" rx="1.5" />
      <path d="M8 20h8M12 16.5V20" />
    </Svg>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z" />
      <path d="M10.2 3.8h3.6l.4 2.1 1.8.8 1.8-1.2 2.5 2.5-1.2 1.8.8 1.8 2.1.4v3.6l-2.1.4-.8 1.8 1.2 1.8-2.5 2.5-1.8-1.2-1.8.8-.4 2.1h-3.6l-.4-2.1-1.8-.8-1.8 1.2-2.5-2.5 1.2-1.8-.8-1.8-2.1-.4V10.2l2.1-.4.8-1.8-1.2-1.8 2.5-2.5 1.8 1.2 1.8-.8z" />
    </Svg>
  );
}

export function LinkIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M10 13a5 5 0 0 0 7.07 0l1.41-1.41a5 5 0 0 0-7.07-7.07L10 5.93" />
      <path d="M14 11a5 5 0 0 0-7.07 0L5.5 12.41a5 5 0 0 0 7.07 7.07L14 18.07" />
    </Svg>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path d="M5 15V6.5A1.5 1.5 0 0 1 6.5 5H15" />
    </Svg>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 4v10" />
      <path d="M8.5 7.5 12 4l3.5 3.5" />
      <path d="M6 12.5V18a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 18v-5.5" />
    </Svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12.5 9.5 17 19 7.5" />
    </Svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function ExpandIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M15 3h6v6" />
      <path d="M9 21H3v-6" />
      <path d="M21 3l-7 7" />
      <path d="M3 21l7-7" />
    </Svg>
  );
}

export function CollapseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 14h6v6" />
      <path d="M20 10h-6V4" />
      <path d="M14 10l7-7" />
      <path d="M3 21l7-7" />
    </Svg>
  );
}

export function CropIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 3v15h15" />
      <path d="M3 6h15v15" />
    </Svg>
  );
}

export function RotateIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M21 12a9 9 0 1 1-3-6.7" />
      <path d="M21 4v5h-5" />
    </Svg>
  );
}

export function RefreshIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M21 12a9 9 0 1 1-2.6-6.3" />
      <path d="M21 4v5h-5" />
    </Svg>
  );
}

export function FlipIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3v18" />
      <path d="M8 7 4 12l4 5" />
      <path d="m16 7 4 5-4 5" />
    </Svg>
  );
}

export function ScissorsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="6" cy="7" r="2.2" />
      <circle cx="6" cy="17" r="2.2" />
      <path d="M8 8.5 20 18M8 15.5 20 6" />
    </Svg>
  );
}

export function ImageIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.4" />
      <path d="m7.5 16.5 3.2-3.4 2.3 2.3 2.2-2.6 3.3 3.7" />
    </Svg>
  );
}

export function SlidersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8h16M4 16h16" />
      <circle cx="9" cy="8" r="2" />
      <circle cx="15" cy="16" r="2" />
    </Svg>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
    </Svg>
  );
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 19V5" />
      <path d="m6 11 6-6 6 6" />
    </Svg>
  );
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 5v14" />
      <path d="m6 13 6 6 6-6" />
    </Svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 7h16" />
      <path d="M9 7V5h6v2" />
      <path d="M7 7l1 13h8l1-13" />
    </Svg>
  );
}
