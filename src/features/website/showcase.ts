/**
 * Brands shown in the logo strip. Add an entry only with the brand's permission (decision D-20).
 * Put the logo file in `public/brands/` (SVG or WebP) and use its public path, e.g.
 *   { name: "Example Lawn", logo: "/brands/example-lawn.svg" }
 * While this array is empty the page shows the "Built for" category strip instead.
 */
export type Brand = { name: string; logo: string };

export const brands: Brand[] = [];
