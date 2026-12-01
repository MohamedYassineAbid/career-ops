import { FlaskConical } from "lucide-react";
import { StudyBody, StudyTabs, type StudySection } from "@/components/study-leads";

export const dynamic = "force-dynamic";

const SECTION: StudySection = {
  base: "/research-pfe",
  noun: "research PFE",
  leadsFile: "data/research-pfe-leads.tsv",
  guidesDir: "data/research-pfe-apply",
  types: ["Research PFE", "Local", "Summer", "Gap year"],
  requirementLabel: "eligibility",
  docs: [
    {
      slug: "overview",
      title: "Overview & cold e-mail",
      description: "Which lab programmes fit a Feb–Jun 2027 PFE, how research PFEs are obtained, and a cold e-mail template.",
      file: "data/research-pfe-overview.md",
    },
    {
      slug: "notes",
      title: "Earlier notes",
      description: "The first research-PFE search (20 Nov 2026) with École Polytechnique, KAUST, Inria and ruled-out programmes.",
      file: "data/research-pfe-and-phd.md",
    },
  ],
};

export default async function ResearchPfePage({ searchParams }: { searchParams: Promise<{ doc?: string; type?: string; n?: string }> }) {
  const { doc, type, n } = await searchParams;
  return (
    <div className="space-y-6">
      <header className="flex items-start gap-3">
        <FlaskConical className="mt-1 h-6 w-6 shrink-0" aria-hidden />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Research PFE</h1>
          <p className="text-sm text-muted">
            End-of-studies internships in research labs worldwide. Read from your own files in <code>data/</code>; edit
            them there, or ask the agent to update them.
          </p>
        </div>
      </header>
      <StudyTabs section={SECTION} slug={doc} />
      <StudyBody section={SECTION} slug={doc} type={type} n={n} />
    </div>
  );
}
