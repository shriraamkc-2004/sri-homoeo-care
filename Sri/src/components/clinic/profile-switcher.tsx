import { useState } from "react";
import { Check, Plus, ShieldCheck, User, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  calculateAgeFromDob,
  getIstTodayString,
  type AppointmentEntity,
  type FamilyMemberProfile,
} from "@/lib/clinic-store";
import { usePatientProfile, type PatientProfileSelection } from "@/lib/profile-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ProfileSwitcherProps {
  allUserAppointments: AppointmentEntity[];
  locale: Locale;
  /** Optional hook for parent views to reset transient UI panels (e.g. open Rx modal) on switch */
  onProfileSwitched?: (next: PatientProfileSelection) => void;
}

const RELATIONSHIPS = [
  "Spouse",
  "Child",
  "Mother",
  "Father",
  "Sibling",
  "Grandparent",
  "Dependent",
] as const;

const GENDERS: FamilyMemberProfile["gender"][] = ["Female", "Male", "Other", "Prefer not to say"];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/**
 * Interactive Patient Dashboard profile switcher powered directly by `usePatientProfile`.
 * Toggles between the primary patient account, individual linked family members,
 * or the combined household summary, updating persisted view state immediately.
 */
export function ProfileSwitcher({
  allUserAppointments,
  locale,
  onProfileSwitched,
}: ProfileSwitcherProps) {
  const {
    activeUser,
    selection,
    familyMembers,
    displayName,
    relationshipLabel,
    selectProfile,
    addFamilyMember,
  } = usePatientProfile();

  const [addFormOpen, setAddFormOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState<string>("Spouse");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<FamilyMemberProfile["gender"]>("Female");
  const [bloodGroup, setBloodGroup] = useState("");
  const [knownAllergies, setKnownAllergies] = useState("");

  if (!activeUser) return null;

  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);

  const handleSwitch = (next: PatientProfileSelection) => {
    selectProfile(next);
    onProfileSwitched?.(next);
  };

  const countUpcomingForProfile = (profileId: string | "all") =>
    allUserAppointments.filter((a) => {
      const activeStatus =
        a.status === "Booked" ||
        a.status === "Waiting" ||
        a.status === "In Consultation" ||
        a.status === "Rescheduled";
      if (!activeStatus) return false;
      if (profileId === "all") return true;
      return a.profileId === profileId;
    }).length;

  const handleCreateFamilyMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    if (!trimmedName || !dob) {
      toast.error(
        isTa
          ? "குடும்ப உறுப்பினரின் பெயர் மற்றும் பிறந்த தேதியை உள்ளிடவும்."
          : "Please enter the family member's name and date of birth.",
      );
      return;
    }

    const created = addFamilyMember({
      fullName: trimmedName,
      dob,
      gender,
      relationship,
      ...(bloodGroup.trim() ? { bloodGroup: bloodGroup.trim().toUpperCase() } : {}),
      ...(knownAllergies.trim() ? { knownAllergies: knownAllergies.trim() } : {}),
    });

    if (created) {
      onProfileSwitched?.(created.id);
      toast.success(
        isTa
          ? `${created.fullName} (${created.relationship}) சுயவிவரம் சேர்க்கப்பட்டது.`
          : `Added ${created.fullName} (${created.relationship}) and switched care view.`,
      );
      setFullName("");
      setDob("");
      setBloodGroup("");
      setKnownAllergies("");
      setAddFormOpen(false);
    }
  };

  const selfUpcomingCount = countUpcomingForProfile(activeUser.id);
  const totalHouseholdUpcoming = countUpcomingForProfile("all");
  const selfAge = calculateAgeFromDob(activeUser.dob);

  return (
    <section
      aria-label={isTa ? "குடும்ப சுயவிவர மாற்றம்" : "Patient Profile Switcher"}
      className="clinical-hairline-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-primary/35 bg-accent/65 text-primary">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-bold text-foreground">
                {isTa ? "குடும்ப சுயவிவர மாற்றம்" : "Profile Switcher"}
              </h2>
              <span aria-hidden="true" className="text-xs text-border">
                ·
              </span>
              <span className="text-xs font-medium text-primary">
                {displayName} ({relationshipLabel})
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {isTa
                ? "ஒரே உள்நுழைவில் உங்கள் மற்றும் குடும்ப உறுப்பினர்களின் ஆலோசனைகள், மருந்துச்சீட்டுகள் & ஆரோக்கியப் பதிவுகளை நிர்வகிக்கவும்"
                : "Toggle between your primary account and linked family profiles to update appointments, Rx records & health trends"}
            </p>
          </div>
        </div>

        <Button
          size="sm"
          variant={addFormOpen ? "outline" : "default"}
          onClick={() => setAddFormOpen((prev) => !prev)}
        >
          {addFormOpen ? <X className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
          <span>
            {addFormOpen
              ? isTa
                ? "மூடு"
                : "Close"
              : isTa
                ? "குடும்ப உறுப்பினர் சேர்க்க"
                : "Add Family Member"}
          </span>
        </Button>
      </div>

      {/* Switchable Profile Strip */}
      <div
        role="tablist"
        aria-label={isTa ? "நோயாளி சுயவிவரங்கள்" : "Patient Profiles"}
        className="mt-4 flex flex-wrap items-stretch gap-2.5"
      >
        {/* Primary Self Profile */}
        <button
          type="button"
          role="tab"
          aria-selected={selection === "self"}
          onClick={() => handleSwitch("self")}
          className={cn(
            "group flex min-w-[180px] items-center gap-3 rounded-[10px] border px-3.5 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            selection === "self"
              ? "border-primary bg-accent/70 shadow-xs"
              : "border-border bg-surface/65 hover:border-primary/45 hover:bg-card",
          )}
        >
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border font-mono text-xs font-bold",
              selection === "self"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground",
            )}
          >
            {getInitials(activeUser.fullName)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-bold text-foreground">
                {activeUser.fullName}
              </span>
              {selection === "self" && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
            </div>
            <p className="tabular-clinical mt-0.5 text-[11px] text-muted-foreground">
              {isTa ? "சுய" : "Self"} · {selfAge}y
              {selfUpcomingCount > 0 ? ` · ${selfUpcomingCount} upcoming` : ""}
            </p>
          </div>
        </button>

        {/* Linked Family Member Profiles */}
        {familyMembers.map((member) => {
          const isActive = selection === member.id;
          const age = calculateAgeFromDob(member.dob);
          const upcoming = countUpcomingForProfile(member.id);
          return (
            <button
              key={member.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSwitch(member.id)}
              className={cn(
                "group flex min-w-[185px] items-center gap-3 rounded-[10px] border px-3.5 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "border-primary bg-accent/70 shadow-xs"
                  : "border-border bg-surface/65 hover:border-primary/45 hover:bg-card",
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border font-mono text-xs font-bold",
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-primary",
                )}
              >
                {getInitials(member.fullName)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-foreground">
                    {member.fullName}
                  </span>
                  {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                </div>
                <p className="tabular-clinical mt-0.5 text-[11px] text-muted-foreground">
                  {member.relationship} · {age}y{member.bloodGroup ? ` · ${member.bloodGroup}` : ""}
                  {upcoming > 0 ? ` · ${upcoming} upcoming` : ""}
                </p>
              </div>
            </button>
          );
        })}

        {/* Combined Household View Option */}
        {familyMembers.length > 0 && (
          <button
            type="button"
            role="tab"
            aria-selected={selection === "all"}
            onClick={() => handleSwitch("all")}
            className={cn(
              "flex items-center gap-2.5 rounded-[10px] border px-3.5 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selection === "all"
                ? "border-primary bg-accent/70 shadow-xs"
                : "border-border bg-surface/65 hover:border-primary/45 hover:bg-card",
            )}
          >
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border",
                selection === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              <User className="h-4 w-4" />
            </span>
            <div>
              <span className="block text-xs font-bold text-foreground">
                {isTa ? "அனைத்து குடும்பம்" : "All Household"}
              </span>
              <span className="tabular-clinical block text-[11px] text-muted-foreground">
                {familyMembers.length + 1} profiles · {totalHouseholdUpcoming} active
              </span>
            </div>
          </button>
        )}
      </div>

      {/* Inline Add Family Member Form */}
      {addFormOpen && (
        <form
          onSubmit={handleCreateFamilyMember}
          className="animate-clinical-in mt-4 space-y-4 rounded-[10px] border border-primary/40 bg-surface/80 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Plus className="h-3.5 w-3.5 text-primary" />
              <span>
                {isTa ? "புதிய குடும்ப உறுப்பினர் சுயவிவரம் சேர்க்க" : "Link a Family Member Profile"}
              </span>
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              <span>Isolated records per member</span>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Full Name *</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Karthik Subramanian"
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Relationship *</span>
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                {RELATIONSHIPS.map((rel) => (
                  <option key={rel} value={rel}>
                    {rel}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Date of Birth *</span>
              <input
                type="date"
                required
                max={todayIst}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Gender</span>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as FamilyMemberProfile["gender"])}
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Blood Group (Optional)</span>
              <input
                type="text"
                maxLength={6}
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                placeholder="e.g. O+, B+, AB-"
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Known Allergies (Optional)</span>
              <input
                type="text"
                value={knownAllergies}
                onChange={(e) => setKnownAllergies(e.target.value)}
                placeholder="e.g. Dust, Pollen, None"
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" size="sm" variant="outline" onClick={() => setAddFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              <UserPlus className="h-3.5 w-3.5" />
              <span>Save & Switch Profile</span>
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
