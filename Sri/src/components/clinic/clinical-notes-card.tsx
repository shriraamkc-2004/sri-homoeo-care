import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bold,
  Check,
  ClipboardCopy,
  Columns2,
  Eye,
  FilePenLine,
  Heading2,
  HeartPulse,
  Italic,
  List,
  ListOrdered,
  MessageCircle,
  PenLine,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  buildClinicWhatsAppUrl,
  CLINIC_WHATSAPP_DISPLAY,
} from "@/components/clinic/clinical-primitives";
import {
  formatTriageSummaryLine,
  getTriageFlagLabel,
  type TriageVitalsRecord,
} from "@/components/clinic/triage-assessment-modal";
import { getServerAuthHeaders } from "@/services/clinic-sync-service";
import { cn } from "@/lib/utils";

export type ClinicalNoteCategory = "Symptoms" | "Observations" | "Treatment Plan" | "General";

export interface SavedClinicalObservation {
  id: string;
  content: string;
  urgent: boolean;
  category?: ClinicalNoteCategory | undefined;
  authorLabel?: string | undefined;
  savedAt: string;
}

interface ClinicalNotesStoragePayload {
  draft: string;
  updatedAt: string | null;
  observations: SavedClinicalObservation[];
}

interface ClinicalNotesCardProps {
  userId: string;
  profileId: string;
  profileLabel: string;
  nextAppointmentToken?: string | undefined;
  nextAppointmentDate?: string | undefined;
  locale: Locale;
  /** Optional role mode: "clinician" emphasizes doctor documentation during consultations */
  authorRole?: "patient" | "clinician" | undefined;
  authorName?: string | undefined;
  /** Latest triage vitals recorded for this patient (if any) */
  latestTriageVitals?: TriageVitalsRecord | null | undefined;
  /** Optional trigger to open the Triage Assessment modal */
  onOpenTriageModal?: (() => void) | undefined;
  /** Optional external urgent observation pushed from Quick Actions */
  incomingUrgentObservation?: { id: string; text: string } | null | undefined;
  /** Optional formatted triage snippet pushed from Quick Triage */
  incomingTriageSnippet?: { id: string; text: string } | null | undefined;
}

const MAX_NOTE_CHARS = 3000;

const SECTION_TEMPLATES_EN: { label: string; category: ClinicalNoteCategory; snippet: string }[] = [
  {
    label: "Symptoms",
    category: "Symptoms",
    snippet: "## Symptoms\n- Chief complaint & onset: \n- Aggravations / Ameliorations: ",
  },
  {
    label: "Observations",
    category: "Observations",
    snippet:
      "## Clinical Observations\n- Mental & sleep state: \n- General examination / response: ",
  },
  {
    label: "Treatment Plan",
    category: "Treatment Plan",
    snippet:
      "## Treatment Plan\n1. Remedy & potency adjustment: \n2. Follow-up & lifestyle guidance: ",
  },
];

const SECTION_TEMPLATES_TA: { label: string; category: ClinicalNoteCategory; snippet: string }[] = [
  {
    label: "அறிகுறிகள்",
    category: "Symptoms",
    snippet: "## அறிகுறிகள் (Symptoms)\n- முக்கிய அறிகுறி & தொடக்கம்: \n- அதிகரிக்கும் / குறையும் நேரம்: ",
  },
  {
    label: "கண்காணிப்புகள்",
    category: "Observations",
    snippet: "## மருத்துவக் கண்காணிப்புகள் (Observations)\n- மனநிலை & தூக்கம்: \n- கடந்த மருந்தின் விளைவு: ",
  },
  {
    label: "சிகிச்சைத் திட்டம்",
    category: "Treatment Plan",
    snippet:
      "## சிகிச்சைத் திட்டம் (Treatment Plan)\n1. மருந்து & வீரிய அளவு: \n2. தொடர் ஆலோசனை & உணவு ஆலோசனை: ",
  },
];

function getStorageKey(userId: string, profileId: string): string {
  return `shc_patient_clinical_notes_v1::${userId}::${profileId}`;
}

function readStoredNotes(key: string): ClinicalNotesStoragePayload {
  if (typeof window === "undefined") {
    return { draft: "", updatedAt: null, observations: [] };
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { draft: "", updatedAt: null, observations: [] };
    const parsed = JSON.parse(raw) as Partial<ClinicalNotesStoragePayload>;
    return {
      draft: typeof parsed.draft === "string" ? parsed.draft.slice(0, MAX_NOTE_CHARS) : "",
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
      observations: Array.isArray(parsed.observations)
        ? parsed.observations.filter(
            (item): item is SavedClinicalObservation =>
              Boolean(item) &&
              typeof item.id === "string" &&
              typeof item.content === "string" &&
              typeof item.savedAt === "string",
          )
        : [],
    };
  } catch {
    return { draft: "", updatedAt: null, observations: [] };
  }
}

function writeStoredNotes(key: string, payload: ClinicalNotesStoragePayload) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

function formatSavedTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

/**
 * Pure React inline rich-text parser (**bold**, _italic_).
 * Uses safe JSX text nodes only — never uses innerHTML or dangerouslySetInnerHTML.
 */
function renderInlineRichText(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|_[^_]+_)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("_") && token.endsWith("_")) {
      tokens.push(
        <em key={`i-${keyIdx++}`} className="italic text-foreground/95">
          {token.slice(1, -1)}
        </em>,
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

/**
 * Safe structured rich-text renderer supporting headings (##), bullet lists (-),
 * numbered lists (1.), **bold**, and _italic_ via React JSX elements only.
 */
function SafeRichTextDisplay({ content, className }: { content: string; className?: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const rawLine = lines[idx] ?? "";
    const trimmed = rawLine.trim();

    if (!trimmed) {
      idx += 1;
      continue;
    }

    if (trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
      const headingText = trimmed.replace(/^#{1,2}\s+/, "");
      blocks.push(
        <h4
          key={`h-${idx}`}
          className="mt-2.5 first:mt-0 font-display text-xs font-bold tracking-tight text-primary"
        >
          {renderInlineRichText(headingText)}
        </h4>,
      );
      idx += 1;
      continue;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("• ")) {
      const items: string[] = [];
      const startIdx = idx;
      while (idx < lines.length) {
        const t = (lines[idx] ?? "").trim();
        if (t.startsWith("- ") || t.startsWith("• ")) {
          items.push(t.slice(2));
          idx += 1;
        } else {
          break;
        }
      }
      blocks.push(
        <ul
          key={`ul-${startIdx}`}
          className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-foreground"
        >
          {items.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineRichText(item)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      const startIdx = idx;
      while (idx < lines.length) {
        const t = (lines[idx] ?? "").trim();
        if (/^\d+\.\s+/.test(t)) {
          items.push(t.replace(/^\d+\.\s+/, ""));
          idx += 1;
        } else {
          break;
        }
      }
      blocks.push(
        <ol
          key={`ol-${startIdx}`}
          className="mt-1 list-decimal space-y-0.5 pl-4 text-xs text-foreground"
        >
          {items.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineRichText(item)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    blocks.push(
      <p key={`p-${idx}`} className="mt-1 first:mt-0 text-xs leading-relaxed text-foreground">
        {renderInlineRichText(trimmed)}
      </p>,
    );
    idx += 1;
  }

  return <div className={cn("space-y-0.5 break-words", className)}>{blocks}</div>;
}

export function ClinicalNotesCard({
  userId,
  profileId,
  profileLabel,
  nextAppointmentToken,
  nextAppointmentDate,
  locale,
  authorRole = "patient",
  authorName,
  latestTriageVitals,
  onOpenTriageModal,
  incomingUrgentObservation,
  incomingTriageSnippet,
}: ClinicalNotesCardProps) {
  const isTa = locale === "ta";
  const storageKey = getStorageKey(userId, profileId);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [draft, setDraft] = useState("");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [observations, setObservations] = useState<SavedClinicalObservation[]>([]);
  const [copied, setCopied] = useState(false);
  const [lastHandledUrgentId, setLastHandledUrgentId] = useState<string | null>(null);
  const [lastHandledTriageSnippetId, setLastHandledTriageSnippetId] = useState<string | null>(null);
  const [editorView, setEditorView] = useState<"write" | "split" | "preview">("split");
  const [selectedCategory, setSelectedCategory] = useState<ClinicalNoteCategory>("Symptoms");
  const [filterCategory, setFilterCategory] = useState<"All" | ClinicalNoteCategory>("All");

  const persistNoteToServer = useCallback(
    (entry: SavedClinicalObservation) => {
      void fetch("/api/clinical-notes", {
        method: "POST",
        credentials: "same-origin",
        headers: getServerAuthHeaders(true),
        body: JSON.stringify({
          id: entry.id,
          userId,
          profileId,
          content: entry.content,
          urgent: entry.urgent,
        }),
      }).catch(() => {
        // Local storage already persisted cleanly
      });
    },
    [userId, profileId],
  );

  // Hydrate per-profile clinical notes from localStorage + database API after mount (SSR-safe)
  useEffect(() => {
    const stored = readStoredNotes(storageKey);
    setDraft(stored.draft);
    setUpdatedAt(stored.updatedAt);
    setObservations(stored.observations);

    let cancelled = false;
    fetch(
      `/api/clinical-notes?userId=${encodeURIComponent(userId)}&profileId=${encodeURIComponent(profileId)}`,
      {
        method: "GET",
        credentials: "same-origin",
        headers: getServerAuthHeaders(false),
      },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            notes?: SavedClinicalObservation[];
          } | null,
        ) => {
          if (cancelled || !data?.ok) return;
          if (Array.isArray(data.notes) && data.notes.length > 0) {
            const serverNotes = data.notes;
            setObservations((prev) => {
              const seen = new Set(serverNotes.map((n) => n.id));
              const merged = [...serverNotes, ...prev.filter((p) => !seen.has(p.id))].slice(0, 16);
              writeStoredNotes(storageKey, {
                draft: stored.draft,
                updatedAt: merged[0]?.savedAt ?? stored.updatedAt,
                observations: merged,
              });
              return merged;
            });
          }
        },
      )
      .catch(() => {
        // Offline / local fallback remains active
      });

    return () => {
      cancelled = true;
    };
  }, [storageKey, userId, profileId]);

  // Append urgent symptom reports logged via Quick Actions
  useEffect(() => {
    if (!incomingUrgentObservation) return;
    if (incomingUrgentObservation.id === lastHandledUrgentId) return;

    const nowIso = new Date().toISOString();
    const newEntry: SavedClinicalObservation = {
      id: incomingUrgentObservation.id,
      content: incomingUrgentObservation.text.trim(),
      urgent: true,
      category: "Symptoms",
      savedAt: nowIso,
    };

    setLastHandledUrgentId(incomingUrgentObservation.id);
    persistNoteToServer(newEntry);
    setObservations((prev) => {
      if (prev.some((o) => o.id === newEntry.id)) return prev;
      const nextList = [newEntry, ...prev].slice(0, 16);
      const nextDraft = draft.trim()
        ? `${draft.trim()}\n\n**[Urgent]** ${newEntry.content}`.slice(0, MAX_NOTE_CHARS)
        : `**[Urgent]** ${newEntry.content}`.slice(0, MAX_NOTE_CHARS);
      setDraft(nextDraft);
      setUpdatedAt(nowIso);
      writeStoredNotes(storageKey, {
        draft: nextDraft,
        updatedAt: nowIso,
        observations: nextList,
      });
      return nextList;
    });
  }, [incomingUrgentObservation, lastHandledUrgentId, draft, storageKey, persistNoteToServer]);

  // Append formatted Quick Triage vitals & flags when clinician clicks "Save & Add to Notes"
  useEffect(() => {
    if (!incomingTriageSnippet) return;
    if (incomingTriageSnippet.id === lastHandledTriageSnippetId) return;

    setLastHandledTriageSnippetId(incomingTriageSnippet.id);
    setSelectedCategory("Observations");
    setDraft((prev) => {
      const prefix = prev.trim().length > 0 ? `${prev.trimEnd()}\n\n` : "";
      const nextValue = `${prefix}${incomingTriageSnippet.text}`.slice(0, MAX_NOTE_CHARS);
      writeStoredNotes(storageKey, {
        draft: nextValue,
        updatedAt,
        observations,
      });
      return nextValue;
    });
    if (editorView === "preview") setEditorView("split");
  }, [
    incomingTriageSnippet,
    lastHandledTriageSnippetId,
    storageKey,
    updatedAt,
    observations,
    editorView,
  ]);

  const handleDraftChange = (value: string) => {
    const clamped = value.slice(0, MAX_NOTE_CHARS);
    setDraft(clamped);
    writeStoredNotes(storageKey, {
      draft: clamped,
      updatedAt,
      observations,
    });
  };

  // Rich-text selection wrapping or line prefixing
  const applyRichFormat = (kind: "bold" | "italic" | "heading" | "bullet" | "numbered") => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : draft.length;
    const end = el ? el.selectionEnd : draft.length;
    const selected = draft.slice(start, end);

    let insertion = "";
    let cursorOffset = 0;

    if (kind === "bold") {
      const inner = selected || "key clinical finding";
      insertion = `**${inner}**`;
      cursorOffset = insertion.length;
    } else if (kind === "italic") {
      const inner = selected || "patient observation";
      insertion = `_${inner}_`;
      cursorOffset = insertion.length;
    } else if (kind === "heading") {
      const prefix = start > 0 && draft[start - 1] !== "\n" ? "\n## " : "## ";
      const inner = selected || "Section Title";
      insertion = `${prefix}${inner}\n`;
      cursorOffset = insertion.length;
    } else if (kind === "bullet") {
      const prefix = start > 0 && draft[start - 1] !== "\n" ? "\n- " : "- ";
      const inner = selected || "Symptom / clinical point";
      insertion = `${prefix}${inner}`;
      cursorOffset = insertion.length;
    } else {
      const prefix = start > 0 && draft[start - 1] !== "\n" ? "\n1. " : "1. ";
      const inner = selected || "Treatment plan step";
      insertion = `${prefix}${inner}`;
      cursorOffset = insertion.length;
    }

    const nextValue = `${draft.slice(0, start)}${insertion}${draft.slice(end)}`.slice(
      0,
      MAX_NOTE_CHARS,
    );
    handleDraftChange(nextValue);

    window.setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const pos = Math.min(nextValue.length, start + cursorOffset);
        textareaRef.current.setSelectionRange(pos, pos);
      }
    }, 10);
  };

  const handleInsertTemplate = (snippet: string, category: ClinicalNoteCategory) => {
    setSelectedCategory(category);
    const prefix = draft.trim().length > 0 ? `${draft.trimEnd()}\n\n` : "";
    const nextValue = `${prefix}${snippet}`.slice(0, MAX_NOTE_CHARS);
    handleDraftChange(nextValue);
    if (editorView === "preview") setEditorView("split");
    window.setTimeout(() => textareaRef.current?.focus(), 10);
  };

  const handleInsertVitalsSnippet = () => {
    if (!latestTriageVitals) {
      onOpenTriageModal?.();
      return;
    }
    const flagPart =
      latestTriageVitals.flags && latestTriageVitals.flags.length > 0
        ? `\n- **Triage Flags:** ${latestTriageVitals.flags.map((f) => getTriageFlagLabel(f, isTa)).join(", ")}`
        : "";
    const snippet = `## Triage Vitals\n- **${formatTriageSummaryLine(latestTriageVitals)}** (${latestTriageVitals.priority})${flagPart}`;
    handleInsertTemplate(snippet, "Observations");
  };

  const handleSaveObservation = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      toast.error(
        isTa
          ? "சேமிக்க முதலில் உங்கள் குறிப்பை உள்ளிடவும்."
          : "Enter symptoms, observations, or a treatment plan before saving.",
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const entry: SavedClinicalObservation = {
      id: `obs-${Date.now()}`,
      content: trimmed,
      urgent: false,
      category: selectedCategory,
      authorLabel:
        authorName ?? (authorRole === "clinician" ? "Dr. Sriindhuja C (Reg. 9496)" : profileLabel),
      savedAt: nowIso,
    };

    const nextObservations = [entry, ...observations].slice(0, 16);
    setObservations(nextObservations);
    setUpdatedAt(nowIso);
    writeStoredNotes(storageKey, {
      draft: trimmed,
      updatedAt: nowIso,
      observations: nextObservations,
    });
    persistNoteToServer(entry);
    toast.success(isTa ? "மருத்துவக் குறிப்பு சேமிக்கப்பட்டது" : "Clinical Notes Saved", {
      description: isTa
        ? `${profileLabel} அவர்களின் ஆலோசனைப் பதிவில் (${selectedCategory}) சேமிக்கப்பட்டது.`
        : `Saved under ${selectedCategory} for ${profileLabel}'s consultation record.`,
    });
  };

  const handleDeleteObservation = (id: string) => {
    const nextObservations = observations.filter((item) => item.id !== id);
    setObservations(nextObservations);
    writeStoredNotes(storageKey, {
      draft,
      updatedAt,
      observations: nextObservations,
    });
    void fetch("/api/clinical-notes", {
      method: "DELETE",
      credentials: "same-origin",
      headers: getServerAuthHeaders(true),
      body: JSON.stringify({ id, userId, profileId }),
    }).catch(() => {
      // Ignore network errors; local removal already succeeded
    });
    toast.info(isTa ? "குறிப்பு நீக்கப்பட்டது." : "Removed clinical note from log.");
  };

  const handleCopyDraft = async () => {
    const text = draft.trim();
    if (!text) {
      toast.error(isTa ? "நகலெடுக்க குறிப்புகள் எதுவும் இல்லை." : "No clinical notes to copy yet.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(isTa ? "குறிப்புகள் நகலெடுக்கப்பட்டன." : "Clinical notes copied to clipboard.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to access clipboard in this browser context.");
    }
  };

  const whatsappPrepUrl = buildClinicWhatsAppUrl(
    [
      `Hello Dr. Sriindhuja C, sharing consultation clinical notes for ${profileLabel}${nextAppointmentToken ? ` (Token ${nextAppointmentToken}${nextAppointmentDate ? ` · ${nextAppointmentDate}` : ""})` : ""}:`,
      "",
      draft.trim() || "Documenting observations for upcoming evening consultation.",
    ].join("\n"),
  );

  const templates = isTa ? SECTION_TEMPLATES_TA : SECTION_TEMPLATES_EN;
  const visibleObservations =
    filterCategory === "All"
      ? observations
      : observations.filter((o) => (o.category ?? "General") === filterCategory);

  return (
    <section
      id="clinical-notes"
      aria-label={isTa ? "ஆலோசனைக் குறிப்புகள்" : "Clinical Notes"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <FilePenLine className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {authorRole === "clinician"
                ? isTa
                  ? "நேரடி ஆலோசனை மருத்துவப் பதிவு"
                  : "Live Consultation Documentation"
                : isTa
                  ? "அறிகுறிகள், கண்காணிப்புகள் & சிகிச்சைத் திட்டம்"
                  : "Symptoms, Observations & Treatment Plans"}
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground sm:text-xl">
            {isTa ? "மருத்துவக் குறிப்புகள் (Rich-Text Clinical Notes)" : "Clinical Notes"}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {isTa
              ? `${profileLabel} அவர்களின் அறிகுறிகள், மருத்துவக் கண்காணிப்புகள் மற்றும் சிகிச்சைத் திட்டங்களை வடிவமைக்கப்பட்ட குறிப்புகளாகப் பதிவு செய்யவும்.`
              : `Document formatted symptoms, clinical observations, and treatment plans for ${profileLabel} directly during consultations.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenTriageModal && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenTriageModal}
              className="whitespace-nowrap shrink-0"
            >
              <HeartPulse className="h-3.5 w-3.5 text-primary" />
              <span>
                {latestTriageVitals
                  ? isTa
                    ? "முதற்கட்ட பரிசோதனை புதுப்பி"
                    : "Update Triage Vitals"
                  : isTa
                    ? "முதற்கட்ட பரிசோதனை (Triage)"
                    : "Triage Assessment"}
              </span>
            </Button>
          )}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {nextAppointmentToken && (
              <>
                <span className="tabular-clinical font-mono font-semibold text-primary">
                  {nextAppointmentToken}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="tabular-clinical font-mono">
              {updatedAt
                ? `${isTa ? "சேமிப்பு" : "Saved"} ${formatSavedTime(updatedAt)}`
                : isTa
                  ? "தானாக சேமிப்பு"
                  : "Auto-saved"}
            </span>
          </div>
        </div>
      </div>

      {/* Latest Recorded Triage Vitals Banner (if available) */}
      {latestTriageVitals && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-primary/30 bg-accent/45 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <HeartPulse className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="font-semibold text-foreground">Triage Vitals:</span>
            <span className="tabular-clinical font-mono text-foreground">
              {formatTriageSummaryLine(latestTriageVitals)}
            </span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="text-muted-foreground">{latestTriageVitals.priority}</span>
            {latestTriageVitals.flags && latestTriageVitals.flags.length > 0 && (
              <>
                <span aria-hidden="true" className="text-border">
                  ·
                </span>
                <span className="font-semibold text-crimson">
                  Flags:{" "}
                  {latestTriageVitals.flags.map((f) => getTriageFlagLabel(f, isTa)).join(", ")}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={handleInsertVitalsSnippet}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            + Insert into Note
          </button>
        </div>
      )}

      {/* Rich-Text Formatting Toolbar + Clinical Section Templates */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-t-[10px] border border-b-0 border-border bg-surface/80 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => applyRichFormat("bold")}
            title="Bold (**text**)"
            aria-label="Bold"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-transparent text-foreground transition-colors hover:border-border hover:bg-card cursor-pointer"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyRichFormat("italic")}
            title="Italic (_text_)"
            aria-label="Italic"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-transparent text-foreground transition-colors hover:border-border hover:bg-card cursor-pointer"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyRichFormat("heading")}
            title="Section Heading (##)"
            aria-label="Insert section heading"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-transparent text-foreground transition-colors hover:border-border hover:bg-card cursor-pointer"
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyRichFormat("bullet")}
            title="Bulleted List (- )"
            aria-label="Insert bulleted list"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-transparent text-foreground transition-colors hover:border-border hover:bg-card cursor-pointer"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyRichFormat("numbered")}
            title="Numbered List (1. )"
            aria-label="Insert numbered list"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-transparent text-foreground transition-colors hover:border-border hover:bg-card cursor-pointer"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>

          <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />

          {templates.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => handleInsertTemplate(tpl.snippet, tpl.category)}
              className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-border bg-card px-2 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3 w-3 text-primary" aria-hidden="true" />
              <span>{tpl.label}</span>
            </button>
          ))}
        </div>

        {/* Editor Mode Switcher: Write | Split | Preview */}
        <div
          role="tablist"
          aria-label="Clinical notes editor view mode"
          className="inline-flex items-center rounded-[7px] border border-border bg-card p-0.5"
        >
          {(
            [
              { id: "write", label: "Write", icon: PenLine },
              { id: "split", label: "Split", icon: Columns2 },
              { id: "preview", label: "Preview", icon: Eye },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={editorView === id}
              onClick={() => setEditorView(id)}
              className={cn(
                "inline-flex h-6 items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium transition-colors cursor-pointer",
                editorView === id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Rich-Text Editor + Live Formatted Preview */}
      <div
        className={cn(
          "grid overflow-hidden rounded-b-[10px] border border-border bg-card",
          editorView === "split" ? "lg:grid-cols-2 lg:divide-x lg:divide-border" : "grid-cols-1",
        )}
      >
        {editorView !== "preview" && (
          <div className="min-w-0">
            <label htmlFor="patient-clinical-notes-textarea" className="sr-only">
              {isTa
                ? "அறிகுறிகள், மருத்துவக் கண்காணிப்புகள் மற்றும் சிகிச்சைத் திட்டம்"
                : "Rich-text clinical notes for symptoms, observations, and treatment plans"}
            </label>
            <textarea
              ref={textareaRef}
              id="patient-clinical-notes-textarea"
              rows={7}
              value={draft}
              maxLength={MAX_NOTE_CHARS}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder={
                isTa
                  ? "## அறிகுறிகள்\n- மாலை நேர தலைவலி குறைந்துள்ளது, ஆனால் இரவு விழிப்பு...\n\n## சிகிச்சைத் திட்டம்\n1. **Natrum Mur 200C** — வாரம் ஒருமுறை..."
                  : "## Symptoms\n- Evening migraine intensity reduced over the last 3 days; mild fatigue around 4 PM.\n\n## Clinical Observations\n- _Improved sleep onset_, calmer mood after evening remedy.\n\n## Treatment Plan\n1. Continue **Natrum Muriaticum 200C** — review interval at next follow-up."
              }
              className="h-full min-h-[175px] w-full resize-y bg-surface/40 px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 transition-colors focus:bg-card focus:outline-none"
            />
          </div>
        )}

        {editorView !== "write" && (
          <div className="min-h-[175px] bg-card px-4 py-3">
            <p className="mb-2 text-[11px] font-medium text-muted-foreground">
              {isTa ? "வடிவமைக்கப்பட்ட முன்னோட்டம்" : "Formatted Clinical Preview"}
            </p>
            {draft.trim().length === 0 ? (
              <p className="text-xs italic text-muted-foreground">
                {isTa
                  ? "அறிகுறிகள், கண்காணிப்புகள் அல்லது சிகிச்சைத் திட்டத்தை தட்டச்சு செய்யத் தொடங்குங்கள்..."
                  : "Start typing or click + Symptoms / + Observations / + Treatment Plan above to preview formatted clinical documentation."}
              </p>
            ) : (
              <SafeRichTextDisplay content={draft} />
            )}
          </div>
        )}
      </div>

      {/* Category & Action Footer */}
      <div className="mt-3 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span className="font-medium text-foreground">{isTa ? "பிரிவு:" : "Category:"}</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as ClinicalNoteCategory)}
              className="h-7 rounded-[7px] border border-border bg-surface px-2 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
            >
              <option value="Symptoms">Symptoms</option>
              <option value="Observations">Observations</option>
              <option value="Treatment Plan">Treatment Plan</option>
              <option value="General">General</option>
            </select>
          </label>
          <span aria-hidden="true">·</span>
          <span className="tabular-clinical font-mono">
            {draft.length}/{MAX_NOTE_CHARS} {isTa ? "எழுத்துக்கள்" : "chars"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCopyDraft}
            disabled={draft.trim().length === 0}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-success" />
            ) : (
              <ClipboardCopy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? (isTa ? "நகலெடுக்கப்பட்டது" : "Copied") : isTa ? "நகலெடு" : "Copy"}</span>
          </Button>

          <a
            href={whatsappPrepUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground whitespace-nowrap shrink-0"
            title={`Share clinical note with ${CLINIC_WHATSAPP_DISPLAY}`}
          >
            <MessageCircle className="h-3.5 w-3.5 text-success" />
            <span>{isTa ? "WhatsApp-இல் பகிர்" : "Share to Clinic"}</span>
          </a>

          <Button type="button" size="sm" onClick={handleSaveObservation} className="btn-mayfly">
            <Save className="h-3.5 w-3.5" />
            <span>{isTa ? "மருத்துவக் குறிப்பைச் சேமி" : "Save Clinical Note"}</span>
          </Button>
        </div>
      </div>

      {/* Saved Rich-Text Clinical Notes Log */}
      {observations.length > 0 && (
        <div className="mt-5 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">
              {isTa ? "சேமித்த மருத்துவக் குறிப்புகள்" : "Saved Consultation Clinical Notes"}
            </p>
            <div className="flex flex-wrap items-center gap-1">
              {(["All", "Symptoms", "Observations", "Treatment Plan", "General"] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCategory(cat)}
                    className={cn(
                      "rounded-[6px] px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                      filterCategory === cat
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-surface hover:text-foreground",
                    )}
                  >
                    {cat}
                  </button>
                ),
              )}
            </div>
          </div>

          <ul className="mt-3 divide-y divide-border/80">
            {visibleObservations.slice(0, 5).map((obs) => (
              <li
                key={obs.id}
                className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    {obs.urgent && (
                      <>
                        <span className="font-semibold text-crimson">
                          {isTa ? "அவசர அறிகுறி" : "Urgent Symptom"}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-semibold text-primary">{obs.category ?? "General"}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-clinical font-mono">
                      {formatSavedTime(obs.savedAt)}
                    </span>
                    {obs.authorLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{obs.authorLabel}</span>
                      </>
                    )}
                  </div>
                  <div className="mt-1.5">
                    <SafeRichTextDisplay content={obs.content} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteObservation(obs.id)}
                  aria-label="Delete saved clinical note"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-muted-foreground transition-colors hover:bg-secondary hover:text-crimson cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
