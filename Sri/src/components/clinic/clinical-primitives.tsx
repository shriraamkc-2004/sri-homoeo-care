import { useState, type CSSProperties, type ReactNode } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Info,
  Lock,
  Monitor,
  Moon,
  Sun,
  TrendingUp,
} from "lucide-react";
import { useTheme, type ThemeMode } from "@/lib/theme-context";
import { cn } from "@/lib/utils";
import type { AppointmentStatus, NotificationItem } from "@/lib/clinic-store";

/* ==================== 1. Accessible Light / Dark / System Switcher (doniaskima/fresh-panther-60) ==================== */
export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { mode, resolvedTheme, clockwiseHalfTurns, setMode } = useTheme();
  const isDark = resolvedTheme === "dark";

  // Synchronized clockwise-only orbital rotation (0turn -> 0.5turn -> 1turn -> 1.5turn...)
  const domeStyle = {
    "--fp-rotation": `${clockwiseHalfTurns * 0.5}turn`,
  } as CSSProperties;

  const horizonToggle = (isCompactDome: boolean) => (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={() => setMode(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
      className={cn(
        "theme-toggle-switch shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        !isCompactDome && "theme-toggle-switch--expanded",
      )}
    >
      <span className="fresh-panther-stage" aria-hidden="true">
        <span
          style={domeStyle}
          className={cn("fresh-panther-dome", isCompactDome && "fresh-panther-dome--compact")}
        />
        <span className="fresh-panther-horizon" />
      </span>
      {!isCompactDome && (
        <span className="text-xs font-medium text-foreground whitespace-nowrap">
          {isDark ? "Dark" : "Light"}
        </span>
      )}
    </button>
  );

  if (compact) {
    return horizonToggle(true);
  }

  const options: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {horizonToggle(false)}

      <div
        role="radiogroup"
        aria-label="Theme preference"
        className="inline-flex items-center gap-0.5 rounded-[10px] border border-border bg-secondary/70 p-0.5 shrink-0"
      >
        {options.map(({ value, label, icon: Icon }) => {
          const active = mode === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setMode(value)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0",
                active
                  ? "bg-card text-foreground shadow-xs border border-border/80"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", active && "text-primary")} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== 2. Uiverse strange-frog-14 / serious-wolverine-26 Checkbox ==================== */
export function TactileCheckbox({
  id,
  checked,
  onChange,
  label,
  sublabel,
  required,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  sublabel?: string;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-border bg-card/60 p-3 transition-colors hover:border-primary/45"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        required={required}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors",
          checked
            ? "border-primary bg-primary text-primary-foreground check-pop-active"
            : "border-input bg-background",
        )}
      >
        {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
      </span>
      <span className="min-w-0 flex-1 text-xs leading-5 text-foreground">
        <span className="font-medium">
          {label}
          {required && <span className="ml-1 text-crimson">*</span>}
        </span>
        {sublabel && (
          <span className="mt-0.5 block text-[11px] text-muted-foreground">{sublabel}</span>
        )}
      </span>
    </label>
  );
}

/* ==================== 3. Uiverse young-horse-7 Tactile Radio Card ==================== */
export function ChannelRadioCard({
  selected,
  onSelect,
  title,
  subtitle,
  icon,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 rounded-[10px] border p-3.5 text-left transition-all duration-150",
        selected
          ? "border-primary bg-accent/80 ring-1 ring-primary/40"
          : "border-border bg-card hover:border-primary/40",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
          selected ? "border-primary bg-primary" : "border-muted-foreground/50 bg-background",
        )}
      >
        {selected && <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {icon}
          <span>{title}</span>
        </div>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </div>
    </button>
  );
}

/* ==================== 4. Uiverse tough-lionfish-7 Accessible Switch ==================== */
export function TactileSwitch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
          checked ? "border-primary bg-primary" : "border-border bg-secondary",
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 rounded-full bg-card shadow-xs transition-transform",
            checked ? "translate-x-5" : "translate-x-1",
          )}
        />
      </button>
    </div>
  );
}

/* ==================== 5. Uiverse chilly-swan-51 / white-cat-50 / bright-vampirebat-47 Loaders ==================== */
export function ClinicalSpinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium">
      <span className="spinner-clinical" aria-hidden="true" />
      {label && <span>{label}</span>}
    </span>
  );
}

export function UploadProgressBar({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div
      role="progressbar"
      aria-label="Processing upload"
      className="progress-vampirebat h-1.5 w-full overflow-hidden rounded-full bg-secondary"
    />
  );
}

/* ==================== 6. Uiverse curvy-starfish-3 Accessible Tooltip ==================== */
export function ClinicalTooltip({ content, children }: { content: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          className="animate-clinical-in pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-60 -translate-x-1/2 rounded-[10px] border border-border bg-popover px-3 py-2 text-xs leading-relaxed text-popover-foreground shadow-lg"
        >
          {content}
        </span>
      )}
    </span>
  );
}

/* ==================== 7. Uiverse ugly-stingray-77 Copy Action ==================== */
export function CopyChipButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof navigator !== "undefined" && navigator.clipboard) {
          void navigator.clipboard.writeText(value);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-border bg-card px-2.5 text-xs font-medium text-foreground whitespace-nowrap shrink-0"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-success" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-primary" />
      )}
      <span className="tabular-clinical">{copied ? "Copied" : (label ?? value)}</span>
    </button>
  );
}

/* ==================== 8. Uiverse gentle-penguin-44 3D Isometric Footer Socials (STRICTLY WhatsApp + Instagram ONLY) ==================== */
export const CLINIC_WHATSAPP_NUMBER = "916385486319";
export const CLINIC_WHATSAPP_DISPLAY = "+91 63854 86319";

export function buildClinicWhatsAppUrl(
  message = "Hello Dr. Sriindhuja C, I would like information about online homoeopathic consultations.",
): string {
  return `https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function GentlePenguinSocial({ type }: { type: "whatsapp" | "instagram" }) {
  const isWhatsApp = type === "whatsapp";
  const href = isWhatsApp ? buildClinicWhatsAppUrl() : "https://instagram.com/srihomoeocare";
  const ariaLabel = isWhatsApp
    ? `Message Sri Homoeo Care on WhatsApp (${CLINIC_WHATSAPP_DISPLAY})`
    : "Follow Sri Homoeo Care on Instagram (@srihomoeocare)";

  return (
    <div className={cn("gp-tooltip-container", isWhatsApp ? "gp-whatsapp" : "gp-instagram")}>
      {/* Floating Profile Preview Tooltip Card */}
      <div className="gp-tooltip" role="presentation">
        <div className="gp-profile">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-border bg-white p-0.5">
              <img
                src="/sri-homeo-care-logo.png"
                alt="Sri Homoeo Care"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 text-left">
              <p className="truncate font-display text-xs font-bold text-foreground">
                Sri Homoeo Care
              </p>
              <p className="tabular-clinical truncate font-mono text-[11px] font-medium text-primary">
                {isWhatsApp ? CLINIC_WHATSAPP_DISPLAY : "@srihomoeocare"}
              </p>
            </div>
          </div>
          <p className="mt-2 border-t border-border/70 pt-1.5 text-left text-[10px] text-muted-foreground">
            {isWhatsApp
              ? "Direct WhatsApp Clinic · 6:00–8:00 PM IST"
              : "Dr. Sriindhuja C · BHMS, MSc · Reg. No: 9496"}
          </p>
        </div>
      </div>

      {/* 3D Isometric 5-Layer Stacked Icon */}
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        className="gp-icon-link focus-visible:ring-2 focus-visible:ring-ring rounded-[10px]"
      >
        <div className="gp-layer" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span className="gp-face">
            {isWhatsApp ? (
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.8 14.01c-.24.69-1.42 1.32-1.95 1.4-.5.08-1.13.11-1.83-.11-.42-.13-.96-.31-1.66-.61-2.91-1.26-4.81-4.2-4.96-4.39-.14-.2-1.19-1.58-1.19-3.02 0-1.44.75-2.14 1.02-2.43.27-.29.58-.36.78-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.02.9 2.17.07.15.12.32.02.51-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.26 1.64 2.04 1.13 1 2.08 1.32 2.38 1.46.29.15.46.12.63-.07.17-.2.73-.85.93-1.14.19-.29.39-.24.65-.15.27.1 1.7.8 1.99.95.29.15.49.22.56.34.07.12.07.7-.17 1.39Z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
                <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6Zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
              </svg>
            )}
          </span>
        </div>
        <span className="gp-label" aria-hidden="true">
          {isWhatsApp ? "WhatsApp" : "Instagram"}
        </span>
      </a>
    </div>
  );
}

export function SocialFooterButtons() {
  return (
    <div className="flex flex-wrap items-center gap-6 pt-3 pb-4">
      <div className="flex items-center gap-5">
        <GentlePenguinSocial type="whatsapp" />
        <GentlePenguinSocial type="instagram" />
      </div>
      <div className="text-xs text-muted-foreground">
        <span className="block font-medium text-foreground">WhatsApp Clinic Desk</span>
        <a
          href={buildClinicWhatsAppUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className="tabular-clinical font-mono text-[11px] text-primary hover:underline"
        >
          {CLINIC_WHATSAPP_DISPLAY}
        </a>
      </div>
    </div>
  );
}

/* ==================== 9. ForgeUI @forgeui/storagegauge ==================== */
export function StorageGauge({
  label,
  current,
  max,
  unit,
  tone = "primary",
}: {
  label: string;
  current: number;
  max: number;
  unit: string;
  tone?: "primary" | "crimson";
}) {
  const pct = Math.min(100, Math.round((current / Math.max(1, max)) * 100));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-clinical text-muted-foreground">
          {current} / {max} {unit} ({pct}%)
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-200",
            tone === "crimson" || pct >= 90 ? "bg-crimson" : "bg-primary",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ==================== 10. ForgeUI @forgeui/emptyproject & @forgeui/emptyschedule ==================== */
export function EmptyStateCard({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[10px] border border-dashed border-border bg-surface/60 px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[10px] border border-border bg-card text-primary">
        {icon}
      </div>
      <h4 className="font-display text-base font-semibold text-foreground">{title}</h4>
      <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/* ==================== 11. ForgeUI @forgeui/stats03 ==================== */
export function StatKpiCard({
  label,
  value,
  meta,
  accent = "default",
}: {
  label: string;
  value: string | number;
  meta: string;
  accent?: "default" | "gold" | "crimson";
}) {
  return (
    <div className="clinical-hairline-card p-4 sm:p-5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={cn(
          "tabular-clinical mt-2 text-2xl font-bold tracking-tight sm:text-3xl",
          accent === "gold" && "text-primary",
          accent === "crimson" && "text-crimson",
          accent === "default" && "text-foreground",
        )}
      >
        {value}
      </p>
      <p className="mt-1.5 text-xs text-muted-foreground">{meta}</p>
    </div>
  );
}

/* ==================== 12. ForgeUI @forgeui/trendlines (Zero-Bloat SVG Sparkline) ==================== */
export function TrendlineCard({
  title,
  metric,
  deltaLabel,
  points,
}: {
  title: string;
  metric: string;
  deltaLabel: string;
  points: number[];
}) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = Math.max(max - min, 1);
  const coords = points
    .map((p, i) => {
      const x = (i / Math.max(points.length - 1, 1)) * 180;
      const y = 44 - ((p - min) / range) * 36;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="clinical-hairline-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="tabular-clinical mt-1 text-2xl font-bold text-foreground">{metric}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-primary">
            <TrendingUp className="h-3.5 w-3.5" />
            {deltaLabel}
          </p>
        </div>
        <svg viewBox="0 0 180 48" className="h-12 w-36 shrink-0" aria-hidden="true">
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-primary"
            points={coords}
          />
        </svg>
      </div>
    </div>
  );
}

/* ==================== 13. ForgeUI @forgeui/pagescan (Clinical Document / Rx Preview Frame) ==================== */
export function PageScanViewer({
  title,
  subtitle,
  versionLabel,
  lockedRetention = false,
  children,
  footerActions,
}: {
  title: string;
  subtitle: string;
  versionLabel?: string;
  lockedRetention?: boolean;
  children: ReactNode;
  footerActions?: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-border bg-card text-primary">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{title}</p>
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {versionLabel && (
            <span className="tabular-clinical font-semibold text-primary">{versionLabel}</span>
          )}
          {lockedRetention && (
            <ClinicalTooltip content="Medical documents cannot be deleted by patients to preserve clinical continuity and legal retention compliance.">
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5" />
                Retained
              </span>
            </ClinicalTooltip>
          )}
        </div>
      </div>
      <div className="p-5">{children}</div>
      {footerActions && (
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border bg-surface/60 px-5 py-3">
          {footerActions}
        </div>
      )}
    </div>
  );
}

/* ==================== 14. ForgeUI @forgeui/export-flow ==================== */
export function ExportFlowCard({
  title,
  description,
  buttonLabel,
  onExport,
}: {
  title: string;
  description: string;
  buttonLabel: string;
  onExport: () => void;
}) {
  const [exporting, setExporting] = useState(false);
  return (
    <div className="clinical-hairline-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
      <div className="min-w-0">
        <h4 className="font-display text-sm font-semibold text-foreground">{title}</h4>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <button
        type="button"
        disabled={exporting}
        onClick={() => {
          setExporting(true);
          setTimeout(() => {
            onExport();
            setExporting(false);
          }, 400);
        }}
        className="btn-eagle-outline inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-border bg-card px-4 text-xs font-semibold text-foreground whitespace-nowrap shrink-0"
      >
        {exporting ? (
          <ClinicalSpinner label="Preparing…" />
        ) : (
          <>
            <Download className="h-3.5 w-3.5 text-primary" />
            {buttonLabel}
          </>
        )}
      </button>
    </div>
  );
}

/* ==================== 15. ForgeUI @forgeui/bankcard (UPI / Delivery Billing Card) ==================== */
export function BankPaymentCard({
  eyebrow,
  title,
  reference,
  amount,
  metaLeft,
  metaRight,
}: {
  eyebrow: string;
  title: string;
  reference: string;
  amount: string;
  metaLeft: string;
  metaRight: string;
}) {
  return (
    <div className="clinical-cta-ambient rounded-[10px] border border-primary/35 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-primary">{eyebrow}</p>
          <p className="mt-1 font-display text-base font-bold text-foreground">{title}</p>
        </div>
        <p className="tabular-clinical text-xl font-bold text-foreground">{amount}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3 text-xs text-muted-foreground">
        <span className="tabular-clinical">{reference}</span>
        <span>
          {metaLeft} · {metaRight}
        </span>
      </div>
    </div>
  );
}

/* ==================== 16. ForgeUI @forgeui/notification-stack ==================== */
export function NotificationStack({
  items,
  onMarkRead,
}: {
  items: NotificationItem[];
  onMarkRead: (id: string) => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyStateCard
        icon={<Info className="h-5 w-5" />}
        title="No notifications in this filter"
        description="Appointment reminders (2 hours & 15 minutes prior), prescription notices, delivery updates, and security alerts appear here."
      />
    );
  }

  return (
    <div className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            "flex flex-col justify-between gap-3 p-4 transition-colors sm:flex-row sm:items-start",
            !item.read && "bg-accent/35",
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-semibold text-primary">{item.category}</span>
              <span aria-hidden="true">·</span>
              <span>{item.channelUsed}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-clinical">
                {new Date(item.createdAt).toLocaleString("en-IN", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <p className="mt-1 text-sm font-semibold text-foreground">{item.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.message}</p>
          </div>
          {!item.read && (
            <button
              type="button"
              onClick={() => onMarkRead(item.id)}
              className="btn-eagle-outline inline-flex h-8 items-center rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground whitespace-nowrap shrink-0"
            >
              Mark read
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/* ==================== 17. Queue & Clinical Status Label (Color-Blind Safe) ==================== */
export function QueueStatusLabel({ status }: { status: AppointmentStatus }) {
  const styles: Record<AppointmentStatus, string> = {
    Booked: "bg-info-bg text-info border-info/25",
    Waiting: "bg-warning-bg text-warning border-warning/30",
    "In Consultation": "bg-primary/15 text-primary border-primary/35",
    "Call Not Answered": "bg-warning-bg text-warning border-warning/35",
    Completed: "bg-success-bg text-success border-success/30",
    "Prescription Ready": "bg-success-bg text-success border-success/35",
    Cancelled: "bg-secondary text-muted-foreground border-border",
    "No-Show": "bg-crimson/12 text-crimson border-crimson/30",
    Rescheduled: "bg-info-bg text-info border-info/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[8px] border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0",
        styles[status],
      )}
    >
      {status}
    </span>
  );
}
