# Saath: product thesis and source ledger

Initial research performed 18 December 2026. This document distinguishes source claims, product hypotheses and implemented behavior.

## IdeationX 3.0 update

On 19 December 2026, the [official competition site](https://ideationx3.com/#challenge) described the core challenge as Gen Z and consumer relevance. Teams should identify a need or barrier that makes life insurance feel distant, complex or irrelevant. Its evaluation section lists originality of thought at 30%, adaptability and scalability at 20%, future readiness at 30%, and impact and clarity at 20%. The site lists 2–4 currently enrolled students per team and the executive submission as a two-slide PPT or a two-minute video. Its detailed round calls for ten slides plus a two-minute video. This is more specific than the early press release and the pasted summary.

The new opening experience focuses on a young employee changing jobs. SBI Life [Group Cover Shield policy](https://www.sbilife.co.in/documents/d/sbil/sbi-life-group-cover-shield-policy-document) clause 3.1.4, printed pp. 29–30, ties eligibility and employment to termination, with conditions for temporary absence. [Certificate terms](https://www.sbilife.co.in/documents/d/sbil/sbi-life-group-cover-shield-t-c-of-coi) clause 3.4 links the end of cover to leaving the defined group. This is one policy example. Only dates entered by the user are compared. The [insurer FAQ](https://www.sbilife.co.in/en/faq) describes grace periods for most policies. The separate debit tool never infers lapse from a funding shortfall.

[Deloitte’s 2025 India survey profile](https://www.deloitte.com/content/dam/assets-zone1/in/en/docs/campaigns/2025/in-hc-2025genzmillennialsurveycountryreport-india.pdf), pp. 3 and 10, reports 505 Gen Z respondents in India and 55% reporting living paycheque to paycheque. This is financial context. The prevalence of misunderstanding group benefits at job changes is unmeasured. An English-language pilot in the app compares a text summary with the same information plus interactive examples. No participants have been recruited.

## Earlier payday check research

The earlier study targets a specific household problem. A monthly payout may reach the bank after the life premium debit. Saath now calculates a delay limit, the first affected date, required additional reserve and smallest shift in the savings schedule. See Methods and sources in About Saath for the research papers, protocol comparison and reproducible simulation. The earlier material below describes the original competition and planning research.

## Earlier competition sources

The supplied Unstop listing describes SBI Life IdeationX 3.0, a life-insurance challenge with a ₹10 lakh winner award and ₹13 lakh overall prize pool. General-insurance submissions are excluded. Round one asks for a two-minute pitch/two-slide presentation; round two asks for eight to ten slides and a two-minute video. The pasted registration deadline is 25 December 2026 and the idea submission deadline is 27 December 2026. These are supplied-listing facts, not guarantees that the live schedule will remain unchanged.

There is a material eligibility discrepancy. The supplied listing says 2–4 currently enrolled students across colleges, while SBI Life's 7 December 2026 release says teams of 3–4 from eligible campuses. It also describes eight structured stages, whereas the pasted listing groups four rounds. Confirm applicability with the organiser before submission; do not assume the existing two-person team qualifies based on the press release.

## Previous editions: what can actually be verified

| Source                    | Verified finding                                                                                                                                | Not established                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| SBI Life, 15 April 2024   | 1,000+ participants; eight finalist teams; XIME Bangalore won                                                                                   | Winning concept, source code, architecture, deployed product or validation metrics |
| SBI Life, 16 July 2025    | Second edition announced for top 100 B-schools, targeting 25,000 students; emphasizes scalable life-insurance innovation                        | 2025 winner, winning product or implementation details                             |
| SBI Life, 7 December 2026 | Third edition announced, targeting 45,000 students and 200 campuses; practical and scalable solutions, protection outcomes, customer engagement | Detailed scoring weights and a promise of adoption                                 |

Primary sources:

1. https://www.sbilife.co.in/documents/d/sbil/sbi-life-launches-ideationx
2. https://www.sbilife.co.in/documents/d/sbil/sbi-life-insurance-launches-ideation-2-to-engage-top-100
3. https://www.sbilife.co.in/documents/d/sbil/Final%20PR_SBI%20Life%20launches%20IdeationX%203%200
4. Discovery/index: https://www.sbilife.co.in/about/media-centre/press-release

The official PDFs were fetched and converted to text. General search endpoints returned low-quality or blocked results. Consequently this is a bounded primary-source review, not a comprehensive search of all finalists or competitors. We cannot responsibly reverse-engineer winners' products from the available sources.

## YC inspiration, without copying a startup

| Company                     | What its YC page says                                                          | Principle adapted for Saath                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nova Credit, S16            | Consumer-permissioned credit data, cash-flow underwriting, income verification | Model cash flow rather than assuming a uniform salary. The prototype uses manual inputs; it does not score credit or connect to Nova Credit.                           |
| ClaimSorted, S24            | Claims operations combining AI and human expertise                             | Make the next service step explicit and keep insurer decision-making with authorized humans. The prototype prepares nominees; it does not adjudicate claims or use AI. |
| Cover, W16, listed inactive | Mobile-first insurance onboarding through photos and partner insurers          | Reduce intake friction. Its general-insurance business is outside this challenge's solution scope. Not a recommended dependency.                                       |

Sources: https://www.ycombinator.com/companies/nova-credit ; https://www.ycombinator.com/companies/claimsorted ; https://www.ycombinator.com/companies/cover . These are company descriptions, not independently validated performance measurements.

## Chosen problem and original combination

Hypothesis: an irregular-income household can have sufficient yearly resources yet still miss a premium because money arrives after its due date. A second hypothesis is that an uninformed nominee reduces the practical usefulness of a family's protection. Interviews and insurer data are still needed to establish prevalence and causality.

Saath combines: (1) deadline-aware savings planning around a fixed life-insurance premium, (2) explicit lean-month stress testing, and (3) a family preparation workflow with a portable explanation. The demonstrated technical differentiation is moving affordable contributions earlier to repair funding gaps, not merely charting annual averages. The transparent rule engine deliberately avoids unnecessary AI and opaque scoring.

This is not a claim of worldwide novelty or patentability. Premium reminders, budgeting tools, insurance repositories and nominee checklists already exist as categories. A broader competitor review and user testing must establish whether the combined workflow is meaningfully better. The app does not claim a confirmed uplift in policy persistency or claims success.

## Alternatives considered

- Generic insurance chatbot: easy to copy, difficult to establish a bounded advantage and factual reliability.
- Instant claims automation: requires insurer integration and legitimate decision authority; inappropriate to fake in a prototype.
- New flexible-premium insurance product: changes policy economics and regulation; cannot be represented as an approved SBI Life feature.
- Selected approach: a service layer around existing life cover. Contributions to a household's own reserve can vary, while contractual premiums remain fixed.

## Business model and pilot proposal

Proposed buyer: life insurer's persistency/customer-service team. Proposed distribution: opt-in link through existing service channels and agents. Proposed revenue: B2B per active household, only if a pilot demonstrates value. No insurer partnership exists.

Pilot proposal: a consented 90-day study comparing Saath with standard premium reminders. Recruit irregular-income households with monthly life-insurance premiums; stratify on baseline payment behavior and assign comparable intervention/control groups. Determine sample size with an analyst before recruitment. Track missed due-date incidence, self-reported readiness completion, comprehension, support burden and opt-outs. Do not equate 90-day behavior with long-term policy persistency. No lending or premium subsidy is included.

Economic framework: insurer value = retained contribution margin attributable to the intervention + service cost avoided − program cost. Break-even annual fee per enrolled household = (measured incremental retention × contribution margin) + measured cost savings. All variables require insurer data; no TAM or ROI has been fabricated.

Production gates: consent and data minimization; validated policy schedules; licensed partnership and appropriate advice boundaries; authenticated recovery; retention/deletion and security review; human escalation; accessibility/local-language comprehension testing; payment integration only through authorized providers. These are future work, not capabilities silently claimed by the prototype.

## What to show judges

1. Edit monthly income and household expenses, then save.
2. Show the 12-month contribution plan and reveal the calculation assumptions.
3. Reduce monsoon income by 40% and point to the exact month and rupee funding gap.
4. Complete a nominee preparation step, reload, and demonstrate that it persists.
5. Export the saved plan with assumptions, not an invented insurer approval.

The pitch should emphasize a testable customer outcome, insurer feasibility and working logic. A polished screen alone is not evidence that families will use it or insurers will buy it.
