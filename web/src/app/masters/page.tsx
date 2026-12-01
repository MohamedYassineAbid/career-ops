import { BookOpenCheck } from "lucide-react";
import { StudyBody, StudyTabs, type StudySection } from "@/components/study-leads";

export const dynamic = "force-dynamic";

const SECTION: StudySection = {
  base: "/masters",
  noun: "master's",
  leadsFile: "data/masters-leads.tsv",
  guidesDir: "data/masters-apply",
  types: ["Programme", "Scholarship", "Government"],
  requirementLabel: "requirement",
  docs: [
    {
      slug: "overview",
      title: "Overview & funding",
      description: "When a master's makes sense for you, how each route is funded, and which ones need an English test.",
      file: "data/masters-overview.md",
    },
    {
      slug: "no-test",
      title: "No-test routes",
      description: "Funded master's and PhD routes you can apply to without an English or French test (Russia, Türkiye, Korea, China, Hungary, Italy, Switzerland).",
      file: "data/no-test-routes.md",
    },
  ],
};

export default async function MastersPage({ searchParams }: { searchParams: Promise<{ doc?: string; type?: string; n?: string }> }) {
  const { doc, type, n } = await searchParams;
  return (
    <div className="space-y-6">
      <header className="flex items-start gap-3">
        <BookOpenCheck className="mt-1 h-6 w-6 shrink-0" aria-hidden />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Masters</h1>
          <p className="text-sm text-muted">
            Funded master&apos;s programmes and scholarships. Read from your own files in <code>data/</code>; edit them
            there, or ask the agent to update them.
          </p>
        </div>
      </header>
      <StudyTabs section={SECTION} slug={doc} />
      <StudyBody section={SECTION} slug={doc} type={type} n={n} />
    </div>
  );
}
