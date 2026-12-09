import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/api";
import { MAX_FILE_BYTES, readMime, stripImageMetadata } from "@/features/projects/files";
import type { Database } from "@/lib/database.types";
import { keysetFilter, PAGE_SIZE, pageParams, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import type { MetricValues } from "./csv";

type Tables = Database["public"]["Tables"];
type Functions = Database["public"]["Functions"];

export type Report = Tables["reports"]["Row"];
export type ReportListRow = Report & {
  projects: { title: string; brands: { name: string } | null } | null;
};
export type ReportPatch = Omit<
  Tables["reports"]["Update"],
  "id" | "project_id" | "created_at" | "updated_at" | "published_at" | "published_by"
>;
export type AdminMetric = Database["public"]["Views"]["report_metrics_calc"]["Row"];
export type ReportFile = Tables["report_files"]["Row"];
export type BrandReport = Functions["brand_report"]["Returns"][number];
export type BrandMetric = Functions["brand_report_metrics"]["Returns"][number];
export type BrandReportFile = Functions["brand_report_files"]["Returns"][number];
export type BrandReportListRow = Functions["brand_reports_page"]["Returns"][number];

/** What the brand view, the admin Preview and the PDF all render (brand RPC output only). */
export type BrandReportData = {
  report: BrandReport;
  metrics: BrandMetric[];
  files: BrandReportFile[];
};

// Reports are mostly static once published.
const STATIC = 10 * 60_000;

export const reportKeys = {
  all: ["reports"] as const,
  list: (projectId: string | null) => ["reports", "list", projectId ?? "all"] as const,
  detail: (id: string) => ["report", id] as const,
  metrics: (id: string) => ["report", id, "metrics"] as const,
  files: (id: string) => ["report", id, "files"] as const,
  brandList: (projectId: string | null, limit: number) =>
    ["reports", "brand", projectId ?? "all", limit] as const,
  brandData: (id: string) => ["report", id, "brand"] as const,
  url: (path: string, download?: string) => ["report-url", path, download ?? ""] as const,
};

// Admin ---------------------------------------------------------------------------------------------

type ListCursor = { created_at: string; id: string };

/** Admin list (one project, or all), newest first, keyset on (created_at, id). */
export const useAdminReports = (projectId: string | null) =>
  useInfiniteQuery({
    queryKey: reportKeys.list(projectId),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const cursor = pageParam as ListCursor | null;
      let q = supabase
        .from("reports")
        .select("*, projects(title, brands(name))")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(PAGE_SIZE);
      if (projectId) q = q.eq("project_id", projectId);
      if (cursor) {
        q = q.or(
          keysetFilter([
            { column: "created_at", value: cursor.created_at, ascending: false },
            { column: "id", value: cursor.id, ascending: false },
          ]),
        );
      }
      const { data, error } = await q;
      if (error) throw error;
      return toPage(data as ReportListRow[], PAGE_SIZE, (r) => ({
        created_at: r.created_at,
        id: r.id,
      }));
    },
  });

export const useReport = (id: string) =>
  useQuery({
    queryKey: reportKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await supabase.from("reports").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

/** At most 300 rows per report (database cap), so one request. */
export const useReportMetrics = (id: string) =>
  useQuery({
    queryKey: reportKeys.metrics(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("report_metrics_calc")
        .select("*")
        .eq("report_id", id)
        .order("sort")
        .order("created_at")
        .limit(300);
      if (error) throw error;
      return data;
    },
  });

/** At most 30 per report (database cap). */
export const useReportFiles = (id: string) =>
  useQuery({
    queryKey: reportKeys.files(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("report_files")
        .select("*")
        .eq("report_id", id)
        .order("sort")
        .order("created_at")
        .limit(30);
      if (error) throw error;
      return data;
    },
  });

export type NewReport = { title: string; period_start: string; period_end: string };

export function useCreateReport(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (values: NewReport) => {
      const { data, error } = await supabase
        .from("reports")
        .insert({ ...values, project_id: projectId })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.all }),
  });
}

function useInvalidateReport(id: string) {
  const client = useQueryClient();
  return () => {
    client.invalidateQueries({ queryKey: reportKeys.detail(id) });
    client.invalidateQueries({ queryKey: reportKeys.all });
  };
}

export function useUpdateReport(id: string) {
  const invalidate = useInvalidateReport(id);
  return useMutation({
    mutationFn: async (patch: ReportPatch) => {
      const { error } = await supabase.from("reports").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteReport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (report: Report) => {
      const files = await supabase
        .from("report_files")
        .select("storage_path")
        .eq("report_id", report.id);
      const { error } = await supabase.from("reports").delete().eq("id", report.id);
      if (error) throw error;
      const paths = [
        ...(files.data ?? []).map((f) => f.storage_path),
        ...(report.pdf_path ? [report.pdf_path] : []),
      ];
      if (paths.length) await supabase.storage.from("reports").remove(paths);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.all }),
  });
}

export function useSaveMetric(reportId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: MetricValues }) => {
      const { error } = id
        ? await supabase.from("report_metrics").update(values).eq("id", id)
        : await supabase.from("report_metrics").insert({ ...values, report_id: reportId });
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.metrics(reportId) }),
  });
}

export function useImportMetrics(reportId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (rows: MetricValues[]) => {
      const { error } = await supabase
        .from("report_metrics")
        .insert(rows.map((r, i) => ({ ...r, report_id: reportId, sort: 1000 + i })));
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.metrics(reportId) }),
  });
}

export function useDeleteMetric(reportId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("report_metrics").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.metrics(reportId) }),
  });
}

/**
 * Screenshot of insights: images only, ≤ 10 MB, re-encoded to JPEG in the browser (EXIF/GPS gone,
 * and JPEG so the PDF can embed it), saved as {report_id}/shot-{uuid}.jpg in the private bucket.
 */
export function useUploadScreenshot(reportId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, caption }: { file: File; caption: string }) => {
      if (file.size > MAX_FILE_BYTES) throw new Error("size");
      const mime = await readMime(file);
      if (!mime || mime === "application/pdf") throw new Error("type");
      const body = await stripImageMetadata(file, "image/jpeg");
      if (body.size > MAX_FILE_BYTES) throw new Error("size");
      const path = `${reportId}/shot-${crypto.randomUUID()}.jpg`;
      const bucket = supabase.storage.from("reports");
      const upload = await bucket.upload(path, body, { contentType: "image/jpeg", upsert: false });
      if (upload.error) throw upload.error;
      const { error } = await supabase
        .from("report_files")
        .insert({ report_id: reportId, storage_path: path, caption: caption.trim() || null });
      if (error) {
        await bucket.remove([path]);
        throw error;
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.files(reportId) }),
  });
}

export function useDeleteScreenshot(reportId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (file: ReportFile) => {
      const { error } = await supabase.from("report_files").delete().eq("id", file.id);
      if (error) throw error;
      await supabase.storage.from("reports").remove([file.storage_path]);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.files(reportId) }),
  });
}

/** Brand-facing data straight from the brand RPCs (admin may read drafts for Preview/PDF). */
async function fetchBrandData(id: string): Promise<BrandReportData | null> {
  const [report, metrics, files] = await Promise.all([
    supabase.rpc("brand_report", { p_report: id }),
    supabase.rpc("brand_report_metrics", { p_report: id }),
    supabase.rpc("brand_report_files", { p_report: id }),
  ]);
  if (report.error) throw report.error;
  if (metrics.error) throw metrics.error;
  if (files.error) throw files.error;
  const row = report.data[0];
  return row ? { report: row, metrics: metrics.data, files: files.data } : null;
}

/**
 * Publish: render the PDF from the brand RPC data (exactly what the brand sees), upload it to
 * the private bucket, then flip the status. The database refuses publishing without the file.
 */
export function usePublishReport(report: Report) {
  const invalidate = useInvalidateReport(report.id);
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const data = await fetchBrandData(report.id);
      if (!data) throw new Error("missing");
      const { renderReportPdf } = await import("./pdf/render");
      const blob = await renderReportPdf(data, signedUrl);
      if (blob.size > MAX_FILE_BYTES) throw new Error("size");
      const path = `${report.id}/report-${crypto.randomUUID()}.pdf`;
      const bucket = supabase.storage.from("reports");
      const upload = await bucket.upload(path, blob, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (upload.error) throw upload.error;
      const { error } = await supabase
        .from("reports")
        .update({ status: "published", pdf_path: path })
        .eq("id", report.id);
      if (error) {
        await bucket.remove([path]);
        throw error;
      }
      if (report.pdf_path && report.pdf_path !== path) await bucket.remove([report.pdf_path]);
    },
    onSuccess: () => {
      invalidate();
      client.invalidateQueries({ queryKey: reportKeys.brandData(report.id) });
    },
  });
}

export function useUnpublishReport(id: string) {
  const invalidate = useInvalidateReport(id);
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("reports").update({ status: "draft" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// Shared --------------------------------------------------------------------------------------------

/** Signed URLs in the private bucket last 10 minutes (the cache refreshes them at 8). */
async function signedUrl(path: string, download?: string) {
  const { data, error } = await supabase.storage
    .from("reports")
    .createSignedUrl(path, 600, download ? { download } : undefined);
  if (error) throw error;
  return data.signedUrl;
}

export const useReportFileUrl = (path: string) =>
  useQuery({
    queryKey: reportKeys.url(path),
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: () => signedUrl(path),
  });

export const useBrandReportData = (id: string, enabled = true) =>
  useQuery({
    queryKey: reportKeys.brandData(id),
    enabled: Boolean(id) && enabled,
    staleTime: STATIC,
    queryFn: () => fetchBrandData(id),
  });

/** PDF download: a fresh 60-second signed link, named for the brand. */
export function useDownloadReportPdf() {
  return useMutation({
    mutationFn: async ({ id, fileName }: { id: string; fileName: string }) => {
      const { data: path, error } = await supabase.rpc("brand_report_pdf", { p_report: id });
      if (error) throw error;
      if (!path) throw new Error("missing");
      const { data, error: signError } = await supabase.storage
        .from("reports")
        .createSignedUrl(path, 60, { download: fileName });
      if (signError) throw signError;
      window.location.assign(data.signedUrl);
    },
  });
}

// Brand ---------------------------------------------------------------------------------------------

type BrandCursor = { at: string; id: string };

export function useBrandReports(projectId: string | null = null, limit = PAGE_SIZE) {
  const me = useMe().data;
  return useInfiniteQuery({
    queryKey: reportKeys.brandList(projectId, limit),
    enabled: me?.role === "brand" && me.status === "active",
    staleTime: STATIC,
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("brand_reports_page", {
        p_project: projectId ?? undefined,
        p_cursor: (pageParam as BrandCursor | null) ?? undefined,
        p_limit: limit,
      });
      if (error) throw error;
      return toPage(data, limit, (r) => ({ at: r.published_at, id: r.id }));
    },
  });
}
