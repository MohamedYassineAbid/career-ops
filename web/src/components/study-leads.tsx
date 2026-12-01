import Link from "next/link";
import { FileWarning, ExternalLink, BookOpen, ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompanyLogo } from "@/components/company-logo";
import { ReportMarkdown } from "@/components/report-markdown";
import { careerOpsRoot } from "@/lib/career-ops";
import { cn } from "@/lib/cn";
import { readPhdDoc } from "@/lib/phd-docs.mjs";
import { daysUntil, guideFileFor, listPhdGuides, readPhdGuide, readPhdLeads, sortPhdLeads } from "@/lib/phd-leads.mjs";

// One study section (PhD, Masters): a deadline-sorted leads table, a how-to-apply
// guide per lead, and reference documents as tabs. Everything is read from the
// user's own files under data/; nothing here writes.

export type StudyDoc = { slug: string; title: string; description: string; file: string };

export type StudySection = {
  base: string; // "/phd"
  noun: string; // "PhD" — used in sentences ("36 PhD leads")
  leadsFile: string; // "data/phd-leads.tsv"
  guidesDir: string; // "data/phd-apply"
  types: string[]; // filter chips; "All" is added automatically
  requirementLabel?: string; // header of the eligibility column (default "diploma")
  docs: StudyDoc[];
};

type Lead = {
  n: string; institution: string; programme: string; field: string; type: string; country: string;
  eligibility: string; deadline: string; start: string; fit: string; status: string; url: string; notes: string;
};

export function StudyTabs({ section, slug }: { section: StudySection; slug?: string }) {
  const onLeads = !slug || slug === "leads" || slug === "guide";
  return (
    <nav className="flex flex-wrap gap-2" aria-label={`${section.noun} sections`}>
      <Tab href={`${section.base}?doc=leads`} active={onLeads} label="Leads" />
      {section.docs.map((d) => (
        <Tab key={d.slug} href={`${section.base}?doc=${d.slug}`} active={!onLeads && d.slug === slug} label={d.title} />
      ))}
    </nav>
  );
}

/** Renders whichever view the query asks for: a guide, the leads table, or a doc. */
export function StudyBody({ section, slug, type, n }: { section: StudySection; slug?: string; type?: string; n?: string }) {
  if (slug === "guide") return <GuideView section={section} n={n} />;
  if (!slug || slug === "leads") return <LeadsView section={section} type={type} />;
  return <DocView section={section} slug={slug} />;
}

function Tab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-md border px-3 py-1.5 text-sm transition-colors",
        active ? "border-foreground font-medium" : "border-border text-muted hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted">
      <FileWarning className="h-4 w-4" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

async function DocView({ section, slug }: { section: StudySection; slug: string }) {
  const doc = section.docs.find((d) => d.slug === slug) ?? section.docs[0];
  if (!doc) return <Card className="p-6"><Notice>No documents configured.</Notice></Card>;
  const result = await readPhdDoc(careerOpsRoot(), doc);
  return (
    <>
      <p className="text-sm text-muted">
        {doc.description} <span className="opacity-70">({doc.file})</span>
      </p>
      <Card className="p-6">
        {result.status === "ok" && (
          <div className="report-prose">
            <ReportMarkdown>{result.content}</ReportMarkdown>
          </div>
        )}
        {result.status === "missing" && (
          <Notice>
            <code>{doc.file}</code> does not exist yet. Ask the agent to create it.
          </Notice>
        )}
        {result.status === "error" && (
          <Notice>
            Could not read <code>{doc.file}</code>: {result.message}
          </Notice>
        )}
      </Card>
    </>
  );
}

async function GuideView({ section, n }: { section: StudySection; n?: string }) {
  const result = await readPhdGuide(careerOpsRoot(), n ?? "", section.guidesDir);
  return (
    <>
      <Link href={`${section.base}?doc=leads`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> All leads
      </Link>
      <Card className="p-6">
        {result.status === "ok" && (
          <>
            <p className="mb-4 text-xs text-faint">{result.file}</p>
            <div className="report-prose">
              <ReportMarkdown>{result.content}</ReportMarkdown>
            </div>
          </>
        )}
        {result.status === "missing" && <Notice>No application guide for lead #{n} yet. Ask the agent to write one.</Notice>}
        {result.status === "error" && <Notice>Could not read the guide: {result.message}</Notice>}
      </Card>
    </>
  );
}

async function LeadsView({ section, type }: { section: StudySection; type?: string }) {
  const result = await readPhdLeads(careerOpsRoot(), section.leadsFile);
  if (result.status !== "ok") {
    return (
      <Card className="p-6">
        <Notice>
          {result.status === "missing" ? (
            <><code>{section.leadsFile}</code> does not exist yet. Ask the agent to search to create it.</>
          ) : (
            <>Could not read <code>{section.leadsFile}</code>: {result.message}</>
          )}
        </Notice>
      </Card>
    );
  }

  const types = ["All", ...section.types];
  const today = new Date();
  const guides = await listPhdGuides(careerOpsRoot(), section.guidesDir);
  const all = sortPhdLeads(result.leads, today) as Lead[];
  const active = types.find((t) => t.toLowerCase() === (type ?? "all").toLowerCase()) ?? "All";
  const shown = active === "All" ? all : all.filter((l) => l.type.toLowerCase() === active.toLowerCase());
  const count = (t: string) => (t === "All" ? all.length : all.filter((l) => l.type.toLowerCase() === t.toLowerCase()).length);
  const dueSoon = all.filter((l) => {
    const d = daysUntil(l.deadline, today);
    return d !== null && d >= 0 && d <= 21 && !/skip/i.test(l.status);
  }).length;

  return (
    <>
      <p className="text-sm text-muted">
        {all.length} {section.noun} leads, sorted by deadline.{" "}
        {dueSoon > 0 && <span className="font-medium text-foreground">{dueSoon} close within 3 weeks.</span>}{" "}
        <span className="opacity-70">({section.leadsFile})</span>
      </p>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
        {types.filter((t) => t === "All" || count(t) > 0).map((t) => (
          <Link
            key={t}
            href={t === "All" ? `${section.base}?doc=leads` : `${section.base}?doc=leads&type=${t.toLowerCase()}`}
            aria-current={active === t ? "true" : undefined}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              active === t ? "border-brand/40 bg-brand-soft text-brand-text" : "border-border text-muted hover:text-foreground",
            )}
          >
            {t} <span className="tabular-nums opacity-70">{count(t)}</span>
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border">
        <table aria-label={`${section.noun} leads`} className="w-full min-w-[56rem] text-sm">
          <thead className="bg-surface/60 text-left text-xs uppercase tracking-wide text-faint">
            <tr>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">#</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">institution</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">programme</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">type</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">{section.requirementLabel ?? "diploma"}</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">deadline</th>
              <th className="hidden whitespace-nowrap px-4 py-2.5 font-medium lg:table-cell">start</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">fit</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">status</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-medium">guide</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((l) => (
              <LeadRow key={l.n} section={section} lead={l} today={today} hasGuide={guideFileFor(l.n, guides) !== null} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function LeadRow({ section, lead: l, today, hasGuide }: { section: StudySection; lead: Lead; today: Date; hasGuide: boolean }) {
  const days = daysUntil(l.deadline, today);
  const skipped = /skip/i.test(l.status) || /not eligible/i.test(l.eligibility);
  return (
    <tr className={cn("group align-top transition-colors hover:bg-surface/40", skipped && "opacity-55")}>
      <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums">#{l.n}</td>
      <td className="px-4 py-3 font-medium">
        <div className="flex items-center gap-2.5">
          <CompanyLogo name={l.institution} size={20} />
          <div className="min-w-0">
            <span className="block max-w-52 truncate" title={l.institution}>{l.institution}</span>
            <span className="block text-xs font-normal text-faint">{l.country}</span>
          </div>
        </div>
      </td>
      <td className="min-w-[22rem] px-4 py-3 text-muted">
        <div className="flex items-start gap-2">
          <span className="block" title={l.programme}>{l.programme}</span>
          {l.url && (
            <a href={l.url} target="_blank" rel="noreferrer" title={l.url} className="mt-0.5 inline-flex shrink-0 items-center text-brand-text hover:underline">
              <ExternalLink className="size-3.5" aria-label="Open posting" />
            </a>
          )}
        </div>
        <span className="mt-0.5 block text-xs text-faint">{l.field}</span>
        {l.notes && <span className="mt-0.5 block max-w-96 text-xs text-faint">{l.notes}</span>}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted">{l.type}</td>
      <td className="whitespace-nowrap px-4 py-3">
        <Badge tone={eligibilityTone(l.eligibility)}>{l.eligibility || "—"}</Badge>
      </td>
      <td className="whitespace-nowrap px-4 py-3 tabular-nums">
        {l.deadline ? (
          <>
            <span className={cn(days !== null && days < 0 ? "text-faint line-through" : "text-foreground")}>{l.deadline}</span>
            {days !== null && days >= 0 && (
              <span className={cn("block text-xs", days <= 14 ? "font-medium text-red-700 dark:text-red-400" : "text-faint")}>
                {days === 0 ? "today" : `in ${days} d`}
              </span>
            )}
          </>
        ) : (
          <span className="text-faint">—</span>
        )}
      </td>
      <td className="hidden whitespace-nowrap px-4 py-3 text-faint tabular-nums lg:table-cell">{l.start || "—"}</td>
      <td className="whitespace-nowrap px-4 py-3">
        <Badge tone={l.fit === "High" ? "good" : l.fit === "Medium" ? "warn" : "muted"}>{l.fit || "—"}</Badge>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted">{l.status || "—"}</td>
      <td className="whitespace-nowrap px-4 py-3">
        {hasGuide ? (
          <Link href={`${section.base}?doc=guide&n=${encodeURIComponent(l.n)}`} className="inline-flex items-center gap-1.5 text-brand-text hover:underline">
            <BookOpen className="size-3.5" aria-hidden /> How to apply
          </Link>
        ) : (
          <span className="text-faint">—</span>
        )}
      </td>
    </tr>
  );
}

function eligibilityTone(e: string): "good" | "warn" | "bad" | "muted" {
  if (/^(direct|eligible|no test)/i.test(e)) return "good";
  if (/not eligible/i.test(e)) return "bad";
  if (/check|case|master|test/i.test(e)) return "warn";
  return "muted";
}
