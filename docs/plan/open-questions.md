# Open questions (answer when the phase arrives)

Defaults below are what the plan assumes. Change them here, then tell Claude Code.

| # | Question | Default in plan | Needed by |
|---|---|---|---|
| 1 | Can brands sign up themselves, or only accounts you create? | Both: self-signup → pending → you approve and link to a brand | P02 / P04 |
| 2 | Team and freelancer roles (editors, designers)? | Not in v1. Add role `team` later with project-level access | after v1 |
| 3 | Bank / JazzCash details printed on invoices | Placeholder in `app_settings.bank_details` | P12 |
| 4 | Domain name and email address | miracreators.online (D-24), miracreatorsofficial@gmail.com (D-23) | P14 / P16 |
| 5 | Website in the same app or separate? | Same repo and deploy, separate lazy routes, prerendered | P14 |
| 6 | When to switch on email confirmation + forgot password | At launch, after custom SMTP | P16 |
| 7 | Do brands see creator drafts showing the creator's face before posting? | Yes, watermarked, after contract (non-circumvention covers it) | P07 |
| 8 | Advance payment rule (e.g. 50% before work) | Warn when paying creators on unpaid invoices | P12 |
| 9 | App language | English UI; Urdu later if needed | — |
| 10 | Real names for the website showcase | Placeholders until permission | P14 |
| 11 | Payout proof required (screenshot) for every creator payment? | Optional upload | P12 |
| 12 | WhatsApp number for the website button | Not decided | P14 |
| 13 | Mira Google Drive account for client-facing video links (separate from personal Drive) | Create a dedicated Google account for Mira | P06 |
| 14 | Instagram handle for Mira (for website footer) | Not decided | W1 |
| 15 | Signup API reveals whether an email already has an account (while "Confirm email" is off). The pages show a generic message, the API does not | Accepted until P16: custom SMTP + confirm email on fixes it | P16 |
