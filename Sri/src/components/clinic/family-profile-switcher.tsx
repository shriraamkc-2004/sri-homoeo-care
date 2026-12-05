import type { Locale } from "@/lib/i18n";
import type { AppointmentEntity, UserAccount } from "@/lib/clinic-store";
import type { PatientProfileSelection } from "@/lib/profile-context";
import { ProfileSwitcher } from "@/components/clinic/profile-switcher";

export type DashboardProfileSelection = PatientProfileSelection;

interface FamilyProfileSwitcherProps {
  activeUser?: UserAccount;
  selectedProfile?: DashboardProfileSelection;
  onSelectProfile?: (next: DashboardProfileSelection) => void;
  allUserAppointments: AppointmentEntity[];
  locale: Locale;
}

/**
 * Compatibility wrapper delegating to `ProfileSwitcher` (powered by `usePatientProfile`).
 */
export function FamilyProfileSwitcher({
  onSelectProfile,
  allUserAppointments,
  locale,
}: FamilyProfileSwitcherProps) {
  return (
    <ProfileSwitcher
      allUserAppointments={allUserAppointments}
      locale={locale}
      {...(onSelectProfile ? { onProfileSwitched: onSelectProfile } : {})}
    />
  );
}
