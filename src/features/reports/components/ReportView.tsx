import { ExternalLink, ImageOff } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCard } from "@/components/ui/StatCard";
import {
  useReportFileUrl,
  type BrandMetric,
  type BrandReportData,
  type BrandReportFile,
} from "../api";
import { fmtCount, fmtCpv, fmtMoney, fmtPct, fmtPeriod, fmtRoas, num } from "../format";
import { kpis, platformName } from "../kpis";
import { BarList } from "./BarList";

const cardTitle = "font-sans text-base font-bold tracking-body";

/**
 * The report as the brand sees it. Everything comes from the brand RPCs: creator codes (or post
 * links once live), billed amounts only. Admin Preview and the PDF render the same data.
 */
export function ReportView({ data, actions }: { data: BrandReportData; actions?: ReactNode }) {
  const { report, metrics, files } = data;
  const highlights = Array.isArray(report.highlights) ? (report.highlights as string[]) : [];

  const columns: Column<BrandMetric>[] = [
    {
      header: "Creator / post",
      cell: (m) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-semibold text-text">{m.label}</span>
          {m.post_url && (
            <a
              href={m.post_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex min-h-11 items-center gap-1 text-xs text-accent hover:underline sm:min-h-0"
            >
              View post <ExternalLink aria-hidden="true" className="size-3" />
            </a>
          )}
        </div>
      ),
    },
    { header: "Platform", cell: (m) => platformName(m.platform) },
    { header: "Views", cell: (m) => fmtCount(m.views), className: "text-right tabular-nums" },
    { header: "Reach", cell: (m) => fmtCount(m.reach), className: "text-right tabular-nums" },
    { header: "ER", cell: (m) => fmtPct(num(m.engagement_rate)), className: "text-right" },
    { header: "Clicks", cell: (m) => fmtCount(m.link_clicks), className: "text-right" },
    { header: "Orders", cell: (m) => fmtCount(m.promo_orders), className: "text-right" },
    {
      header: "Revenue",
      cell: (m) => fmtMoney(num(m.promo_revenue)),
      className: "text-right whitespace-nowrap",
    },
    {
      header: "Creator fee",
      cell: (m) => fmtMoney(num(m.creator_fee)),
      className: "text-right whitespace-nowrap",
    },
    { header: "CPV", cell: (m) => fmtCpv(num(m.cpv)), className: "text-right whitespace-nowrap" },
    { header: "ROAS", cell: (m) => fmtRoas(num(m.roas)), className: "text-right" },
  ];

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-h3 break-words sm:text-h2">{report.title}</h1>
          <p className="text-sm text-muted">
            {report.project_title} · {fmtPeriod(report.period_start, report.period_end)}
          </p>
        </div>
        {actions}
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {kpis(report).map((k) => (
          <StatCard key={k.label} label={k.label} value={k.value} />
        ))}
      </div>
      {num(report.billed_total) !== null ? (
        <p className="text-[13px] text-muted">
          Costs use what you were billed: creator fees {fmtMoney(num(report.billed_creator_fees))} +
          Mira fee {fmtMoney(num(report.billed_mira_fee))} = {fmtMoney(num(report.billed_total))}.
        </p>
      ) : (
        <p className="text-[13px] text-muted">
          Cost figures appear once the billed amounts are in.
        </p>
      )}

      {(report.summary || highlights.length > 0) && (
        <Card variant="surface" className="space-y-2">
          <h2 className={cardTitle}>Summary</h2>
          {report.summary && <p className="text-sm whitespace-pre-line">{report.summary}</p>}
          {highlights.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {highlights.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {metrics.length > 0 && (
        <Card variant="surface" className="space-y-3">
          <h2 className={cardTitle}>Views by creator</h2>
          <BarList
            label="Views by creator"
            items={[...metrics]
              .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
              .slice(0, 10)
              .map((m) => ({ key: m.id, label: m.label, value: m.views ?? 0 }))}
            format={fmtCount}
          />
        </Card>
      )}

      <Card variant="surface" className="overflow-x-auto p-0">
        <h2 className={`${cardTitle} px-5 pt-5 pb-2`}>Per creator</h2>
        <ResponsiveList
          label="Report rows"
          rows={metrics}
          columns={columns}
          rowKey={(m) => m.id}
          empty={<EmptyState title="No rows in this report." />}
        />
      </Card>

      {files.length > 0 && (
        <Card variant="surface" className="space-y-3">
          <h2 className={cardTitle}>Screenshots</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {files.map((f) => (
              <Screenshot key={f.id} file={f} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Screenshot({ file }: { file: BrandReportFile }) {
  const url = useReportFileUrl(file.storage_path);
  return (
    <li className="space-y-1">
      {url.isPending ? (
        <Skeleton className="aspect-[3/4]" />
      ) : url.isError ? (
        <div className="grid aspect-[3/4] place-items-center rounded-md bg-inset text-muted">
          <ImageOff aria-label="Could not load" className="size-5" />
        </div>
      ) : (
        <a href={url.data} target="_blank" rel="noopener noreferrer">
          <img
            src={url.data}
            alt={file.caption ?? "Insights screenshot"}
            loading="lazy"
            className="aspect-[3/4] w-full rounded-md bg-inset object-contain"
          />
        </a>
      )}
      {file.caption && <p className="text-xs text-muted">{file.caption}</p>}
    </li>
  );
}
