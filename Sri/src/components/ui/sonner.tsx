import { useEffect, useState } from "react";
import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/lib/theme-context";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <Sonner
      theme={resolvedTheme}
      closeButton
      duration={3600}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast rounded-[10px] border border-border bg-card text-foreground shadow-lg font-sans",
          title: "text-xs font-semibold text-foreground sm:text-sm",
          description: "text-xs text-muted-foreground",
          actionButton:
            "rounded-[8px] bg-primary text-primary-foreground text-xs font-semibold px-2.5 py-1",
          cancelButton:
            "rounded-[8px] bg-secondary text-secondary-foreground text-xs font-medium px-2.5 py-1",
          closeButton: "border border-border bg-card text-muted-foreground hover:text-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
