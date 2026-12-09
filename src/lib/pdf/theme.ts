import { Font } from "@react-pdf/renderer";
import dmSans400 from "@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff?url";
import dmSans700 from "@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff?url";
import fraunces600 from "@fontsource/fraunces/files/fraunces-latin-600-normal.woff?url";

// Shared by the lazy PDF modules (reports, invoices); never imported by normal pages.
// PDFs are not DOM, so they cannot use the CSS tokens: these are the website brand values from
// src/styles/tokens.css (cream page, aubergine headings). react-pdf reads woff, not woff2.
export const pdfBrand = {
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
