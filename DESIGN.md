# Bajaj CSR ImpactOS: funder design system

## Scope

Funder pages only: Pulse, Programmes, NGO Partners, NGO Health & Trust. ERP and Field Officer have separate workflows. Preserve sidebar labels, the large Pulse map, field-level drill-down and canonical NGO names.

## Current visual system

This supersedes the previous warm-paper specification. Preserve the current light surfaces and Funnel font pairing; Bajaj blue is the funder identity.

| Role | Value |
|---|---|
| Actions, selection, focus | Bajaj blue #0B4A7D / --funder-blue |
| Blue hover / tint | #083B64 / #E7F0F7 |
| Canvas / card / nested surface | #F7F9FA / #FFFFFF / #ECF0F2 |
| Primary / secondary / muted ink | #1F3038 / #46565E / #5D6B72 |
| Hairline / visible border | #DCE3E7 / #C3CDD2 |
| Positive / caution / risk | Moss #2E6B4E / ochre #A86414 / crimson #B42318 |
| Heading / body / code | Funnel Display / Funnel Sans / DM Mono |
| Control / card / panel radii | Existing 4–6px / 8px / 10px token roles |

Funder overrides are scoped under [data-funder="true"]. Use semantic variables for shared surfaces. Keep canonical NGO colours distinct from UI actions. Do not substitute teal for Bajaj blue. Funder dark mode remains unavailable until surfaces, charts and warnings support it consistently. Figures use tabular numerals in the body font.

## Composition

- One shared funder filter scope: programme, place, cohort and demographics travel together. Exact NGO review selections belong in the URL.
- Results lead. Phones keep programme and partner selection visible; secondary filters expand with their active scope still visible.
- One filter instance per view. Tables have at most seven columns and become cards on phones; no sideways-scrolling data tables.
- Map and table are separate views. Preserve the three-domain NGO matrix, branch rows and full-width review bands.
- Group panels by task; no empty reserved grid columns or decorative chart proliferation.
- Exact metrics and definitions only. No generated narrative verdicts or unsupported funding recommendations.

## Data and charts

- Percentage tracks use 0–100%. Earnings display endpoints and share a stable review scale; expand it visibly if selected values exceed it.
- Drawn control, tooltip and net calculation use the same matched population and months. Mock comparison groups do not establish causality.
- Pool eligible numerators and denominators; never average cost ratios or percentages by enrolled headcount.
- Distinguish enrolled, due, surveyed, success-eligible and activity-data populations. Missing activity is not a negative response.
- Reported UPI use and transaction activity are separate measures; definitions and exports include observation window and denominator.
- Simulator scope is whole-programme, explicitly separate from filtered results. Display constant-cost assumptions beside modelled outputs. Saving a draft never changes grants or sends payments.

## Interaction

- Mobile controls target at least 44px where practical. Icon-only actions have names.
- Search, navigation drawers and payment review contain keyboard focus, close on Escape and restore focus. Hidden navigation/backgrounds are inert.
- Money review identifies partner, district, cohort, amount and status. Demo notices say no money moves and reload resets changes. Announce the specific action result.
- Keep the simulated-data notice. Do not claim success for an unimplemented workflow.
- Loading, empty, not due, unavailable and failed-load states differ. Failed funder views offer reload and a route to Pulse.
- Keep metrics stable; respect reduced motion and avoid decorative scroll effects.

## Verification

After the entire overhaul, run TypeScript/build and the data/state suite; inspect desktop/mobile funder flows, Thane totals, Literacy handoffs, branch export, batch-to-women navigation, action review, keyboard behaviour and document overflow. Compare protected ERP/Field source hashes before/after. Publish only with explicit authorisation.
