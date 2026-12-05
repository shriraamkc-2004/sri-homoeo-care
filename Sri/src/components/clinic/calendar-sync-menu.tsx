import { useEffect, useId, useRef, useState } from "react";
import {
  Calendar,
  CalendarPlus,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import type { AppointmentEntity } from "@/lib/clinic-store";
import type { Locale } from "@/lib/i18n";
import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  downloadAppointmentIcs,
  formatCalendarClipboardText,
} from "@/lib/calendar-sync";
import { cn } from "@/lib/utils";

interface CalendarSyncMenuProps {
  appointment: AppointmentEntity;
  locale: Locale;
  placement?: "top" | "bottom";
}

export function CalendarSyncMenu({
  appointment,
  locale,
  placement = "top",
}: CalendarSyncMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recentlySynced, setRecentlySynced] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();
  const isTa = locale === "ta";

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const googleUrl = buildGoogleCalendarUrl(appointment);
  const outlookUrl = buildOutlookCalendarUrl(appointment);

  const markSynced = () => {
    setRecentlySynced(true);
    window.setTimeout(() => setRecentlySynced(false), 2600);
  };

  const handleDownloadIcs = () => {
    const filename = downloadAppointmentIcs(appointment);
    markSynced();
    toast.success(
      isTa
        ? `${filename} பதிவிறக்கம் செய்யப்பட்டது (30 & 15 நிமிட நினைவூட்டல்களுடன்).`
        : `Downloaded ${filename} with 30-min & 15-min calendar reminders.`,
    );
    setOpen(false);
  };

  const handleCopyDetails = async () => {
    const text = formatCalendarClipboardText(appointment);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(isTa ? "ஆலோசனை விவரம் நகலெடுக்கப்பட்டது." : "Consultation details copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(isTa ? "நகலெடுக்க முடியவில்லை." : "Unable to copy to clipboard.");
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        className={cn(
          "btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border bg-surface px-2.5 text-xs font-medium text-foreground whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open ? "border-primary/60 bg-accent/60" : "border-border",
        )}
      >
        {recentlySynced ? (
          <Check className="h-3.5 w-3.5 text-success" />
        ) : (
          <CalendarPlus className="h-3.5 w-3.5 text-primary" />
        )}
        <span>
          {recentlySynced
            ? isTa
              ? "ஒத்திசைக்கப்பட்டது"
              : "Calendar Synced"
            : isTa
              ? "காலெண்டரில் சேர்"
              : "Sync Calendar"}
        </span>
        <ChevronDown
          className={cn(
            "h-3 w-3 text-muted-foreground transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={isTa ? "காலெண்டர் ஒத்திசைவு விருப்பங்கள்" : "Calendar sync options"}
          className={cn(
            "animate-clinical-in absolute z-40 w-64 max-w-[calc(100vw-2rem)] rounded-[10px] border border-border bg-popover p-1.5 text-popover-foreground shadow-lg",
            placement === "bottom"
              ? "right-0 top-full mt-2 sm:left-0 sm:right-auto"
              : "left-0 bottom-full mb-2",
          )}
        >
          <div className="border-b border-border/70 px-2.5 py-2">
            <p className="font-display text-xs font-semibold text-foreground">
              {isTa ? "தனிப்பட்ட காலெண்டரில் சேர்" : "Add to Personal Calendar"}
            </p>
            <p className="tabular-clinical mt-0.5 text-[11px] text-muted-foreground">
              {appointment.token} · {appointment.date}
            </p>
          </div>

          <div className="mt-1 space-y-0.5">
            <a
              role="menuitem"
              href={googleUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                markSynced();
                setOpen(false);
                toast.success(
                  isTa ? "Google Calendar திறக்கப்படுகிறது..." : "Opening Google Calendar event...",
                );
              }}
              className="flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            >
              <span className="inline-flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                <span>Google Calendar</span>
              </span>
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            </a>

            <button
              type="button"
              role="menuitem"
              onClick={handleDownloadIcs}
              className="flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Download className="h-3.5 w-3.5 text-primary" />
                <span>Apple / iCal (.ics)</span>
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">.ICS</span>
            </button>

            <a
              role="menuitem"
              href={outlookUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                markSynced();
                setOpen(false);
                toast.success(
                  isTa ? "Outlook Calendar திறக்கப்படுகிறது..." : "Opening Outlook Calendar event...",
                );
              }}
              className="flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            >
              <span className="inline-flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 text-info" />
                <span>Outlook Calendar</span>
              </span>
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            </a>

            <div className="my-1 border-t border-border/70" />

            <button
              type="button"
              role="menuitem"
              onClick={handleCopyDetails}
              className="flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:bg-accent focus-visible:outline-none cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copied
                    ? isTa
                      ? "நகலெடுக்கப்பட்டது"
                      : "Copied Details"
                    : isTa
                      ? "நிகழ்வு விவரத்தை நகலெடு"
                      : "Copy Event Details"}
                </span>
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
