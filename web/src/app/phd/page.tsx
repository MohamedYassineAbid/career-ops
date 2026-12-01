import { GraduationCap } from "lucide-react";
import { StudyBody, StudyTabs, type StudySection } from "@/components/study-leads";
import { PHD_DOCS } from "@/lib/phd-docs.mjs";
import { PHD_GUIDES_DIR, PHD_LEADS_FILE } from "@/lib/phd-leads.mjs";

export const dynamic = "force-dynamic";

const SECTION: StudySection = {
  base: "/phd",
  noun: "PhD",
  leadsFile: PHD_LEADS_FILE,
  guidesDir: PHD_GUIDES_DIR,
  types: ["Programme", "Position", "Industrial", "Scholarship", "Master"],
  docs: PHD_DOCS,
};

export default async function PhdPage({ searchParams }: { searchParams: Promise<{ doc?: string; type?: string; n?: string }> }) {
  const { doc, type, n } = await searchParams;
  return (
    <div className="space-y-6">
      <header className="flex items-start gap-3">
        <GraduationCap className="mt-1 h-6 w-6 shrink-0" aria-hidden />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">PhD</h1>
          <p className="text-sm text-muted">
            Industry and academic PhD options. Read from your own files in <code>data/</code>; edit them there, or ask
            the agent to update them.
          </p>
        </div>
      </header>
      <StudyTabs section={SECTION} slug={doc} />
      <StudyBody section={SECTION} slug={doc} type={type} n={n} />
    </div>
  );
}
