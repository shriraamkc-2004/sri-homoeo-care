import { createFileRoute } from "@tanstack/react-router";
import ClinicExperience from "@/components/clinic/clinic-experience";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sri Homoeo Care | Cure at the Core" },
      {
        name: "description",
        content:
          "100% online homoeopathic consultations with Dr. Sriindhuja C, BHMS, MSc (Psychology) daily 6:00 PM – 8:00 PM IST. 15-minute slots, digital prescriptions, and doorstep remedy delivery.",
      },
      { property: "og:title", content: "Sri Homoeo Care | Cure at the Core" },
      {
        property: "og:description",
        content:
          "Constitutional online homoeopathic care by Dr. Sriindhuja C · Daily 6:00 PM – 8:00 PM IST.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <ClinicExperience />;
}
