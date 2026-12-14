import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/api";
import { MAX_FILE_BYTES, readMime, stripImageMetadata, stripPdf } from "@/features/projects/files";
import type { Database } from "@/lib/database.types";
import { keysetFilter, PAGE_SIZE, pageParams, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import type { InvoiceStatus, PaymentMethod, PayoutStatus } from "./format";

type Tables = Database["public"]["Tables"];
type Functions = Database["public"]["Functions"];

export type Invoice = Tables["invoices"]["Row"];
export type InvoiceItem = Tables["invoice_items"]["Row"];
export type Payment = Tables["payments"]["Row"];
export type Payout = Tables["payouts"]["Row"];
export type InvoiceListRow = Invoice & {
  brands: { name: string } | null;
  projects: { title: string } | null;
};
export type PayoutListRow = Payout & {
  creators: { code: string } | null;
  projects: { title: string; brands: { name: string } | null } | null;
};
export type BrandInvoice = Functions["brand_invoice"]["Returns"][number];
export type BrandInvoiceItem = Functions["brand_invoice_items"]["Returns"][number];
export type BrandInvoicePayment = Functions["brand_invoice_payments"]["Returns"][number];
export type BrandInvoiceListRow = Functions["brand_invoices_page"]["Returns"][number];
export type MyPayout = Functions["my_payouts_page"]["Returns"][number];

/** What the brand sees, the admin "brand view" and the PDF all render (brand RPC output only). */
export type BrandInvoiceData = {
  invoice: BrandInvoice;
  items: BrandInvoiceItem[];
  payments: BrandInvoicePayment[];
};

export type Billing = {
  bank_name?: string;
  account_title?: string;
  account_number?: string;
  iban?: string;
  jazzcash_number?: string;
  jazzcash_title?: string;
  easypaisa_number?: string;
  payment_note?: string;
};

export const moneyKeys = {
  invoices: ["invoices"] as const,
  invoiceList: (f: InvoiceFilters) => ["invoices", "list", f] as const,
  invoice: (id: string) => ["invoice", id] as const,
  brandInvoice: (id: string) => ["invoice", id, "brand"] as const,
  brandList: (status: string | null) => ["invoices", "brand", status ?? "all"] as const,
  brandSummary: ["invoices", "brand", "summary"] as const,
  payouts: ["payouts"] as const,
  payoutList: (f: PayoutFilters) => ["payouts", "list", f] as const,
  payoutTotals: ["payouts", "totals"] as const,
  myPayouts: ["payouts", "mine"] as const,
  myPayoutTotals: ["payouts", "mine", "totals"] as const,
  paidRatio: (projectId: string) => ["payouts", "ratio", projectId] as const,
  creatorPayoutDetails: (creatorId: string) => ["creator", creatorId, "payout-details"] as const,
  billing: ["app-settings", "bank_details"] as const,
  fileUrl: (bucket: string, path: string) => ["money-file", bucket, path] as const,
};

// Admin: invoices ------------------------------------------------------------------------------------

export type InvoiceFilters = {
  status: InvoiceStatus | "all" | "unpaid" | "overdue";
  brandId: string;
  projectId: string;
};

type CreatedCursor = { created_at: string; id: string };

export const useAdminInvoices = (f: InvoiceFilters) =>
  useInfiniteQuery({
    queryKey: moneyKeys.invoiceList(f),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const cursor = pageParam as CreatedCursor | null;
      let q = supabase
        .from("invoices")
        .select("*, brands(name), projects(title)")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(PAGE_SIZE);
      if (f.status === "unpaid") q = q.in("status", ["sent", "partially_paid"]);
      else if (f.status === "overdue") {
        q = q
          .in("status", ["sent", "partially_paid"])
          .lt(
            "due_date",
            new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date()),
          );
      } else if (f.status !== "all") q = q.eq("status", f.status);
      if (f.brandId) q = q.eq("brand_id", f.brandId);
      if (f.projectId) q = q.eq("project_id", f.projectId);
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
      return toPage(data as InvoiceListRow[], PAGE_SIZE, (r) => ({
        created_at: r.created_at,
        id: r.id,
      }));
    },
  });

/** One invoice with its lines (≤ a few dozen) and payments (bounded per invoice, cap 200). */
export const useInvoice = (id: string) =>
  useQuery({
    queryKey: moneyKeys.invoice(id),
    queryFn: async () => {
      const [inv, items, payments] = await Promise.all([
        supabase.from("invoices").select("*, brands(name), projects(title)").eq("id", id).single(),
        supabase
          .from("invoice_items")
          .select("*")
          .eq("invoice_id", id)
          .order("sort")
          .order("created_at")
          .limit(200),
        supabase
          .from("payments")
          .select("*")
          .eq("invoice_id", id)
          .order("received_at")
          .order("created_at")
          .limit(200),
      ]);
      if (inv.error) throw inv.error;
      if (items.error) throw items.error;
      if (payments.error) throw payments.error;
      return { invoice: inv.data as InvoiceListRow, items: items.data, payments: payments.data };
    },
  });

function useInvalidateInvoice(id?: string) {
  const client = useQueryClient();
  return () => {
    if (id) client.invalidateQueries({ queryKey: moneyKeys.invoice(id) });
    client.invalidateQueries({ queryKey: moneyKeys.invoices });
    client.invalidateQueries({ queryKey: ["payouts", "ratio"] });
  };
}

export function useCreateInvoice() {
  const invalidate = useInvalidateInvoice();
  return useMutation({
    mutationFn: async (v: { brand_id: string; project_id: string | null }) => {
      const { data, error } = await supabase.from("invoices").insert(v).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: invalidate,
  });
}

export type InvoicePatch = Pick<
  Tables["invoices"]["Update"],
  | "discount"
  | "due_date"
  | "notes"
  | "internal_notes"
  | "agency_fee_override"
  | "agency_fee_override_reason"
>;

export function useUpdateInvoice(id: string) {
  const invalidate = useInvalidateInvoice(id);
  return useMutation({
    mutationFn: async (patch: InvoicePatch) => {
      const { error } = await supabase.from("invoices").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteDraft() {
  const invalidate = useInvalidateInvoice();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("invoices").delete().eq("id", id).eq("status", "draft");
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type ItemInput = {
  kind: "creator_fee" | "service" | "expense" | "other";
  description: string;
  qty: number;
  unit_price: number;
};

export function useSaveItem(invoiceId: string) {
  const invalidate = useInvalidateInvoice(invoiceId);
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: ItemInput }) => {
      const { error } = id
        ? await supabase.from("invoice_items").update(values).eq("id", id)
        : await supabase
            .from("invoice_items")
            .insert({ ...values, invoice_id: invoiceId, sort: 500 });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteItem(invoiceId: string) {
  const invalidate = useInvalidateInvoice(invoiceId);
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("invoice_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useCreatorLines(invoiceId: string) {
  const invalidate = useInvalidateInvoice(invoiceId);
  return useMutation({
    mutationFn: async (single: boolean) => {
      const { data, error } = await supabase.rpc("admin_invoice_creator_lines", {
        p_invoice: invoiceId,
        p_single: single,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

/** Brand-facing data (admin may read too: the PDF uses exactly this). */
async function fetchBrandInvoice(id: string): Promise<BrandInvoiceData | null> {
  const [inv, items, payments] = await Promise.all([
    supabase.rpc("brand_invoice", { p_invoice: id }),
    supabase.rpc("brand_invoice_items", { p_invoice: id }),
    supabase.rpc("brand_invoice_payments", { p_invoice: id }),
  ]);
  if (inv.error) throw inv.error;
  if (items.error) throw items.error;
  if (payments.error) throw payments.error;
  const row = inv.data[0];
  return row ? { invoice: row, items: items.data, payments: payments.data } : null;
}

/** Renders the PDF from the brand RPC data, stores it once and links it to the invoice. */
async function storeInvoicePdf(id: string) {
  const data = await fetchBrandInvoice(id);
  if (!data) throw new Error("missing");
  if (data.invoice.has_pdf) return;
  const { renderInvoicePdf } = await import("./pdf/render");
  const blob = await renderInvoicePdf(data);
  if (blob.size > MAX_FILE_BYTES) throw new Error("size");
  const path = `${id}/${crypto.randomUUID()}.pdf`;
  const upload = await supabase.storage
    .from("invoices")
    .upload(path, blob, { contentType: "application/pdf", upsert: false });
  if (upload.error) throw upload.error;
  const { error } = await supabase.rpc("admin_set_invoice_pdf", { p_invoice: id, p_path: path });
  if (error) throw error;
}

/** Issue = number + lock (database), then the PDF. If the PDF step fails, "Create PDF" retries. */
export function useIssueInvoice(id: string) {
  const invalidate = useInvalidateInvoice(id);
  return useMutation({
    mutationFn: async (v: { issue_date: string; due_date: string }) => {
      const { data, error } = await supabase.rpc("admin_issue_invoice", {
        p_invoice: id,
        p_issue_date: v.issue_date,
        p_due_date: v.due_date,
      });
      if (error) throw error;
      try {
        await storeInvoicePdf(id);
      } catch {
        // A repeated issue call may have stored the PDF first ("set once"): that is not a failure.
        const now = await fetchBrandInvoice(id).catch(() => null);
        return { number: data, pdf: Boolean(now?.invoice.has_pdf) };
      }
      return { number: data, pdf: true };
    },
    onSettled: invalidate,
  });
}

export function useCreateInvoicePdf(id: string) {
  const invalidate = useInvalidateInvoice(id);
  return useMutation({ mutationFn: () => storeInvoicePdf(id), onSettled: invalidate });
}

export function useVoidInvoice(id: string) {
  const invalidate = useInvalidateInvoice(id);
  return useMutation({
    mutationFn: async ({ reason, replace }: { reason: string; replace: boolean }) => {
      const { error } = await supabase
        .from("invoices")
        .update({ status: "void", void_reason: reason })
        .eq("id", id);
      if (error) throw error;
      if (!replace) return null;
      const { data, error: e2 } = await supabase.rpc("admin_replace_invoice", { p_invoice: id });
      if (e2) throw e2;
      return data;
    },
    onSuccess: invalidate,
  });
}

/** Proof: image re-encoded to JPEG (EXIF gone) or a PDF, ≤ 10 MB, private bucket. */
async function uploadProof(folder: "payments" | "payouts", rowId: string, file: File) {
  if (file.size > MAX_FILE_BYTES) throw new Error("size");
  const mime = await readMime(file);
  if (!mime) throw new Error("type");
  const body =
    mime === "application/pdf" ? await stripPdf(file) : await stripImageMetadata(file, "image/jpeg");
  if (body.size > MAX_FILE_BYTES) throw new Error("size");
  const ext = mime === "application/pdf" ? "pdf" : "jpg";
  const path = `${folder}/${rowId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("payment-proofs").upload(path, body, {
    contentType: mime === "application/pdf" ? "application/pdf" : "image/jpeg",
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export type PaymentInput = {
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  received_at: string;
  note: string | null;
  proof: File | null;
};

export function useRecordPayment(invoiceId: string) {
  const invalidate = useInvalidateInvoice(invoiceId);
  return useMutation({
    mutationFn: async ({ proof, ...v }: PaymentInput) => {
      const id = crypto.randomUUID();
      const proof_path = proof ? await uploadProof("payments", id, proof) : null;
      const { error } = await supabase
        .from("payments")
        .insert({ ...v, id, invoice_id: invoiceId, proof_path });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useVoidPayment(invoiceId: string) {
  const invalidate = useInvalidateInvoice(invoiceId);
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { error } = await supabase
        .from("payments")
        .update({ voided_at: new Date().toISOString(), void_reason: reason })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// Admin: payouts -------------------------------------------------------------------------------------

export type PayoutFilters = { status: PayoutStatus | "open" | "all"; projectId: string };
type DueCursor = { due_date: string | null; id: string };

/** Sorted by due date (no date last), then id. */
export const useAdminPayouts = (f: PayoutFilters) =>
  useInfiniteQuery({
    queryKey: moneyKeys.payoutList(f),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const cursor = pageParam as DueCursor | null;
      let q = supabase
        .from("payouts")
        .select("*, creators(code), projects(title, brands(name))")
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("id")
        .limit(PAGE_SIZE);
      if (f.status === "open") q = q.in("status", ["pending", "scheduled", "failed"]);
      else if (f.status !== "all") q = q.eq("status", f.status);
      if (f.projectId) q = q.eq("project_id", f.projectId);
      if (cursor) {
        q = cursor.due_date
          ? q.or(
              `due_date.gt.${cursor.due_date},and(due_date.eq.${cursor.due_date},id.gt.${cursor.id}),due_date.is.null`,
            )
          : q.is("due_date", null).gt("id", cursor.id);
      }
      const { data, error } = await q;
      if (error) throw error;
      return toPage(data as PayoutListRow[], PAGE_SIZE, (r) => ({
        due_date: r.due_date,
        id: r.id,
      }));
    },
  });

export const usePayoutTotals = () =>
  useQuery({
    queryKey: moneyKeys.payoutTotals,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_payout_totals");
      if (error) throw error;
      return data[0] ?? { owed: 0, paid_this_month: 0 };
    },
  });

export const usePaidRatio = (projectId: string | null) =>
  useQuery({
    queryKey: moneyKeys.paidRatio(projectId ?? ""),
    enabled: Boolean(projectId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_project_paid_ratio", {
        p_project: projectId as string,
      });
      if (error) throw error;
      return data[0] ?? null;
    },
  });

/** Admin only (creator_private RLS): where to send the money. */
export const useCreatorPayoutDetails = (creatorId: string, enabled: boolean) =>
  useQuery({
    queryKey: moneyKeys.creatorPayoutDetails(creatorId),
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("creator_private")
        .select("legal_name, phone, payout_method, payout_account")
        .eq("creator_id", creatorId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

function useInvalidatePayouts() {
  const client = useQueryClient();
  // Not returned: waiting for the refetch would drop the row (and its form) from the list before
  // the caller's success callback runs, so its toast would never show.
  return () => void client.invalidateQueries({ queryKey: moneyKeys.payouts });
}

export function useCreatePayout() {
  const invalidate = useInvalidatePayouts();
  return useMutation({
    mutationFn: async (v: {
      creator_id: string;
      amount: number;
      due_date: string | null;
      note: string | null;
    }) => {
      const { error } = await supabase.from("payouts").insert(v);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type MarkPaidInput = {
  method: string;
  reference: string | null;
  paid_on: string;
  proof: File | null;
};

export function useMarkPayoutPaid(id: string) {
  const invalidate = useInvalidatePayouts();
  return useMutation({
    mutationFn: async ({ proof, paid_on, ...v }: MarkPaidInput) => {
      const proof_path = proof ? await uploadProof("payouts", id, proof) : undefined;
      const { error } = await supabase
        .from("payouts")
        .update({
          ...v,
          status: "paid",
          // Noon in Pakistan on the chosen day, so the date never shifts across midnight.
          paid_at: new Date(`${paid_on}T12:00:00+05:00`).toISOString(),
          ...(proof_path ? { proof_path } : {}),
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useUpdatePayout(id: string) {
  const invalidate = useInvalidatePayouts();
  return useMutation({
    mutationFn: async (
      patch: Pick<
        Tables["payouts"]["Update"],
        "status" | "void_reason" | "due_date" | "amount" | "note"
      >,
    ) => {
      const { error } = await supabase.from("payouts").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// Settings ------------------------------------------------------------------------------------------

export const useBilling = () =>
  useQuery({
    queryKey: moneyKeys.billing,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "bank_details")
        .maybeSingle();
      if (error) throw error;
      return (data?.value ?? {}) as Billing;
    },
  });

export function useSaveBilling() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (value: Billing) => {
      const { error } = await supabase
        .from("app_settings")
        .update({ value })
        .eq("key", "bank_details");
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: moneyKeys.billing }),
  });
}

// Files ---------------------------------------------------------------------------------------------

export const useMoneyFileUrl = (bucket: "invoices" | "payment-proofs", path: string | null) =>
  useQuery({
    queryKey: moneyKeys.fileUrl(bucket, path ?? ""),
    enabled: Boolean(path),
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path as string, 600);
      if (error) throw error;
      return data.signedUrl;
    },
  });

// Brand ---------------------------------------------------------------------------------------------

const isActive = (role: string, me: ReturnType<typeof useMe>["data"]) =>
  me?.role === role && me.status === "active";

type SentCursor = { at: string; id: string };

export function useBrandInvoices(status: string | null = null) {
  const me = useMe().data;
  return useInfiniteQuery({
    queryKey: moneyKeys.brandList(status),
    enabled: isActive("brand", me),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("brand_invoices_page", {
        p_status: status ?? undefined,
        p_cursor: (pageParam as SentCursor | null) ?? undefined,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data, PAGE_SIZE, (r) => ({ at: r.sent_at, id: r.id }));
    },
  });
}

export const useBrandInvoiceData = (id: string) =>
  useQuery({
    queryKey: moneyKeys.brandInvoice(id),
    enabled: Boolean(id),
    queryFn: () => fetchBrandInvoice(id),
  });

export function useBrandInvoiceSummary() {
  const me = useMe().data;
  return useQuery({
    queryKey: moneyKeys.brandSummary,
    enabled: isActive("brand", me),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("brand_invoice_summary");
      if (error) throw error;
      return data[0] ?? { unpaid_count: 0, balance: 0, overdue_count: 0 };
    },
  });
}

/** A fresh 60-second signed link, named for the brand. */
export function useDownloadInvoicePdf() {
  return useMutation({
    mutationFn: async ({ id, fileName }: { id: string; fileName: string }) => {
      const { data: path, error } = await supabase.rpc("brand_invoice_pdf", { p_invoice: id });
      if (error) throw error;
      if (!path) throw new Error("missing");
      const signed = await supabase.storage
        .from("invoices")
        .createSignedUrl(path, 60, { download: fileName });
      if (signed.error) throw signed.error;
      window.location.assign(signed.data.signedUrl);
    },
  });
}

// Creator -------------------------------------------------------------------------------------------

type PayoutCursor = { at: string; id: string };

export function useMyPayouts() {
  const me = useMe().data;
  return useInfiniteQuery({
    queryKey: moneyKeys.myPayouts,
    enabled: isActive("creator", me),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("my_payouts_page", {
        p_cursor: (pageParam as PayoutCursor | null) ?? undefined,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data, PAGE_SIZE, (r) => ({ at: r.created_at, id: r.id }));
    },
  });
}

export function useMyPayoutTotals() {
  const me = useMe().data;
  return useQuery({
    queryKey: moneyKeys.myPayoutTotals,
    enabled: isActive("creator", me),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_payout_totals");
      if (error) throw error;
      return data[0] ?? { pending: 0, paid_this_month: 0, paid_total: 0 };
    },
  });
}

/** Creator: the proof of their own paid payout (storage RLS checks it is theirs). */
export const useMyProofUrl = (path: string | null) => useMoneyFileUrl("payment-proofs", path);
