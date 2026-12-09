import { FileUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FieldError } from "@/components/ui/Field";
import { Table, Td, Th, Tr } from "@/components/ui/Table";
import { useToast } from "@/components/ui/toast-context";
import { useImportMetrics } from "../api";
import { MAX_CSV_BYTES, parseMetricsCsv, type CsvPreview } from "../csv";
import { fmtCount, fmtMoney } from "../format";

/** Pick a CSV → preview with per-row errors → save only when every row is valid. */
export function CsvImportDialog({
  reportId,
  codes,
  open,
  onOpenChange,
}: {
  reportId: string;
  /** Creator code → campaign_creator id for this project. */
  codes: Map<string, string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const importRows = useImportMetrics(reportId);
  const toast = useToast();
  const bad = preview ? preview.rows.filter((r) => r.errors.length) : [];
  const good = preview ? preview.rows.flatMap((r) => (r.values ? [r.values] : [])) : [];
  const canSave =
    Boolean(preview) && !preview?.fileErrors.length && bad.length === 0 && good.length > 0;

  const reset = () => {
    setPreview(null);
    setFileError(null);
  };

  const onFile = async (file: File | undefined) => {
    reset();
    if (!file) return;
    if (file.size > MAX_CSV_BYTES) {
      setFileError("The file is larger than 2 MB.");
      return;
    }
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setFileError("Choose a .csv file.");
      return;
    }
    setPreview(parseMetricsCsv(await file.text(), codes));
  };

  return (
    <Dialog
      title="Import CSV"
      description="Columns must match the template. Nothing is saved until every row is valid."
      variant="drawer"
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <div className="space-y-4">
        <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border p-4 text-sm font-semibold hover:bg-inset">
          <FileUp aria-hidden="true" className="size-4" />
          Choose a CSV file (max 2 MB)
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <FieldError>{fileError}</FieldError>
        {preview?.fileErrors.map((e) => (
          <FieldError key={e}>{e}</FieldError>
        ))}

        {preview && !preview.fileErrors.length && (
          <>
            <p className="text-sm">
              {good.length} valid row{good.length === 1 ? "" : "s"}
              {bad.length > 0 && (
                <span className="text-danger">
                  {" "}
                  · {bad.length} with errors — fix the file and choose it again
                </span>
              )}
            </p>
            <div className="max-h-[50dvh] overflow-auto rounded-md border border-border">
              <Table aria-label="Import preview">
                <thead>
                  <Tr>
                    <Th>Line</Th>
                    <Th>Row</Th>
                    <Th className="text-right">Views</Th>
                    <Th className="text-right">Revenue</Th>
                    <Th>Problems</Th>
                  </Tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <Tr key={r.line}>
                      <Td>{r.line}</Td>
                      <Td>{r.code ?? r.values?.label ?? "—"}</Td>
                      <Td className="text-right">{fmtCount(r.values?.views)}</Td>
                      <Td className="text-right whitespace-nowrap">
                        {fmtMoney(r.values?.promo_revenue)}
                      </Td>
                      <Td className={r.errors.length ? "text-danger" : "text-muted"}>
                        {r.errors.length ? r.errors.join("; ") : "OK"}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </>
        )}

        <Button
          variant="solid"
          fullWidth
          disabled={!canSave}
          loading={importRows.isPending}
          onClick={() =>
            importRows.mutate(good, {
              onSuccess: () => {
                toast(`${good.length} rows imported`, "success");
                reset();
                onOpenChange(false);
              },
              onError: () => toast("Could not import. Nothing was saved.", "danger"),
            })
          }
        >
          Save {good.length || ""} rows
        </Button>
      </div>
    </Dialog>
  );
}
