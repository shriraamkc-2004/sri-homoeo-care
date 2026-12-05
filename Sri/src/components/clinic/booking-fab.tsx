import { CalendarPlus } from "lucide-react";
import type { Locale } from "@/lib/i18n";

interface BookingFabProps {
  locale: Locale;
  hidden?: boolean;
  onClick: () => void;
}

export function BookingFab({ locale, hidden = false, onClick }: BookingFabProps) {
  if (hidden) return null;

  const label = locale === "ta" ? "ஆலோசனை முன்பதிவு" : "Book Consultation";

  return (
    <div className="fixed right-5 bottom-5 z-40 sm:right-6 sm:bottom-6">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className="btn-mayfly inline-flex h-12 items-center gap-2.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-lg ring-1 ring-primary/35 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-5 sm:text-sm"
      >
        <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>
    </div>
  );
}
