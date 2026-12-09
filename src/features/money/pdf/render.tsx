/* eslint-disable react-refresh/only-export-components -- lazy render module, never hot-reloaded */
import { Document, Page, pdf, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatDate } from "@/lib/format";
import { pdfBrand as brand } from "@/lib/pdf/theme";
import type { Billing, BrandInvoiceData } from "../api";
import { methodLabel, n, pkr } from "../format";

// Loaded only when an admin issues an invoice. Renders the brand RPC data only (what the brand
// sees): creator fees and the Mira fee are separate lines (D-04); creators appear by code.

const s = StyleSheet.create({
  page: {
    backgroundColor: brand.cream,
    padding: 40,
    fontFamily: "DM Sans",
    fontSize: 9.5,
    color: brand.body,
  },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  logo: { fontFamily: "Fraunces", fontWeight: 600, fontSize: 20, color: brand.aubergine },
  logoSub: { fontSize: 6.5, letterSpacing: 2, color: brand.aubergine, marginTop: -2 },
  h1: {
    fontFamily: "Fraunces",
    fontWeight: 600,
    fontSize: 26,
    color: brand.aubergine,
    letterSpacing: -0.6,
  },
  muted: { color: brand.muted },
  label: { fontSize: 7.5, fontWeight: 700, color: brand.muted, marginBottom: 2 },
  meta: { flexDirection: "row", gap: 24, marginTop: 14, marginBottom: 20 },
  table: { borderTop: `1 solid ${brand.line}` },
  tr: { flexDirection: "row", borderBottom: `1 solid ${brand.line}`, paddingVertical: 7 },
  th: { fontWeight: 700, fontSize: 7.5, color: brand.muted },
  desc: { flex: 4 },
  num: { flex: 1.3, textAlign: "right" },
  totals: { marginTop: 12, marginLeft: "auto", width: 230 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  grand: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 6,
    marginTop: 4,
    borderTop: `1 solid ${brand.aubergine}`,
    fontFamily: "Fraunces",
    fontWeight: 600,
    fontSize: 13,
    color: brand.aubergine,
  },
  box: {
    marginTop: 22,
    padding: 12,
    backgroundColor: brand.white,
    border: `1 solid ${brand.line}`,
    borderRadius: 6,
  },
  h2: {
    fontFamily: "Fraunces",
    fontWeight: 600,
    fontSize: 12,
    color: brand.aubergine,
    marginBottom: 6,
  },
  void: {
    position: "absolute",
    top: 300,
    left: 120,
    fontSize: 80,
    color: brand.line,
    transform: "rotate(-30deg)",
    fontFamily: "Fraunces",
    fontWeight: 600,
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 40,
    right: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: brand.muted,
  },
});

export function renderInvoicePdf(data: BrandInvoiceData): Promise<Blob> {
  return pdf(<InvoiceDocument data={data} />).toBlob();
}

function billingLines(b: Billing | null) {
  if (!b) return [];
  return (
    [
      ["Bank", b.bank_name],
      ["Account title", b.account_title],
      ["Account number", b.account_number],
      ["IBAN", b.iban],
      ["JazzCash", [b.jazzcash_number, b.jazzcash_title].filter(Boolean).join(" · ")],
      ["EasyPaisa", b.easypaisa_number],
    ] as [string, string | undefined][]
  ).filter(([, v]) => v && v.trim());
}

function InvoiceDocument({ data }: { data: BrandInvoiceData }) {
  const { invoice: i, items, payments } = data;
  const bank = billingLines(i.billing as Billing | null);
  const note = (i.billing as Billing | null)?.payment_note;
  return (
    <Document
      title="Mira Creators"
      author="Mira Creators"
      subject="Mira Creators"
      creator="Mira Creators"
      producer="Mira Creators"
    >
      <Page size="A4" style={s.page}>
        {i.status === "void" && <Text style={s.void}>VOID</Text>}
        <View style={s.header}>
          <View>
            <Text style={s.logo}>Mira.</Text>
            <Text style={s.logoSub}>CREATORS</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.muted}>Mira Creators</Text>
            <Text style={s.muted}>Lahore, Pakistan · miracreators.online</Text>
          </View>
        </View>

        <Text style={s.h1}>Invoice</Text>
        <View style={s.meta}>
          <View>
            <Text style={s.label}>NUMBER</Text>
            <Text>{i.number ?? "—"}</Text>
          </View>
          <View>
            <Text style={s.label}>BILLED TO</Text>
            <Text>{i.brand_name}</Text>
            {i.project_title && <Text style={s.muted}>{i.project_title}</Text>}
          </View>
          <View>
            <Text style={s.label}>ISSUED</Text>
            <Text>{i.issue_date ? formatDate(i.issue_date) : "—"}</Text>
          </View>
          <View>
            <Text style={s.label}>DUE</Text>
            <Text>{i.due_date ? formatDate(i.due_date) : "—"}</Text>
          </View>
        </View>

        <View style={s.table}>
          <View style={s.tr}>
            <Text style={[s.th, s.desc]}>DESCRIPTION</Text>
            <Text style={[s.th, s.num]}>QTY</Text>
            <Text style={[s.th, s.num]}>PRICE</Text>
            <Text style={[s.th, s.num]}>AMOUNT</Text>
          </View>
          {items.map((it) => (
            <View key={it.id} style={s.tr} wrap={false}>
              <Text style={s.desc}>{it.description}</Text>
              <Text style={s.num}>{n(it.qty)}</Text>
              <Text style={s.num}>{pkr(it.unit_price)}</Text>
              <Text style={s.num}>{pkr(it.amount)}</Text>
            </View>
          ))}
        </View>

        <View style={s.totals}>
          <View style={s.totalRow}>
            <Text>Creator fees</Text>
            <Text>{pkr(i.creator_fees_total)}</Text>
          </View>
          <View style={s.totalRow}>
            <Text>Mira fee</Text>
            <Text>{pkr(i.agency_fee)}</Text>
          </View>
          {n(i.other_total) > 0 && (
            <View style={s.totalRow}>
              <Text>Other</Text>
              <Text>{pkr(i.other_total)}</Text>
            </View>
          )}
          {n(i.discount) > 0 && (
            <View style={s.totalRow}>
              <Text>Discount</Text>
              <Text>− {pkr(i.discount)}</Text>
            </View>
          )}
          <View style={s.grand}>
            <Text>Total</Text>
            <Text>{pkr(i.total)}</Text>
          </View>
          {payments.length > 0 && (
            <>
              <View style={s.totalRow}>
                <Text>Paid</Text>
                <Text>{pkr(i.amount_paid)}</Text>
              </View>
              <View style={s.totalRow}>
                <Text>Balance due</Text>
                <Text>{pkr(i.balance)}</Text>
              </View>
            </>
          )}
        </View>

        {payments.length > 0 && (
          <View style={{ marginTop: 14 }}>
            <Text style={s.label}>PAYMENTS RECEIVED</Text>
            {payments.map((p) => (
              <Text key={p.id}>
                {formatDate(p.received_at)} · {methodLabel(p.method)} · {pkr(p.amount)}
              </Text>
            ))}
          </View>
        )}

        {(bank.length > 0 || note) && (
          <View style={s.box} wrap={false}>
            <Text style={s.h2}>How to pay</Text>
            {bank.map(([k, v]) => (
              <View key={k} style={{ flexDirection: "row", marginBottom: 2 }}>
                <Text style={[s.muted, { width: 100 }]}>{k}</Text>
                <Text>{v}</Text>
              </View>
            ))}
            {note && <Text style={{ marginTop: 6 }}>{note}</Text>}
            {i.number && (
              <Text style={[s.muted, { marginTop: 6 }]}>
                Please use {i.number} as the payment reference.
              </Text>
            )}
          </View>
        )}

        {i.notes && (
          <View style={{ marginTop: 16 }}>
            <Text style={s.label}>NOTES</Text>
            <Text style={{ lineHeight: 1.5 }}>{i.notes}</Text>
          </View>
        )}
        {i.replaces && (
          <Text style={[s.muted, { marginTop: 12 }]}>Replaces invoice {i.replaces}.</Text>
        )}

        <View style={s.footer} fixed>
          <Text>
            Creator fees are passed to creators in full; the Mira fee is shown separately.
          </Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
