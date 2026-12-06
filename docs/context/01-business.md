# Mira Creators — business context

Read this when you need to understand *why* the product works the way it does. It summarises every business decision made while planning (Nov–Dec 2026).

## Founder situation
- Solo founder in **Lahore, Pakistan**. Web/app developer; builds the product with Claude Code.
- Not a creator, no existing network. Works by **calls and messages only** (WhatsApp, phone, Instagram DM, email) — no in-person meetings.
- Flexible time. Business is **not registered** yet and stays personal for now.
- Started with ~zero investment. Running costs ≈ PKR 17,000/month once live (Supabase Pro ~$25, domain, Canva/CapCut, internet).

## What Mira is
An agency (not a marketplace) that runs creator marketing for brands, with its own dashboard (PWA) given free to clients.

**Niche:** lawn / pret / fashion brands and local skincare / makeup brands in Pakistan.
**Market:** local Pakistan first (Lahore + Karachi brands, creators across Pakistan).

## Services (7)
| Priority | Service | What it is |
|---|---|---|
| Core 1 | **Influencer Marketing** | Shortlist vetted micro creators, contract them, manage drafts, posting, promo codes, report |
| Core 2 | **Social Media Management (SMM)** | Monthly retainer: content calendar, posts, reels, captions, community, report |
| Core 3 | **UGC Videos** | Ad-ready videos made by creators but posted by the brand (script, hook, edit, ads usage rights) |
| Secondary / upsell | AI Automation | DM bots, WhatsApp auto-replies, order follow-ups |
| Secondary / upsell | Shopify Store Setup | Theme setup, products, payments, COD |
| Secondary / upsell | Web Development | Brand websites, landing pages |
| Secondary / upsell | App Development | Apps for brands |

Upsell ladder: influencer campaign → SMM retainer → UGC packs → automation / store / web. In the app, services a brand hasn't bought show as **locked cards** with a teaser using the brand's own number (e.g. "340 DMs last month — a bot could answer most of them") and a "Demo / Quote" button that creates a lead.

## Business model (hybrid, transparent)
- Brand pays **creator fees + Mira management fee**, shown as **separate lines**. Creators get their **full fee**. No hidden markup.
- Management fee: **20% of creator fees, minimum PKR 20,000** per campaign.
- Later option: 10% "managed creator" commission from creators who join an exclusive roster (not now).
- Payment terms: **≥ 50% advance from the brand** before creators are confirmed; balance within 7 days of posting. Creators are paid after the brand's payment arrives (written in the creator agreement).

## Anti-bypass (most important rule)
Brands and creators must never be able to contact each other directly, before or after a campaign.
1. **In the product:** brands see creators only as codes (e.g. `LH-07`), follower *ranges*, engagement, % women, fee — never names, handles, phone, email, links. Watermarked samples. No brand↔creator chat (impossible in the database). Phone numbers, emails, @handles and links in messages are auto-masked. Videos sent to brands are always Mira-owned Google Drive links (see decision D-14).
2. **In contracts:** 12-month non-circumvention clause in both the brand agreement and the creator agreement.
3. **In value:** creators stay because Mira pays on time and brings repeat work; brands stay because Mira vets, manages and reports.
The founder explicitly **rejected** any feature that lets a brand request a specific creator directly or run a "pilot" with a creator on their own.

## Positioning (after competitor research)
"Pakistan's transparent creator agency for lawn and skincare brands — vetted micro creators, fees shown separately, and every post and report in one dashboard."
Do not compete with Walee / GroupM for telcos, banks and FMCG. Do not build a self-serve marketplace. Win one niche.

Five things every pitch says:
1. Creator fee and Mira fee are shown separately — no hidden markup.
2. Every creator is vetted (engagement, real comments, audience % women, cities).
3. Brand dashboard: approvals, drafts, reports, invoices in one place.
4. Each creator gets a promo code, so reports show sales, not only views.
5. Only lawn and skincare — we know the season (Eid, lawn launches).

## Key links
- Research doc (market, calendar, target brands, creators, money, 90-day plan, competitors, risks): https://claude.ai/artifact/HF5F36usDb1tABnzVR8Aq2
- Design canvas (website, app screens, mobile, logo kit): https://claude.ai/artifact/Mq4o15ofYdyiQkMbtfKpd3
- "Agency Master Plan — 7 Services + Platform" doc (service workflows in depth): https://claude.ai/artifact/4PPVwRX8Y9yFoMoScRjRZM — the founder asked that this doc not be edited.
