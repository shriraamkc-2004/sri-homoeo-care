import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Calendar, Download, FileText, Printer, Search, User, Users, X } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  calculateAgeFromDob,
  formatSlotRange,
  useClinicStore,
  type AppointmentEntity,
  type PrescriptionVersion,
  type UserAccount,
} from "@/lib/clinic-store";
import { downloadPatientHistoryPdf, downloadPrescriptionPdf } from "@/lib/prescription-pdf";
import { quickPrintPrescription } from "@/components/clinic/prescription-print-portal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface IndexedPatientRecord {
  id: string;
  displayId: string;
  fullName: string;
  age: number;
  gender: string;
  relationship: string;
  contact: string;
  email: string;
  accountUserId: string;
  profileSelectionKey: string; // "self" or minorProfile.id (for patient household switching)
  isDependent: boolean;
  appointments: AppointmentEntity[];
  prescriptions: { appt: AppointmentEntity; rx: PrescriptionVersion }[];
  latestVisitDate?: string | undefined;
  latestToken?: string | undefined;
}

interface PatientRecordSearchBarProps {
  activeUser: UserAccount;
  locale: Locale;
  /** Optional handler invoked when a user picks a record (e.g., switches profile or focuses patient in clinician workspace) */
  onSelectRecord?: ((record: IndexedPatientRecord) => void) | undefined;
  className?: string | undefined;
}

function buildDisplayPatientId(rawId: string, index: number): string {
  const numMatch = rawId.match(/\d+/);
  if (rawId.startsWith("minor-") || rawId.startsWith("fam-")) {
    return `SHC-FAM-${(numMatch?.[0] ?? String(index + 1)).padStart(3, "0")}`;
  }
  return `SHC-PT-${(numMatch?.[0] ?? String(index + 1)).padStart(3, "0")}`;
}

export function PatientRecordSearchBar({
  activeUser,
  locale,
  onSelectRecord,
  className,
}: PatientRecordSearchBarProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const isClinician = activeUser.role === "doctor" || activeUser.role === "admin";

  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [inspectedRecord, setInspectedRecord] = useState<IndexedPatientRecord | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  // Build role-scoped patient index:
  // - Clinicians (doctor/admin) can search across all registered patient accounts & linked dependents
  // - Patient accounts can search strictly within their own household profiles & visit tokens (never other patients' PHI)
  const indexedRecords = useMemo<IndexedPatientRecord[]>(() => {
    const scopedAccounts = isClinician
      ? store.users.filter((u) => u.role === "patient")
      : store.users.filter((u) => u.id === activeUser.id);

    const records: IndexedPatientRecord[] = [];
    let counter = 0;

    for (const account of scopedAccounts) {
      const accountAppts = store.appointments.filter((a) => a.patientUserId === account.id);
      const selfAppts = accountAppts
        .filter((a) => !a.profileId || a.profileId === account.id)
        .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`));

      const selfRx = selfAppts.flatMap((appt) => appt.prescriptions.map((rx) => ({ appt, rx })));

      records.push({
        id: account.id,
        displayId: buildDisplayPatientId(account.id, counter++),
        fullName: account.fullName,
        age: calculateAgeFromDob(account.dob),
        gender: account.gender,
        relationship: "Primary",
        contact: account.mobile,
        email: account.email,
        accountUserId: account.id,
        profileSelectionKey: "self",
        isDependent: false,
        appointments: selfAppts,
        prescriptions: selfRx,
        latestVisitDate: selfAppts[0]?.date,
        latestToken: selfAppts[0]?.token,
      });

      for (const dependent of account.minorProfiles) {
        const depAppts = accountAppts
          .filter((a) => a.profileId === dependent.id)
          .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`));

        const depRx = depAppts.flatMap((appt) => appt.prescriptions.map((rx) => ({ appt, rx })));

        records.push({
          id: dependent.id,
          displayId: buildDisplayPatientId(dependent.id, counter++),
          fullName: dependent.fullName,
          age: calculateAgeFromDob(dependent.dob),
          gender: dependent.gender,
          relationship: dependent.relationship,
          contact: account.mobile,
          email: account.email,
          accountUserId: account.id,
          profileSelectionKey: dependent.id,
          isDependent: true,
          appointments: depAppts,
          prescriptions: depRx,
          latestVisitDate: depAppts[0]?.date,
          latestToken: depAppts[0]?.token,
        });
      }
    }

    return records;
  }, [store.users, store.appointments, isClinician, activeUser.id]);

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = query.replace(/\D/g, "");
    if (!q) return indexedRecords.slice(0, 6);
    return indexedRecords.filter((rec) => {
      const contactDigits = rec.contact.replace(/\D/g, "");
      const phoneDigitMatch =
        qDigits.length >= 3 &&
        (contactDigits.includes(qDigits) ||
          rec.appointments.some((a) => a.patientMobile.replace(/\D/g, "").includes(qDigits)));

      const tokenMatch = rec.appointments.some(
        (a) =>
          a.token.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q) ||
          a.date.toLowerCase().includes(q) ||
          a.patientMobile.toLowerCase().includes(q),
      );
      return (
        rec.fullName.toLowerCase().includes(q) ||
        rec.id.toLowerCase().includes(q) ||
        rec.displayId.toLowerCase().includes(q) ||
        rec.contact.toLowerCase().includes(q) ||
        phoneDigitMatch ||
        rec.email.toLowerCase().includes(q) ||
        rec.relationship.toLowerCase().includes(q) ||
        tokenMatch
      );
    });
  }, [indexedRecords, query]);

  // Close dropdown on outside click
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  // Keyboard shortcut Cmd+K / Ctrl+K focuses the patient search bar
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setDropdownOpen(true);
      } else if (event.key === "Escape") {
        if (inspectedRecord) {
          setInspectedRecord(null);
        } else if (dropdownOpen) {
          setDropdownOpen(false);
          inputRef.current?.blur();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dropdownOpen, inspectedRecord]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleChooseRecord = (record: IndexedPatientRecord) => {
    setDropdownOpen(false);
    setQuery("");
    if (onSelectRecord) {
      onSelectRecord(record);
    } else {
      setInspectedRecord(record);
    }
  };

  const handleExportRecordHistory = (record: IndexedPatientRecord) => {
    const filename = downloadPatientHistoryPdf({
      patientName: record.fullName,
      patientId: record.displayId,
      patientContact: record.contact,
      appointments: record.appointments,
      prescriptions: record.prescriptions,
    });
    toast.success(isTa ? "நோயாளி வரலாறு பதிவிறக்கம் ஆனது" : "Patient History Exported", {
      description: isTa
        ? `${filename} (${record.appointments.length} ஆலோசனைகள், ${record.prescriptions.length} மருந்துச் சீட்டுகள்)`
        : `${filename} saved (${record.appointments.length} visits, ${record.prescriptions.length} prescriptions).`,
    });
  };

  const placeholderText = isClinician
    ? isTa
      ? "SHC ID, டோக்கன், பெயர் அல்லது எண் தேடு…"
      : "Search by SHC ID, token, name, or phone…"
    : isTa
      ? "நோயாளி பதிவு, ID அல்லது டோக்கன் தேடு…"
      : "Search records by name, ID, or token…";

  return (
    <>
      <div
        ref={containerRef}
        className={cn("relative w-full max-w-[260px] md:max-w-[320px] lg:max-w-[380px]", className)}
      >
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-primary"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={dropdownOpen}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-label={
              isClinician
                ? "Global patient search by name or phone number"
                : "Search patient records by name or ID"
            }
            value={query}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setDropdownOpen(true);
            }}
            onKeyDown={(e) => {
              if (!dropdownOpen) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filteredRecords.length === 0 ? 0 : (prev + 1) % filteredRecords.length,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filteredRecords.length === 0
                    ? 0
                    : (prev - 1 + filteredRecords.length) % filteredRecords.length,
                );
              } else if (e.key === "Enter" && filteredRecords[activeIndex]) {
                e.preventDefault();
                handleChooseRecord(filteredRecords[activeIndex]);
              }
            }}
            placeholder={placeholderText}
            className="h-9 w-full rounded-[10px] border border-border bg-surface/85 pr-14 pl-9 text-xs text-foreground placeholder:text-muted-foreground transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/35"
          />

          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2 inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="tabular-clinical pointer-events-none absolute right-2.5 hidden rounded-[5px] border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground sm:inline">
              ⌘K
            </kbd>
          )}
        </div>

        {/* Live Search Results Dropdown */}
        {dropdownOpen && (
          <div
            id={listboxId}
            role="listbox"
            aria-label="Matching patient records"
            className="clinical-hairline-card animate-clinical-in absolute top-[calc(100%+6px)] right-0 left-0 z-50 min-w-[290px] overflow-hidden bg-popover text-popover-foreground shadow-xl sm:min-w-[360px]"
          >
            <div className="flex items-center justify-between border-b border-border bg-surface/75 px-3 py-2 text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground">
                {isClinician
                  ? isTa
                    ? "நோயாளி பதிவுகள்"
                    : "Patient Directory"
                  : isTa
                    ? "குடும்ப & நோயாளி பதிவுகள்"
                    : "Care Records & Profiles"}
              </span>
              <span className="tabular-clinical font-mono">
                {filteredRecords.length} {filteredRecords.length === 1 ? "match" : "matches"}
              </span>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  {isTa ? "பொருந்தும் நோயாளி பதிவு இல்லை" : "No matching patient records"}
                </p>
                <p className="mt-1 text-[11px]">
                  {isTa
                    ? "நோயாளி பெயர், தொலைபேசி எண், ID அல்லது டோக்கன் எண்ணால் தேடவும்."
                    : "Try a patient name, phone number (e.g. 9876543210), ID, or visit token."}
                </p>
              </div>
            ) : (
              <ul className="max-h-72 divide-y divide-border/70 overflow-y-auto p-1.5">
                {filteredRecords.map((rec, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li key={rec.id} role="option" aria-selected={isActive}>
                      <div
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 transition-colors",
                          isActive ? "bg-accent/70" : "hover:bg-surface",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => handleChooseRecord(rec)}
                          onMouseEnter={() => setActiveIndex(idx)}
                          className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
                        >
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border border-border bg-card text-primary">
                            {rec.isDependent ? (
                              <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <User className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-foreground">
                                {rec.fullName}
                              </span>
                              <span className="tabular-clinical font-mono text-[10px] font-semibold text-primary">
                                {rec.displayId}
                              </span>
                            </span>
                            <span className="tabular-clinical mt-0.5 block truncate text-[11px] text-muted-foreground">
                              <span className="font-mono text-foreground/85">{rec.contact}</span>
                              {" · "}
                              {rec.age}y · {rec.gender} · {rec.appointments.length} visits
                              {rec.latestToken ? ` · ${rec.latestToken}` : ""}
                            </span>
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDropdownOpen(false);
                            setInspectedRecord(rec);
                          }}
                          className="shrink-0 rounded-[7px] border border-border bg-card px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary cursor-pointer"
                        >
                          {isTa ? "காண்க" : "Quick View"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex items-center justify-between border-t border-border bg-surface/65 px-3 py-1.5 text-[10px] text-muted-foreground">
              <span>
                {isTa
                  ? "பெயர், தொலைபேசி எண், ID அல்லது டோக்கனால் தேடு"
                  : "Filter by Name, Phone Number, ID or Token"}
              </span>
              <span className="font-mono">↑↓ · Enter · Esc</span>
            </div>
          </div>
        )}
      </div>

      {/* Patient Record Quick-View Modal */}
      {inspectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Patient record summary for ${inspectedRecord.fullName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectedRecord(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div className="clinical-hairline-card animate-clinical-in max-h-[88vh] w-full max-w-2xl overflow-y-auto bg-card p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div className="min-w-0">
                <p className="tabular-clinical font-mono text-[11px] font-semibold text-primary">
                  {inspectedRecord.displayId} · {inspectedRecord.relationship}
                </p>
                <h2 className="mt-0.5 truncate font-display text-lg font-bold text-foreground sm:text-xl">
                  {inspectedRecord.fullName}
                </h2>
                <p className="tabular-clinical mt-0.5 text-xs text-muted-foreground">
                  {inspectedRecord.age}y · {inspectedRecord.gender} · {inspectedRecord.contact} ·{" "}
                  {inspectedRecord.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRecord(null)}
                aria-label="Close patient quick view"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[10px] border border-border bg-surface/65 p-3">
                <span className="text-[11px] text-muted-foreground">Total Consultations</span>
                <p className="tabular-clinical mt-1 font-mono text-lg font-bold text-foreground">
                  {inspectedRecord.appointments.length}
                </p>
              </div>
              <div className="rounded-[10px] border border-border bg-surface/65 p-3">
                <span className="text-[11px] text-muted-foreground">Signed Prescriptions</span>
                <p className="tabular-clinical mt-1 font-mono text-lg font-bold text-primary">
                  {inspectedRecord.prescriptions.length}
                </p>
              </div>
              <div className="rounded-[10px] border border-border bg-surface/65 p-3">
                <span className="text-[11px] text-muted-foreground">Latest Visit</span>
                <p className="tabular-clinical mt-1 font-mono text-sm font-bold text-foreground">
                  {inspectedRecord.latestVisitDate ?? "None yet"}
                </p>
              </div>
            </div>

            {/* Recent Visits */}
            <div className="mt-5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Recent Visits</span>
              </h3>
              {inspectedRecord.appointments.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">No consultations recorded yet.</p>
              ) : (
                <div className="mt-2 divide-y divide-border rounded-[10px] border border-border">
                  {inspectedRecord.appointments.slice(0, 4).map((appt) => (
                    <div
                      key={appt.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">{appt.reason}</p>
                        <p className="tabular-clinical text-[11px] text-muted-foreground">
                          {appt.date} · {formatSlotRange(appt.slotTime)} · {appt.token}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-medium text-primary">
                        {appt.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Digital Prescriptions */}
            <div className="mt-5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Digital Prescriptions</span>
              </h3>
              {inspectedRecord.prescriptions.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">No signed prescriptions yet.</p>
              ) : (
                <div className="mt-2 divide-y divide-border rounded-[10px] border border-border">
                  {inspectedRecord.prescriptions.slice(0, 4).map(({ appt, rx }) => (
                    <div
                      key={rx.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">
                          {appt.token} · Rx v{rx.version} ({rx.remedies.length} remedies)
                        </p>
                        <p className="tabular-clinical truncate text-[11px] text-muted-foreground">
                          {appt.date} ·{" "}
                          {rx.remedies.map((r) => `${r.remedyName} ${r.potency}`).join(", ")}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            downloadPrescriptionPdf(appt, rx);
                            toast.success("Prescription Downloaded", {
                              description: `${appt.token}_Prescription_v${rx.version}.pdf saved.`,
                            });
                          }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download Rx PDF</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => quickPrintPrescription(appt, rx)}
                        >
                          <Printer className="h-3.5 w-3.5 text-primary" />
                          <span>Quick Print</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              <Button
                size="sm"
                className="btn-mayfly"
                onClick={() => handleExportRecordHistory(inspectedRecord)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Patient History (PDF)</span>
              </Button>
              <Button size="sm" variant="outline" onClick={() => setInspectedRecord(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
