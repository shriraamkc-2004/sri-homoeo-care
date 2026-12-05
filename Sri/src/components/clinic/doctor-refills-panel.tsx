import { useMemo, useState } from "react";
import { Bell, Check, CheckCheck, Pill, Send, UserCheck } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  useClinicStore,
  type SupportTicket,
  type SupportTicketStatus,
  type UserAccount,
} from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DoctorRefillsPanelProps {
  doctor: UserAccount;
  locale: Locale;
  onOpenPatientChartByUserId: (patientUserId: string, patientName?: string) => void;
}

type TicketFilter = "all" | "refills" | "open" | "resolved";

const STATUS_OPTIONS: SupportTicketStatus[] = [
  "Submitted",
  "In Progress",
  "Waiting for Patient",
  "Resolved",
  "Closed",
];

function getStatusTone(status: SupportTicketStatus): string {
  if (status === "Resolved" || status === "Closed") return "text-success";
  if (status === "Submitted") return "text-crimson";
  return "text-primary";
}

export function DoctorRefillsPanel({
  doctor,
  locale,
  onOpenPatientChartByUserId,
}: DoctorRefillsPanelProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";

  const [ticketFilter, setTicketFilter] = useState<TicketFilter>("all");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, SupportTicketStatus>>({});
  const [notifFilter, setNotifFilter] = useState<"all" | "unread">("all");

  // Scope strictly to clinical/prescription refill & appointment follow-up requests;
  // billing, delivery, account, and technical support tickets are handled in the Admin Console.
  const sortedTickets = useMemo(() => {
    return store.tickets
      .filter(
        (t) =>
          t.ticketCode.startsWith("SHC-RFL") ||
          t.topic === "Prescription" ||
          t.topic === "Appointment",
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [store.tickets]);

  const filteredTickets = useMemo(() => {
    return sortedTickets.filter((t) => {
      if (ticketFilter === "refills") {
        return t.ticketCode.startsWith("SHC-RFL") || t.topic === "Prescription";
      }
      if (ticketFilter === "open") {
        return t.status !== "Resolved" && t.status !== "Closed";
      }
      if (ticketFilter === "resolved") {
        return t.status === "Resolved" || t.status === "Closed";
      }
      return true;
    });
  }, [sortedTickets, ticketFilter]);

  const doctorNotifications = useMemo(() => {
    return store.notifications
      .filter((n) => n.userId === doctor.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [store.notifications, doctor.id]);

  const unreadCount = doctorNotifications.filter((n) => !n.read).length;
  const visibleNotifications =
    notifFilter === "unread" ? doctorNotifications.filter((n) => !n.read) : doctorNotifications;

  const handleSendReply = (ticket: SupportTicket, overrideStatus?: SupportTicketStatus) => {
    const nextStatus = overrideStatus ?? statusDrafts[ticket.id] ?? "In Progress";
    const draft = (replyDrafts[ticket.id] ?? "").trim();

    if (!draft && !overrideStatus) {
      toast.error("Enter a response message or choose Approve & Resolve.");
      return;
    }

    const messageToSend =
      draft ||
      (overrideStatus === "Resolved"
        ? "Refill request approved by Dr. Sriindhuja C. Clinic pharmacy desk will confirm courier dispatch shortly."
        : "");

    clinicActions.replyAndUpdateTicket(ticket.id, nextStatus, messageToSend, "doctor");
    setReplyDrafts((prev) => ({ ...prev, [ticket.id]: "" }));
    toast.success(`Response sent for ${ticket.ticketCode}`, {
      description: `${ticket.patientName} notified · Status: ${nextStatus}.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-12 items-start">
        {/* Left 8 Columns: Prescription Refill Requests & Clinical Support Desk */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-5 xl:col-span-8">
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">
                {isTa
                  ? "மருந்து மறுநிரப்புதல் & நோயாளி கோரிக்கைகள்"
                  : "Prescription Refill Requests & Care Desk"}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Review low-supply homoeopathic refill alerts and clinical follow-up queries.
                Billing, courier logistics, and account support tickets are managed in the Admin
                Console.
              </p>
            </div>

            {/* Interactive Filter Controls */}
            <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1 shrink-0">
              {(
                [
                  ["all", "All"],
                  ["refills", "Refills"],
                  ["open", "Open"],
                  ["resolved", "Resolved"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTicketFilter(key)}
                  className={cn(
                    "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                    ticketFilter === key
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              <Pill className="mx-auto mb-2.5 h-6 w-6 text-primary/70" />
              <p className="font-medium text-foreground">No requests match this filter.</p>
              <p className="mt-1">
                When patients click &ldquo;Request Refill&rdquo; in their Medication Schedule, the
                alert appears here immediately.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredTickets.map((ticket) => {
                const isRefill =
                  ticket.ticketCode.startsWith("SHC-RFL") || ticket.topic === "Prescription";
                const isClosed = ticket.status === "Resolved" || ticket.status === "Closed";
                const currentStatusChoice = statusDrafts[ticket.id] ?? ticket.status;

                return (
                  <article key={ticket.id} className="space-y-3.5 py-5 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono font-semibold text-primary">
                            {ticket.ticketCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{isRefill ? "Prescription Refill" : ticket.topic}</span>
                          <span aria-hidden="true">·</span>
                          <span className={cn("font-semibold", getStatusTone(ticket.status))}>
                            {ticket.status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{new Date(ticket.updatedAt).toLocaleString("en-IN")}</span>
                        </div>
                        <h3 className="mt-1 font-display text-sm font-bold text-foreground">
                          {ticket.subject}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          <strong className="font-medium text-foreground">
                            {ticket.patientName}:
                          </strong>{" "}
                          {ticket.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            onOpenPatientChartByUserId(ticket.patientUserId, ticket.patientName)
                          }
                          className="h-8 px-2.5 text-xs whitespace-nowrap"
                        >
                          <UserCheck className="h-3.5 w-3.5 text-primary" />
                          <span>Open Chart</span>
                        </Button>

                        {!isClosed && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleSendReply(ticket, "Resolved")}
                            className="btn-mayfly h-8 px-3 text-xs whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{isRefill ? "Approve Refill" : "Mark Resolved"}</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Conversation Thread */}
                    {ticket.replies.length > 0 && (
                      <div className="space-y-2 border-t border-border/60 pt-3">
                        {ticket.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className="rounded-[8px] bg-surface/65 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                              <span className="font-semibold text-foreground">{rep.sender}</span>
                              <span className="tabular-clinical">
                                {new Date(rep.at).toLocaleString("en-IN")}
                              </span>
                            </div>
                            <p className="mt-1 text-foreground/90">{rep.message}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Clinician Reply Bar */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={replyDrafts[ticket.id] ?? ""}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                        }
                        placeholder="Write clinical reply or refill dispatch guidance..."
                        className="h-9 flex-1 rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Status for ${ticket.ticketCode}`}
                          value={currentStatusChoice}
                          onChange={(e) =>
                            setStatusDrafts((prev) => ({
                              ...prev,
                              [ticket.id]: e.target.value as SupportTicketStatus,
                            }))
                          }
                          className="h-9 rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleSendReply(ticket)}
                          className="h-9 px-3 text-xs whitespace-nowrap"
                        >
                          <Send className="h-3.5 w-3.5 text-primary" />
                          <span>Send</span>
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 4 Columns: Doctor Clinical Notifications Feed */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4 xl:col-span-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-foreground">
                Clinical Alerts Inbox
              </h3>
              <p className="tabular-clinical text-xs text-muted-foreground">
                {unreadCount} unread of {doctorNotifications.length}
              </p>
            </div>

            {unreadCount > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  clinicActions.markAllNotificationsRead(doctor.id);
                  toast.success("All clinical alerts marked read.");
                }}
                className="h-8 px-2.5 text-xs whitespace-nowrap"
              >
                <CheckCheck className="h-3.5 w-3.5 text-primary" />
                <span>Mark All Read</span>
              </Button>
            )}
          </div>

          <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
            <button
              type="button"
              onClick={() => setNotifFilter("all")}
              className={cn(
                "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors",
                notifFilter === "all"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              All ({doctorNotifications.length})
            </button>
            <button
              type="button"
              onClick={() => setNotifFilter("unread")}
              className={cn(
                "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors",
                notifFilter === "unread"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {visibleNotifications.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              <Bell className="mx-auto mb-2 h-5 w-5 text-primary/70" />
              All caught up — no {notifFilter === "unread" ? "unread " : ""}alerts right now.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {visibleNotifications.map((notif) => (
                <div key={notif.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={cn(
                        "text-xs leading-snug",
                        notif.read
                          ? "font-medium text-muted-foreground"
                          : "font-semibold text-foreground",
                      )}
                    >
                      {notif.title}
                    </p>
                    {!notif.read && (
                      <button
                        type="button"
                        onClick={() => clinicActions.markNotificationRead(notif.id)}
                        className="shrink-0 text-[11px] font-medium text-primary hover:underline whitespace-nowrap"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{notif.message}</p>
                  <p className="tabular-clinical text-[11px] text-muted-foreground">
                    {notif.category} · {new Date(notif.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
