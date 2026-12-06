# Mira Creators — Starter Kit

Is zip mein product banane ke liye sab kuch hai: logo, design, aur Claude Code ke liye phase-wise plan.

## Folder kya hai

| Folder / file | Kya hai |
|---|---|
| `CLAUDE.md` | Claude Code ke liye rules. Repo ke root mein rakhein. |
| `docs/context/` | Is chat ki har baat: business model, pricing, brand, research, competitors, aur saare faisle (decisions log) |
| `docs/plan/phases/W1-landing-page.md` | **Sab se pehle yahi banana hai:** sirf landing page |
| `docs/plan/00-overview.md` | Poora plan: stack, faisle, 17 phases ki list, kaam karne ka tareeqa |
| `docs/plan/schema.md` | Database ki har table, RLS rules aur migrations ka order |
| `docs/plan/phases/P00…P16` | Har phase ki alag file (har session mein sirf aik file parhwani hai) |
| `docs/plan/open-questions.md` | Woh faisle jo baad mein karne hain |
| `docs/PROGRESS.md` | Claude Code har phase ke baad yahan tick lagayega |
| `brand/logo/` | Logo ke 20 variations (SVG + PNG), favicon, PWA icons, social images |
| `brand/fonts/` | Fraunces aur DM Sans (OFL license, free) |
| `design/tokens/` | Colors, fonts, spacing: Tailwind v4 ke liye `tokens.css` aur `tokens.json` |
| `design/ui-guidelines.md` | Components, layout, mobile rules |
| `design/screens/` | Har screen ka screenshot (desktop + mobile) |
| `design/html/` | Wahi screens HTML mein (browser mein khol kar dekh sakte hain) |

## Shuru kaise karein

1. Nayi project directory banayein aur is zip ki saari cheezein us ke root mein rakh dein.
2. Claude Code kholein aur pehla prompt yeh dein:
   > Read `CLAUDE.md`, `docs/PROGRESS.md` and `docs/plan/phases/W1-landing-page.md`. Do only this phase.
   WhatsApp number, email aur Instagram link Claude Code poochega ya `TODO` chhor dega — baad mein `src/lib/constants.ts` mein daal dein.
3. Phase khatam hone par `/clear` karein, phir agla phase isi tarah: sirf phase file ka naam badlein.
4. Har phase ke baad check karein ke app chal rahi hai, phir aage barhein.

Tokens bachane ka asool: har session mein sirf aik phase, `PROGRESS.md` hi yaad-dasht hai, aur poora project parhne ko kabhi na kahein.
