import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  calculateAgeFromDob,
  clinicActions,
  useClinicStore,
  type FamilyMemberProfile,
  type UserAccount,
} from "@/lib/clinic-store";

export type PatientProfileSelection = "self" | "all" | string;

export interface PatientProfileContextValue {
  activeUser: UserAccount | null;
  selection: PatientProfileSelection;
  /** Profile ID used to filter clinical records; null when viewing "all" household or signed out */
  activeProfileFilterId: string | null;
  /** Profile ID to pre-select when booking a consultation (defaults to primary self if viewing "all") */
  bookingProfileId: string | null;
  activeMember: FamilyMemberProfile | null;
  familyMembers: FamilyMemberProfile[];
  displayName: string;
  relationshipLabel: string;
  age: number | null;
  /** Stable per-profile storage namespace for isolated wellness & fitness logs */
  storageKey: string;
  selectProfile: (next: PatientProfileSelection) => void;
  addFamilyMember: (
    member: Omit<FamilyMemberProfile, "id" | "guardianConsentAt" | "handoverNotified">,
  ) => FamilyMemberProfile | undefined;
}

const PROFILE_STORAGE_KEY = "shc_active_profile_by_user_v1";

const PatientProfileContext = createContext<PatientProfileContextValue | null>(null);

function readPersistedSelection(userId: string): PatientProfileSelection | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, string>;
    const saved = parsed[userId];
    return typeof saved === "string" && saved.length > 0 ? saved : null;
  } catch {
    return null;
  }
}

function writePersistedSelection(userId: string, selection: PatientProfileSelection) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    const parsed: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    parsed[userId] = selection;
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota errors
  }
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const store = useClinicStore();
  const activeUser = useMemo(
    () => store.users.find((u) => u.id === store.activeUserId) ?? null,
    [store.users, store.activeUserId],
  );

  // Initialize to "self" so SSR and initial client render always match cleanly
  const [selection, setSelection] = useState<PatientProfileSelection>("self");

  // Hydrate persisted selection after mount or when active user changes
  useEffect(() => {
    if (!activeUser || activeUser.role !== "patient") {
      setSelection("self");
      return;
    }

    const fromStore = store.activeMinorProfileId;
    if (fromStore && activeUser.minorProfiles.some((m) => m.id === fromStore)) {
      setSelection(fromStore);
      return;
    }

    const saved = readPersistedSelection(activeUser.id);
    if (
      saved === "self" ||
      saved === "all" ||
      (saved && activeUser.minorProfiles.some((m) => m.id === saved))
    ) {
      setSelection(saved);
      if (saved !== "self" && saved !== "all" && store.activeMinorProfileId !== saved) {
        clinicActions.switchActiveProfile(saved);
      }
      return;
    }

    setSelection("self");
  }, [activeUser?.id, activeUser?.role, activeUser?.minorProfiles, store.activeMinorProfileId]);

  const selectProfile = useCallback(
    (next: PatientProfileSelection) => {
      if (!activeUser) {
        setSelection("self");
        return;
      }

      const valid =
        next === "self" || next === "all" || activeUser.minorProfiles.some((m) => m.id === next);
      const resolved: PatientProfileSelection = valid ? next : "self";

      setSelection(resolved);
      writePersistedSelection(activeUser.id, resolved);

      if (resolved === "self" || resolved === "all") {
        clinicActions.switchActiveProfile(null);
      } else {
        clinicActions.switchActiveProfile(resolved);
      }
    },
    [activeUser],
  );

  const addFamilyMember = useCallback(
    (member: Omit<FamilyMemberProfile, "id" | "guardianConsentAt" | "handoverNotified">) => {
      if (!activeUser) return undefined;
      const created = clinicActions.addFamilyProfile(activeUser.id, member);
      if (created) {
        setSelection(created.id);
        writePersistedSelection(activeUser.id, created.id);
        clinicActions.switchActiveProfile(created.id);
      }
      return created;
    },
    [activeUser],
  );

  const value = useMemo<PatientProfileContextValue>(() => {
    const familyMembers = activeUser?.minorProfiles ?? [];
    const activeMember =
      selection !== "self" && selection !== "all"
        ? (familyMembers.find((m) => m.id === selection) ?? null)
        : null;

    const effectiveSelection: PatientProfileSelection =
      selection === "all" ? "all" : activeMember ? activeMember.id : "self";

    const displayName = !activeUser
      ? ""
      : effectiveSelection === "all"
        ? `${activeUser.fullName} & Family`
        : activeMember
          ? activeMember.fullName
          : activeUser.fullName;

    const relationshipLabel =
      effectiveSelection === "all"
        ? "All Household"
        : activeMember
          ? activeMember.relationship
          : "Self";

    const age = !activeUser
      ? null
      : effectiveSelection === "all"
        ? null
        : activeMember
          ? calculateAgeFromDob(activeMember.dob)
          : calculateAgeFromDob(activeUser.dob);

    const activeProfileFilterId = !activeUser
      ? null
      : effectiveSelection === "all"
        ? null
        : activeMember
          ? activeMember.id
          : activeUser.id;

    const bookingProfileId = !activeUser ? null : activeMember ? activeMember.id : activeUser.id;

    const storageKey = !activeUser
      ? "guest"
      : activeMember
        ? `${activeUser.id}__${activeMember.id}`
        : activeUser.id;

    return {
      activeUser,
      selection: effectiveSelection,
      activeProfileFilterId,
      bookingProfileId,
      activeMember,
      familyMembers,
      displayName,
      relationshipLabel,
      age,
      storageKey,
      selectProfile,
      addFamilyMember,
    };
  }, [activeUser, selection, selectProfile, addFamilyMember]);

  return <PatientProfileContext.Provider value={value}>{children}</PatientProfileContext.Provider>;
}

export function usePatientProfile(): PatientProfileContextValue {
  const ctx = useContext(PatientProfileContext);
  if (!ctx) {
    throw new Error("usePatientProfile must be used within a ProfileProvider");
  }
  return ctx;
}
