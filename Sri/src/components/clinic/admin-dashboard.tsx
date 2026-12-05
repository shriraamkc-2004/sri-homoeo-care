import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  CheckCircle2,
  Download,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  EVENING_SLOTS,
  getIstTodayString,
  useClinicStore,
  type UserAccount,
} from "@/lib/clinic-store";
import { LanguageSwitcher } from "@/components/clinic/landing/header";
import { AccessibilityMenu } from "@/components/clinic/accessibility-menu";
import { ThemeSwitcher } from "@/components/clinic/clinical-primitives";
import { PatientRecordSearchBar } from "@/components/clinic/patient-record-search-bar";
import { AdminPharmacyPanel } from "@/components/clinic/admin-pharmacy-panel";
import {
  AdminPatientsPanel,
  AdminSchedulePanel,
} from "@/components/clinic/admin-operations-panels";
import {
  AdminBillingFeedbackPanel,
  AdminGovernancePanel,
} from "@/components/clinic/admin-billing-governance";
import { AdminDoctorFeedbackVault } from "@/components/clinic/admin-doctor-feedback-vault";
import { AdminSmsAutomationPanel } from "@/components/clinic/admin-sms-automation-panel";
import { AdminSystemSettingsPanel } from "@/components/clinic/admin-system-settings-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type AdminNavSection =
  | "overview"
  | "pharmacy"
  | "schedule"
  | "patients"
  | "billing"
  | "sms"
  | "feedback"
  | "governance"
  | "settings";

interface AdminDashboardProps {
  activeUser: UserAccount;
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  onReturnToWebsite: () => void;
  onSignOut: () => void;
  initialSection?: AdminNavSection;
  onSwitchToDoctorConsole?: () => void;
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatShortDay(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00+05:30`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

export function AdminDashboard({
  activeUser,
  locale,
  onChangeLocale,
  onReturnToWebsite,
  onSignOut,
  initialSection,
  onSwitchToDoctorConsole,
}: AdminDashboardProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);

  const [activeSection, setActiveSection] = useState<AdminNavSection>(initialSection ?? "overview");
  const [focusedPatientId, setFocusedPatientId] = useState<string | null>(null);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection]);

  const sealedFeedbackCount = useMemo(
    () => store.appointments.filter((a) => Boolean(a.feedback)).length,
    [store.appointments],
  );

  // Core Operations KPIs
  const todayBookings = useMemo(
    () => store.appointments.filter((a) => a.date === todayIst && a.status !== "Cancelled"),
    [store.appointments, todayIst],
  );

  const pharmacyPendingCount = useMemo(
    () =>
      store.deliveries.filter(
        (d) =>
          d.stage === "Request Received" ||
          d.stage === "Delivery Fee Paid" ||
          d.stage === "Preparing Remedies",
      ).length,
    [store.deliveries],
  );

  const openTicketsCount = useMemo(
    () => store.tickets.filter((t) => t.status !== "Resolved" && t.status !== "Closed").length,
    [store.tickets],
  );

  const pendingApprovalsCount = useMemo(
    () =>
      store.dobRequests.filter((r) => r.status === "Pending").length +
      store.recoveryRequests.filter((r) => r.status === "Pending").length,
    [store.dobRequests, store.recoveryRequests],
  );

  const revenueSummary = useMemo(() => {
    let consultPaid = 0;
    let consultPending = 0;
    for (const a of store.appointments) {
      if (a.status === "Cancelled") continue;
      if (a.consultationFeeStatus === "Paid") consultPaid += a.consultationFeeAmount;
      else consultPending += a.consultationFeeAmount;
    }
    const pharmacyCollected = store.deliveries.reduce((sum, d) => sum + d.totalAmount, 0);
    return {
      totalCollected: consultPaid + pharmacyCollected,
      consultPaid,
      consultPending,
      pharmacyCollected,
    };
  }, [store.appointments, store.deliveries]);

  // 7-Day Revenue & Order Volume Series (Recharts BarChart)
  const sevenDaySeries = useMemo(() => {
    const dates = Array.from({ length: 7 }, (_, i) => getIstTodayString(i - 6));
    return dates.map((dateStr) => {
      const dayAppts = store.appointments.filter(
        (a) => a.date === dateStr && a.status !== "Cancelled",
      );
      const consultRevenue = dayAppts
        .filter((a) => a.consultationFeeStatus === "Paid")
        .reduce((sum, a) => sum + a.consultationFeeAmount, 0);
      const pharmacyRevenue = store.deliveries
        .filter((d) => d.createdAt.slice(0, 10) === dateStr)
        .reduce((sum, d) => sum + d.totalAmount, 0);

      return {
        date: dateStr,
        label: formatShortDay(dateStr),
        Consultations: consultRevenue,
        Pharmacy: pharmacyRevenue,
        visits: dayAppts.length,
      };
    });
  }, [store.appointments, store.deliveries]);

  // Operations Breakdown Donut Series (Consultation Status Pipeline)
  const pipelineSeries = useMemo(() => {
    let active = 0;
    let completed = 0;
    let missed = 0;
    for (const a of store.appointments) {
      if (a.status === "Completed" || a.status === "Prescription Ready") completed++;
      else if (a.status === "Cancelled" || a.status === "No-Show") missed++;
      else active++;
    }
    return [
      { name: "Completed / Rx Ready", value: completed, color: "#16A34A" },
      { name: "Active / Scheduled", value: active, color: "#B58A4A" },
      { name: "Missed / Cancelled", value: missed, color: "#DC2626" },
    ];
  }, [store.appointments]);

  const handleExportOperationsCsv = () => {
    const headers = [
      "Token",
      "Date",
      "Slot",
      "Patient Name",
      "Age",
      "Gender",
      "Mobile",
      "Status",
      "Fee (INR)",
      "Fee Status",
      "Fee Method",
    ];
    const rows = store.appointments.map((a) => [
      a.token,
      a.date,
      a.slotTime,
      a.patientName,
      a.patientAge,
      a.patientGender,
      a.patientMobile,
      a.status,
      a.consultationFeeAmount,
      a.consultationFeeStatus,
      a.consultationFeeMethod ?? "",
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const filename = `SriHomoeoCare_Admin_Operations_${todayIst}.csv`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success("Operations Roster Exported", {
      description: `${filename} (${rows.length} rows · private doctor notes excluded).`,
    });
  };

  const navItems: {
    id: AdminNavSection;
    label: string;
    taLabel: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    {
      id: "overview",
      label: "Operations Overview",
      taLabel: "செயல்பாட்டு சுருக்கம்",
      icon: LayoutDashboard,
    },
    {
      id: "pharmacy",
      label: "Pharmacy & Dispatch",
      taLabel: "மருந்தகம் & அனுப்புதல்",
      icon: Package,
      count: pharmacyPendingCount,
    },
    {
      id: "schedule",
      label: "Schedule & Roster",
      taLabel: "அட்டவணை & வரிசை",
      icon: CalendarClock,
      count: todayBookings.length,
    },
    {
      id: "patients",
      label: "Patients & Accounts",
      taLabel: "நோயாளிகள் & கணக்குகள்",
      icon: Users,
    },
    {
      id: "billing",
      label: "Billing & Ledger",
      taLabel: "கட்டணப் பதிவேடு",
      icon: Receipt,
    },
    {
      id: "sms",
      label: "SMS & Alerts",
      taLabel: "SMS & அறிவிப்புகள்",
      icon: MessageSquare,
      count: store.smsDispatchHistory.length,
    },
    {
      id: "feedback",
      label: "Patient Feedback",
      taLabel: "நோயாளி கருத்துகள்",
      icon: Lock,
      count: sealedFeedbackCount,
    },
    {
      id: "governance",
      label: "Support, ID & Audit",
      taLabel: "உதவி & தணிக்கை",
      icon: ShieldCheck,
      count: openTicketsCount + pendingApprovalsCount,
    },
    {
      id: "settings",
      label: "Account & System",
      taLabel: "கணக்கு & அமைப்பு",
      icon: Settings,
    },
  ];

  const sectionBreadcrumbs: Record<AdminNavSection, string> = {
    overview: isTa ? "செயல்பாட்டு சுருக்கம்" : "Operations Overview",
    pharmacy: isTa ? "மருந்தகம் & கூரியர்" : "Pharmacy Packing & Dispatch",
    schedule: isTa ? "மாலை நேர அட்டவணை" : "Evening Schedule & Emergency Slots",
    patients: isTa ? "நோயாளி கணக்குகள்" : "Registered Patients & Demographics",
    billing: isTa ? "கட்டணப் பதிவேடு" : "Billing Reconciliation & Ledger",
    sms: isTa ? "SMS அமைப்பு & வரிசை அறிவிப்புகள்" : "SMS Provider & Automated Queue Alerts",
    feedback: isTa ? "மருத்துவர் கருத்து பெட்டகம்" : "Doctor-Only Patient Feedback Vault",
    governance: isTa ? "உதவி, சரிபார்ப்பு & தணிக்கை" : "Support Desk, Identity & Audit Trail",
    settings: isTa ? "நிர்வாக கணக்கு & உற்பத்தி தயார்நிலை" : "Admin Security & Deployment Readiness",
  };

  const totalGovernanceQueue = openTicketsCount + pendingApprovalsCount;
  const totalPatientsCount = store.users.filter((u) => u.role === "patient").length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Admin Operations Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              size="sm"
              variant="outline"
              onClick={onReturnToWebsite}
              className="whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isTa ? "இணையதளம்" : "Website"}</span>
            </Button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-foreground">
                {activeUser.fullName}
              </p>
              <p className="tabular-clinical truncate font-mono text-[11px] text-primary">
                Admin &amp; Pharmacy Console · Reg. 9496
              </p>
            </div>
          </div>

          {/* Global Patient Directory Search (Name or Phone Number, ⌘K) */}
          <div className="flex flex-1 justify-center px-1">
            <PatientRecordSearchBar
              activeUser={activeUser}
              locale={locale}
              className="max-w-[260px] sm:max-w-[340px] lg:max-w-[420px]"
              onSelectRecord={(record) => {
                setFocusedPatientId(record.accountUserId);
                setActiveSection("patients");
                toast.success(`Loaded patient account: ${record.fullName}`, {
                  description: `${record.displayId} · ${record.contact}`,
                });
              }}
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeUser.role === "doctor" && onSwitchToDoctorConsole && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onSwitchToDoctorConsole}
                className="whitespace-nowrap shrink-0"
              >
                <Stethoscope className="h-3.5 w-3.5 text-primary" />
                <span className="hidden md:inline">
                  {isTa ? "மருத்துவர் பகுதி" : "Doctor Console"}
                </span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setActiveSection("governance")}
              aria-label="Open pending support tickets and verification approvals"
              className="whitespace-nowrap shrink-0"
            >
              <Bell className="h-3.5 w-3.5 text-primary" />
              <span className="tabular-clinical hidden md:inline text-xs">
                {totalGovernanceQueue}
              </span>
            </Button>
            <LanguageSwitcher locale={locale} onChangeLocale={onChangeLocale} compact />
            <AccessibilityMenu locale={locale} compact />
            <ThemeSwitcher compact />
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLogoutDialogOpen(true)}
              className="whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isTa ? "வெளியேறு" : "Sign Out"}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Navigation Bar */}
      <nav
        aria-label="Admin dashboard sections"
        className="border-b border-border bg-card/70 px-4 py-2 lg:hidden overflow-x-auto"
      >
        <div className="flex items-center gap-1.5 min-w-max">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{isTa ? item.taLabel : item.label}</span>
                {typeof item.count === "number" && item.count > 0 && (
                  <span className="tabular-clinical font-mono text-[11px] opacity-85">
                    ({item.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main 1440px Workspace Canvas */}
      <div className="mx-auto flex max-w-[1440px] items-start gap-6 px-4 py-6 sm:px-6">
        {/* Desktop Sidebar (248px) */}
        <aside className="sticky top-22 hidden w-[248px] shrink-0 space-y-5 lg:block">
          <nav
            aria-label="Admin console navigation"
            className="clinical-hairline-card p-3 space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap cursor-pointer",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground/85 hover:bg-accent/50 hover:text-foreground",
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{isTa ? item.taLabel : item.label}</span>
                  </span>
                  {typeof item.count === "number" && item.count > 0 && (
                    <span
                      className={cn(
                        "tabular-clinical font-mono text-[11px] font-semibold",
                        active ? "text-primary-foreground" : "text-primary",
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="clinical-hairline-card p-4 space-y-2.5 text-xs">
            <p className="font-display text-sm font-bold text-foreground">Sri Homoeo Care</p>
            <p className="text-muted-foreground leading-relaxed">
              Clinic Operations, Pharmacy Dispatch &amp; Governance Desk
            </p>
            <div className="tabular-clinical space-y-1 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
              <p>Admin ID: {activeUser.username ?? "7845250204"}</p>
              <p>Clinic Date (IST): {todayIst}</p>
              <p>Registered Patients: {totalPatientsCount}</p>
              <p>Audit Events: {store.auditLogs.length}</p>
            </div>
          </div>
        </aside>

        {/* Main Operations Viewport */}
        <main className="min-w-0 flex-1 space-y-6">
          {/* Contextual Breadcrumb Header */}
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs text-muted-foreground">
                Admin Console / {sectionBreadcrumbs[activeSection]}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-foreground">
                {sectionBreadcrumbs[activeSection]}
              </h1>
            </div>

            {activeSection === "overview" && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveSection("settings")}
                  className="whitespace-nowrap shrink-0"
                >
                  <Settings className="h-3.5 w-3.5 text-primary" />
                  <span>System &amp; Security</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleExportOperationsCsv}
                  className="whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-primary" />
                  <span>Export Operations CSV</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveSection("pharmacy")}
                  className="btn-mayfly whitespace-nowrap shrink-0"
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Open Pharmacy Desk</span>
                </Button>
              </div>
            )}
          </div>

          {/* 1. OPERATIONS OVERVIEW */}
          {activeSection === "overview" && (
            <>
              {/* 4-Column Executive KPI Strip */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="clinical-hairline-card p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Total Revenue Collected
                  </p>
                  <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
                    ₹{revenueSummary.totalCollected.toLocaleString("en-IN")}
                  </p>
                  <p className="tabular-clinical mt-1 text-xs text-muted-foreground">
                    ₹{revenueSummary.consultPending.toLocaleString("en-IN")} consultation fees
                    pending
                  </p>
                </div>

                <div className="clinical-hairline-card p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Pharmacy Dispatch Queue
                  </p>
                  <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
                    {pharmacyPendingCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection("pharmacy")}
                    className="mt-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    {store.deliveries.length} total remedy orders →
                  </button>
                </div>

                <div className="clinical-hairline-card p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Today&apos;s Evening Roster
                  </p>
                  <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
                    {todayBookings.length} / {EVENING_SLOTS.length}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection("schedule")}
                    className="mt-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    {store.waitlist.length} on evening waitlist →
                  </button>
                </div>

                <div className="clinical-hairline-card p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Governance &amp; Support
                  </p>
                  <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
                    {totalGovernanceQueue}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection("governance")}
                    className="mt-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    {openTicketsCount} tickets · {pendingApprovalsCount} ID requests →
                  </button>
                </div>
              </div>

              {/* 2-Column Visual Analytics Row */}
              <div className="grid gap-6 xl:grid-cols-2 items-stretch">
                {/* 7-Day Revenue Chart */}
                <section className="clinical-hairline-card flex h-full flex-col p-5 sm:p-6">
                  <div className="border-b border-border pb-3">
                    <h2 className="font-display text-base font-bold text-foreground">
                      7-Day Revenue Breakdown (INR)
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Daily paid consultation settlements vs doorstep pharmacy courier orders.
                    </p>
                  </div>
                  <div className="mt-4 h-[230px] w-full flex-1">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart
                        data={sevenDaySeries}
                        margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="var(--border)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                          axisLine={false}
                          tickLine={false}
                          width={44}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--card)",
                            borderColor: "var(--border)",
                            borderRadius: "8px",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="Consultations" fill="#B58A4A" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Pharmacy" fill="#16A34A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                {/* Clinic Operations Status Donut */}
                <section className="clinical-hairline-card flex h-full flex-col p-5 sm:p-6">
                  <div className="border-b border-border pb-3">
                    <h2 className="font-display text-base font-bold text-foreground">
                      Consultation Lifecycle Distribution
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      All-time completion, active queue, and missed/cancelled consultation ratio.
                    </p>
                  </div>
                  <div className="mt-4 grid flex-1 items-center gap-4 sm:grid-cols-2">
                    <div className="h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <PieChart>
                          <Pie
                            data={pipelineSeries}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={52}
                            outerRadius={80}
                            paddingAngle={3}
                          >
                            {pipelineSeries.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "var(--card)",
                              borderColor: "var(--border)",
                              borderRadius: "8px",
                              fontSize: "12px",
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-3 text-xs">
                      {pipelineSeries.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between border-b border-border pb-2 last:border-b-0 last:pb-0"
                        >
                          <span className="font-medium text-foreground">{item.name}</span>
                          <span className="tabular-clinical font-mono font-bold text-foreground">
                            {item.value}
                          </span>
                        </div>
                      ))}
                      <div className="pt-1 text-[11px] text-muted-foreground">
                        Total consultations tracked:{" "}
                        <strong className="tabular-clinical font-mono text-foreground">
                          {store.appointments.length}
                        </strong>
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Immediate Operational Action Queue */}
              <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
                <div className="border-b border-border pb-3">
                  <h2 className="font-display text-base font-bold text-foreground">
                    Immediate Operations Checklist
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Pending pharmacy dispatches, billing reconciliations, and identity verifications
                    requiring attention.
                  </p>
                </div>

                <div className="divide-y divide-border text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
                    <div>
                      <p className="font-semibold text-foreground">
                        Pharmacy Remedy Packing &amp; Courier Dispatch
                      </p>
                      <p className="tabular-clinical text-muted-foreground">
                        {pharmacyPendingCount} parcel(s) awaiting packing or courier tracking
                        assignment.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveSection("pharmacy")}
                      className="h-8 px-3 text-xs whitespace-nowrap"
                    >
                      Manage Parcels
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-semibold text-foreground">
                        Pending Consultation Fee Settlements
                      </p>
                      <p className="tabular-clinical text-muted-foreground">
                        ₹{revenueSummary.consultPending.toLocaleString("en-IN")} outstanding across
                        post-call consultations.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveSection("billing")}
                      className="h-8 px-3 text-xs whitespace-nowrap"
                    >
                      Reconcile Billing
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 py-3 last:pb-0">
                    <div>
                      <p className="font-semibold text-foreground">
                        Open Support Tickets &amp; Identity Approvals
                      </p>
                      <p className="tabular-clinical text-muted-foreground">
                        {openTicketsCount} open ticket(s) · {pendingApprovalsCount} pending DOB /
                        recovery verification(s).
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveSection("governance")}
                      className="h-8 px-3 text-xs whitespace-nowrap"
                    >
                      Open Support Desk
                    </Button>
                  </div>
                </div>
              </section>

              {/* Today's Evening Roster Live Operations Table */}
              <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      Today&apos;s Evening Roster ({todayIst})
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Operational view of booked evening slots and fee settlement status (clinical
                      notes remain doctor-only).
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveSection("schedule")}
                    className="h-8 px-3 text-xs whitespace-nowrap"
                  >
                    Manage Full Schedule
                  </Button>
                </div>

                {todayBookings.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-3">
                    No active consultations scheduled for today yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-[11px] text-muted-foreground">
                          <th className="py-2 pr-4 font-semibold">Token</th>
                          <th className="py-2 pr-4 font-semibold">Slot (IST)</th>
                          <th className="py-2 pr-4 font-semibold">Patient</th>
                          <th className="py-2 pr-4 font-semibold">Visit Status</th>
                          <th className="py-2 pr-4 font-semibold">Fee Settlement</th>
                          <th className="py-2 text-right font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {todayBookings.map((appt) => (
                          <tr key={appt.id} className="hover:bg-accent/25">
                            <td className="tabular-clinical py-2.5 pr-4 font-mono font-semibold text-primary">
                              {appt.token}
                            </td>
                            <td className="tabular-clinical py-2.5 pr-4 font-mono text-foreground">
                              {appt.slotTime}
                            </td>
                            <td className="py-2.5 pr-4">
                              <p className="font-semibold text-foreground">{appt.patientName}</p>
                              <p className="tabular-clinical text-[11px] text-muted-foreground">
                                {appt.patientMobile}
                              </p>
                            </td>
                            <td className="py-2.5 pr-4 font-medium text-foreground">
                              {appt.status}
                            </td>
                            <td className="tabular-clinical py-2.5 pr-4 font-mono">
                              <span
                                className={cn(
                                  "font-semibold",
                                  appt.consultationFeeStatus === "Paid"
                                    ? "text-success"
                                    : "text-primary",
                                )}
                              >
                                ₹{appt.consultationFeeAmount} · {appt.consultationFeeStatus}
                              </span>
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setActiveSection("billing")}
                                className="text-xs font-medium text-primary hover:underline cursor-pointer"
                              >
                                Billing →
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {/* 2. PHARMACY & DISPATCH */}
          {activeSection === "pharmacy" && <AdminPharmacyPanel locale={locale} />}

          {/* 3. SCHEDULE & ROSTER */}
          {activeSection === "schedule" && <AdminSchedulePanel locale={locale} />}

          {/* 4. PATIENTS & ACCOUNTS */}
          {activeSection === "patients" && (
            <AdminPatientsPanel
              adminUser={activeUser}
              locale={locale}
              focusedPatientId={focusedPatientId}
            />
          )}

          {/* 5. BILLING & LEDGER */}
          {activeSection === "billing" && (
            <AdminBillingFeedbackPanel
              locale={locale}
              onOpenFeedbackVault={() => setActiveSection("feedback")}
            />
          )}

          {/* 6. SMS PROVIDER & AUTOMATED QUEUE/REMINDER ALERTS */}
          {activeSection === "sms" && (
            <AdminSmsAutomationPanel
              locale={locale}
              actorRole={activeUser.role === "doctor" ? "doctor" : "admin"}
            />
          )}

          {/* 7. DOCTOR-ONLY PATIENT FEEDBACK VAULT */}
          {activeSection === "feedback" && (
            <AdminDoctorFeedbackVault activeUser={activeUser} locale={locale} />
          )}

          {/* 8. SUPPORT, IDENTITY & AUDIT */}
          {activeSection === "governance" && (
            <AdminGovernancePanel adminUser={activeUser} locale={locale} />
          )}

          {/* 9. ADMIN SECURITY & DEPLOYMENT READINESS */}
          {activeSection === "settings" && (
            <AdminSystemSettingsPanel activeUser={activeUser} locale={locale} />
          )}
        </main>
      </div>

      {/* Sign Out Confirmation Dialog */}
      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent className="sm:max-w-md border-border bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold text-foreground">
              {isTa ? "நிர்வாக அமர்வை முடிக்கவா?" : "End Admin Session?"}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              You are signing out of {activeUser.fullName}&apos;s Operations Console.
              {pharmacyPendingCount > 0
                ? ` ${pharmacyPendingCount} pharmacy parcel(s) currently await packing or dispatch.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLogoutDialogOpen(false)}
              className="whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
              <span>Stay Signed In</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setLogoutDialogOpen(false);
                onSignOut();
              }}
              className="bg-crimson text-white hover:bg-crimson/90 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Confirm Sign Out</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
