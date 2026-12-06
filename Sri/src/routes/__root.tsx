import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { ArrowLeft, Home, ShieldAlert } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { PRE_PAINT_THEME_SCRIPT, ThemeProvider } from "@/lib/theme-context";
import { PrescriptionPrintPortal } from "@/components/clinic/prescription-print-portal";
import { NetworkStatusBanner } from "@/components/clinic/network-status-banner";

import "../styles.css";
import appCss from "../styles.css?url";
import { reportAppError as reportLovableError } from "../lib/error-reporting";

/**
 * Branded 404 screen adapted from @forgeui/not-found04
 */
function NotFoundComponent() {
  return (
    <div className="clinical-hero-ambient flex min-h-screen items-center justify-center px-4 py-16">
      <div className="clinical-hairline-card w-full max-w-lg p-8 text-center sm:p-10">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-[10px] border border-border bg-white p-1.5">
          <img
            src="/sri-homeo-care-logo.png"
            alt="Sri Homoeo Care"
            className="h-full w-full object-contain"
          />
        </div>
        <p className="tabular-clinical text-xs font-medium tracking-wider text-primary">
          Error 404 · Sri Homoeo Care
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The page you requested does not exist or may have moved. Return to the main clinic hub to
          book an online evening consultation or sign in to your care workspace.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="btn-mayfly inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-semibold text-primary-foreground whitespace-nowrap shrink-0"
          >
            <Home className="h-4 w-4" />
            Return Home
          </Link>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="btn-eagle-outline inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-border bg-card px-5 text-sm font-medium text-foreground whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="clinical-hero-ambient flex min-h-screen items-center justify-center px-4 py-16">
      <div className="clinical-hairline-card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[10px] border border-crimson/30 bg-crimson/10 text-crimson">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-semibold tracking-tight text-foreground">
          This page could not be loaded
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          An unexpected error interrupted this screen. You can retry safely or return home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn-mayfly inline-flex h-10 items-center justify-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Try Again
          </button>
          <a
            href="/"
            className="btn-eagle-outline inline-flex h-10 items-center justify-center rounded-[10px] border border-border bg-card px-4 text-sm font-medium text-foreground"
          >
            Go Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => {
    const rawAppUrl = import.meta.env["VITE_APP_URL"];
    const canonicalBase = typeof rawAppUrl === "string" ? rawAppUrl.trim().replace(/\/+$/, "") : "";
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Sri Homoeo Care | Cure at the Core" },
        {
          name: "description",
          content:
            "Personalised online homoeopathic care with Dr. Sriindhuja C, BHMS, MSc (Psychology). Daily 6:00–8:00 PM IST consultations, live queue tracking, and digital prescriptions.",
        },
        { name: "author", content: "Sri Homoeo Care" },
        { name: "robots", content: "index, follow" },
        { property: "og:site_name", content: "Sri Homoeo Care" },
        { property: "og:title", content: "Sri Homoeo Care | Cure at the Core" },
        {
          property: "og:description",
          content:
            "Online homoeopathic consultations with Dr. Sriindhuja C. Book 15-minute evening slots (6:00–8:00 PM IST), track tokens, and manage digital prescriptions.",
        },
        { property: "og:type", content: "website" },
        ...(canonicalBase ? [{ property: "og:url", content: `${canonicalBase}/` }] : []),
        { property: "og:image", content: "/sri-homeo-care-logo.png" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "Sri Homoeo Care | Cure at the Core" },
        {
          name: "twitter:description",
          content:
            "Personalised online homoeopathic care with Dr. Sriindhuja C (BHMS, MSc Psychology). Daily 6:00–8:00 PM IST consultations and digital prescriptions.",
        },
        { name: "twitter:image", content: "/sri-homeo-care-logo.png" },
        { name: "theme-color", content: "#D4AF37" },
        { name: "mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-title", content: "Sri Homoeo" },
      ],
      links: [
        ...(canonicalBase ? [{ rel: "canonical", href: `${canonicalBase}/` }] : []),
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Tamil:wght@400;500;600;700&family=Sora:wght@500;600;700;800&display=swap",
        },
        {
          rel: "stylesheet",
          href: import.meta.env.DEV ? `${appCss}${appCss.includes("?") ? "&" : "?"}direct` : appCss,
        },
        { rel: "icon", href: "/sri-homeo-care-logo.png", type: "image/png" },
        { rel: "apple-touch-icon", href: "/favicon.png" },
        { rel: "manifest", href: "/manifest.json" },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const CLINIC_STRUCTURED_DATA = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "MedicalClinic",
  name: "Sri Homoeo Care",
  description:
    "Personalised online homoeopathic care with Dr. Sriindhuja C, BHMS, MSc (Psychology). Daily evening telehealth consultations (6:00–8:00 PM IST), live queue tracking, and digital prescriptions.",
  medicalSpecialty: "Homeopathic",
  openingHours: "Mo-Su 18:00-20:00",
  availableService: {
    "@type": "MedicalTherapy",
    name: "Online Homoeopathic Consultation",
  },
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: CLINIC_STRUCTURED_DATA }}
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: PRE_PAINT_THEME_SCRIPT }}
        />
      </head>
      <body suppressHydrationWarning>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <Outlet />
        <PrescriptionPrintPortal />
        <NetworkStatusBanner />
        <Toaster richColors position="top-right" />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
