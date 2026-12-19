# Accessibility review (Phase 10b)

Target: WCAG 2.2 Level AA (REQ-COMPAT-003). Method (P10-03): automated scan, keyboard-only pass and NVDA pass by the administrator over the page list in Feature Design Phase 10 section 5.2, plus the structure tests in `src/lib/a11y-guards.test.ts` (23 tests, run on every build).

## Findings from my code review (before the live passes)

| #    | Finding                                                                                                      | Criterion                     | Status                                                                                                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 | No help contact on pages                                                                                     | 3.2.6 Consistent Help         | Fixed: "Need help?" line with admin@northmississippiendurance.com in the footer of the root layout, so it is in the same place on every page, signed in or not (P10-04). No accessibility statement page (your decision). |
| A-02 | No way to skip the header links                                                                              | 2.4.1 Bypass Blocks           | Fixed: "Skip to the page content" link (first Tab stop when signed in); main navigation is now a named `nav` landmark.                                                                                                    |
| A-03 | Calendar event chips, "+N more" and small links were under 24 px tall                                        | 2.5.8 Target Size (Minimum)   | Fixed: at least 1.5rem (24 px) tall; header links and Sign out at least 1.75rem.                                                                                                                                          |
| A-04 | Removed forum posts were dimmed with opacity, which dropped the contrast of their text and links below 4.5:1 | 1.4.3 Contrast                | Fixed: no opacity; grey background with a left bar. The words "(removed by a moderator)" were already shown, so meaning never depended on colour.                                                                         |
| A-05 | Member web links open a new tab without saying so                                                            | 3.2.5 advisory, good practice | Fixed: hidden text "(opens in a new tab)" added in profile, directory and admin member pages.                                                                                                                             |
| A-06 | Focus outline set for links, buttons, inputs, selects only                                                   | 2.4.7 Focus Visible           | Fixed: text areas, summaries and focusable wrappers get the same 3 px outline.                                                                                                                                            |
| A-07 | Animations and smooth scrolling                                                                              | 2.3.3 (AAA), good practice    | Reduced-motion preference respected.                                                                                                                                                                                      |

Reviewed and found fine (no change): every page has a title, one main area and a first-level heading (68 pages); every status and error box has a status or alert role; every picture has an alt attribute (empty only for decorative thumbnails and logos listed next to their text); all password and code fields allow paste and password managers (3.3.8); no CAPTCHA or puzzle; nothing is draggable (2.5.7); nothing is sticky or fixed, so nothing covers a focused control (2.4.11); every colour pair set in the style sheets passes 4.5:1 (lowest: white on teal 5.44:1).

## To confirm in the live passes

- `src/app.html` has `lang="en"` and no `user-scalable=no` (the structure test checks this when the file is present).
- Focus rings against the pill colours and grey backgrounds (T393).
- Screen-reader wording of the calendar grid (T385), photo descriptions (T385), error announcements (T386).

## Findings from the live passes

Record each finding here (page, what you saw, severity). Every item is fixed, or accepted with a reason you approve (T394).

| #   | Page | Finding | Fixed / Accepted |
| --- | ---- | ------- | ---------------- |
