const INDUSTRY_LABEL: Record<string, string> = {
  lawn: "Lawn",
  pret: "Pret",
  skincare: "Skincare",
  other: "Other",
};

export const industryLabel = (v: string | null) => (v ? (INDUSTRY_LABEL[v] ?? v) : "—");
