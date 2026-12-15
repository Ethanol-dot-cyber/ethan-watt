# AGENTS.md

- All cost math lives in the pure function `src/lib/estimate/engine.ts` with tests beside it; UI and AI code only read its results. Why: estimates must be deterministic and testable.
- Sample prices, providers and input validation live in `src/lib/estimate/data.ts`; saved rows and session data are parsed through its zod schema before use. Why: one shape for form, storage and results.
- AI calls go through edge functions using `@lovable.dev/ai-gateway` (version pinned in the `npm:` import; types in `supabase/functions/_shared/ai-gateway`). `extract-insurance` returns strict JSON; `estimate-assistant` forwards the native Responses SSE stream, which the browser parses for `response.output_text.delta`. Why: no keys in the browser.
- The assistant card is a small custom transcript rather than AI Elements: the current AI Elements registry targets Tailwind v4 and this project is on Tailwind v3.
- The in-progress estimate is held in `useEstimate` (sessionStorage, per tab); only saved estimates go to the database. The chosen care provider on /results is the `provider` URL param.
- Shared nav and footer come from `SiteLayout` as a parent route; section links use `/#id` and the layout scrolls to them.
- After sign-in, the destination comes from `src/lib/next-path.ts` (same-site paths only); OAuth always returns to the site root.
- New accounts get a profile and three `is_demo` estimates from the `handle_new_user` database trigger. Why: seed rows are never created from the browser.
- vitest stays on v3 while the project is on Vite 5.
- Insurance definitions live only in `src/lib/estimate/glossary.ts` and are shown through `<TermHelp term>` (a Popover, so it works on tap). Why: one wording everywhere.
- Wizard text-field state, validation and conversion to calculator inputs live in `src/lib/estimate/form.ts` with tests; optional blanks become 0 there, never in the engine. `/?step=insurance#estimate` opens the wizard on the insurance step when an estimate is in the session.
