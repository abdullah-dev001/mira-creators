/* eslint-disable react-refresh/only-export-components -- lazy render module, never hot-reloaded */
import {
  Document,
  Font,
  Image,
  Link,
  Page,
  pdf,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import dmSans400 from "@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff?url";
import dmSans700 from "@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff?url";
import fraunces600 from "@fontsource/fraunces/files/fraunces-latin-600-normal.woff?url";
import type { BrandReportData } from "../api";
import { fmtCount, fmtCpv, fmtMoney, fmtPct, fmtPeriod, fmtRoas, num } from "../format";
import { kpis, platformName } from "../kpis";

// Loaded only when an admin publishes. The PDF is not DOM, so it cannot use the CSS tokens: these
// are the website brand values from src/styles/tokens.css (cream page, aubergine headings).
const brand = {
  cream: "#FBF6F1",
  aubergine: "#3B1F3A",
  plum: "#7A3F6B",
  line: "#EADFD8",
  body: "#4A424B",
  muted: "#5E5560",
  white: "#FFFFFF",
};

Font.register({ family: "Fraunces", fonts: [{ src: fraunces600, fontWeight: 600 }] });
Font.register({
  family: "DM Sans",
  fonts: [
    { src: dmSans400, fontWeight: 400 },
    { src: dmSans700, fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

const s = StyleSheet.create({
  page: {
    backgroundColor: brand.cream,
    padding: 36,
    fontFamily: "DM Sans",
    fontSize: 9.5,
    color: brand.body,
  },
  logo: { fontFamily: "Fraunces", fontWeight: 600, fontSize: 18, color: brand.aubergine },
  logoSub: { fontSize: 6.5, letterSpacing: 2, color: brand.aubergine, marginTop: -2 },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 22 },
  h1: {
    fontFamily: "Fraunces",
    fontWeight: 600,
    fontSize: 24,
    color: brand.aubergine,
    letterSpacing: -0.6,
  },
  h2: {
    fontFamily: "Fraunces",
    fontWeight: 600,
    fontSize: 14,
    color: brand.aubergine,
    marginTop: 18,
    marginBottom: 8,
  },
  muted: { color: brand.muted },
  kpis: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
  kpi: {
    width: "31.9%",
    backgroundColor: brand.white,
    borderRadius: 6,
    border: `1 solid ${brand.line}`,
    padding: 10,
  },
  kpiLabel: { fontSize: 8, color: brand.muted },
  kpiValue: {
    fontFamily: "Fraunces",
    fontWeight: 600,
    fontSize: 16,
    color: brand.aubergine,
    marginTop: 4,
  },
  billed: { marginTop: 8, fontSize: 8.5, color: brand.muted },
  table: { borderTop: `1 solid ${brand.line}` },
  tr: { flexDirection: "row", borderBottom: `1 solid ${brand.line}`, paddingVertical: 5 },
  th: { fontWeight: 700, fontSize: 7.5, color: brand.muted },
  td: { fontSize: 8.5 },
  link: { color: brand.plum, textDecoration: "none" },
  bars: { gap: 5 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  barLabel: { width: 70, fontSize: 8 },
  barTrack: { flexGrow: 1, height: 8, backgroundColor: brand.line, borderRadius: 4 },
  bar: { height: 8, backgroundColor: brand.aubergine, borderRadius: 4 },
  barValue: { width: 56, fontSize: 8, textAlign: "right" },
  shots: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  shot: { width: "31.9%" },
  shotImg: { width: "100%", height: 170, objectFit: "contain", backgroundColor: brand.white },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 36,
    right: 36,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: brand.muted,
  },
});

const COLS: { key: string; label: string; flex: number }[] = [
  { key: "label", label: "Creator / post", flex: 2.2 },
  { key: "platform", label: "Platform", flex: 1.1 },
  { key: "views", label: "Views", flex: 1 },
  { key: "reach", label: "Reach", flex: 1 },
  { key: "er", label: "ER", flex: 0.8 },
  { key: "clicks", label: "Clicks", flex: 0.8 },
  { key: "orders", label: "Orders", flex: 0.8 },
  { key: "revenue", label: "Revenue", flex: 1.3 },
  { key: "fee", label: "Creator fee", flex: 1.3 },
  { key: "cpv", label: "CPV", flex: 1 },
];

/** Same data as the brand screen (brand RPC output only); images become data URLs first. */
export async function renderReportPdf(
  data: BrandReportData,
  signedUrl: (path: string) => Promise<string>,
): Promise<Blob> {
  const images = await Promise.all(
    data.files.slice(0, 12).map(async (f) => {
      try {
        const res = await fetch(await signedUrl(f.storage_path));
        const blob = await res.blob();
        return { caption: f.caption, src: await toDataUrl(blob) };
      } catch {
        return null;
      }
    }),
  );
  return pdf(<ReportDocument data={data} images={images.filter((i) => i !== null)} />).toBlob();
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

function ReportDocument({
  data,
  images,
}: {
  data: BrandReportData;
  images: { caption: string | null; src: string }[];
}) {
  const { report, metrics } = data;
  const highlights = Array.isArray(report.highlights) ? (report.highlights as string[]) : [];
  const top = [...metrics].sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, 10);
  const max = Math.max(1, ...top.map((m) => m.views ?? 0));
  return (
    <Document title={`${report.brand_name} — ${report.title}`} author="Mira Creators">
      <Page size="A4" style={s.page}>
        <View style={s.header} fixed>
          <View>
            <Text style={s.logo}>Mira.</Text>
            <Text style={s.logoSub}>CREATORS</Text>
          </View>
          <Text style={s.muted}>{report.brand_name}</Text>
        </View>

        <Text style={s.h1}>{report.title}</Text>
        <Text style={[s.muted, { marginTop: 4 }]}>
          {report.project_title} · {fmtPeriod(report.period_start, report.period_end)}
        </Text>

        <View style={s.kpis}>
          {kpis(report).map((k) => (
            <View key={k.label} style={s.kpi}>
              <Text style={s.kpiLabel}>{k.label}</Text>
              <Text style={s.kpiValue}>{k.value}</Text>
            </View>
          ))}
        </View>
        {num(report.billed_total) !== null && (
          <Text style={s.billed}>
            Costs use what you were billed: creator fees {fmtMoney(num(report.billed_creator_fees))}
            {" + "}Mira fee {fmtMoney(num(report.billed_mira_fee))} ={" "}
            {fmtMoney(num(report.billed_total))}.
          </Text>
        )}

        {(report.summary || highlights.length > 0) && (
          <View wrap={false}>
            <Text style={s.h2}>Summary</Text>
            {report.summary && <Text style={{ lineHeight: 1.5 }}>{report.summary}</Text>}
            {highlights.map((h, i) => (
              <Text key={i} style={{ marginTop: 3 }}>
                • {h}
              </Text>
            ))}
          </View>
        )}

        {top.length > 0 && (
          <View wrap={false}>
            <Text style={s.h2}>Views by creator</Text>
            <View style={s.bars}>
              {top.map((m) => (
                <View key={m.id} style={s.barRow}>
                  <Text style={s.barLabel}>{m.label}</Text>
                  <View style={s.barTrack}>
                    <View style={[s.bar, { width: `${((m.views ?? 0) / max) * 100}%` }]} />
                  </View>
                  <Text style={s.barValue}>{fmtCount(m.views)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <Text style={s.h2}>Per creator</Text>
        <View style={s.table}>
          <View style={s.tr} fixed>
            {COLS.map((c) => (
              <Text key={c.key} style={[s.th, { flex: c.flex }]}>
                {c.label}
              </Text>
            ))}
          </View>
          {metrics.map((m) => (
            <View key={m.id} style={s.tr} wrap={false}>
              <View style={{ flex: COLS[0].flex }}>
                <Text style={s.td}>{m.label}</Text>
                {m.post_url && (
                  <Link src={m.post_url} style={[s.td, s.link]}>
                    View post
                  </Link>
                )}
              </View>
              <Text style={[s.td, { flex: COLS[1].flex }]}>{platformName(m.platform)}</Text>
              <Text style={[s.td, { flex: COLS[2].flex }]}>{fmtCount(m.views)}</Text>
              <Text style={[s.td, { flex: COLS[3].flex }]}>{fmtCount(m.reach)}</Text>
              <Text style={[s.td, { flex: COLS[4].flex }]}>{fmtPct(num(m.engagement_rate))}</Text>
              <Text style={[s.td, { flex: COLS[5].flex }]}>{fmtCount(m.link_clicks)}</Text>
              <Text style={[s.td, { flex: COLS[6].flex }]}>{fmtCount(m.promo_orders)}</Text>
              <Text style={[s.td, { flex: COLS[7].flex }]}>{fmtMoney(num(m.promo_revenue))}</Text>
              <Text style={[s.td, { flex: COLS[8].flex }]}>{fmtMoney(num(m.creator_fee))}</Text>
              <Text style={[s.td, { flex: COLS[9].flex }]}>{fmtCpv(num(m.cpv))}</Text>
            </View>
          ))}
        </View>
        <Text style={[s.billed]}>
          ROAS per creator = promo revenue ÷ creator fee. {""}
          Overall ROAS {fmtRoas(num(report.roas))}.
        </Text>

        {images.length > 0 && (
          <View break>
            <Text style={s.h2}>Screenshots</Text>
            <View style={s.shots}>
              {images.map((img, i) => (
                <View key={i} style={s.shot} wrap={false}>
                  <Image src={img.src} style={s.shotImg} />
                  {img.caption && <Text style={[s.muted, { marginTop: 3 }]}>{img.caption}</Text>}
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={s.footer} fixed>
          <Text>Mira Creators · miracreators.online</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
