import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";

/**
 * Unobtrusive offline banner that remains completely hidden while online
 * and alerts users cleanly when their internet connection drops.
 */
export function NetworkStatusBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => {
      setIsOffline((wasOffline) => {
        if (wasOffline) {
          toast.success("Connection restored", {
            description: "You are back online. Clinic updates will sync automatically.",
          });
        }
        return false;
      });
    };

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOffline(true);
    }

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-[10px] border border-amber-500/40 bg-card/95 px-4 py-2.5 text-sm font-medium text-foreground shadow-lg backdrop-blur"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <span>You appear to be offline. Changes will sync once your connection returns.</span>
    </div>
  );
}
