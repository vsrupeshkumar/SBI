# Saath · From global winners to a family decision

## Research scope

The [organizer’s project catalog](https://github.com/Call-for-Code/Project-Catalog#official-call-for-code-with-the-linux-foundation-projects) identifies Project OWL as the 2018 Call for Code Global Challenge winner and Prometeo as the 2019 winner. These awards were for disaster response. The following repositories document how the teams developed their ideas. Saath uses original code for both adaptations.

| Winning project and repository                                                                                                                                                                                        | Observed mechanism                                                                                                 | Saath implementation                                                                                                                                                                           | Boundary                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [Prometeo](https://github.com/Call-for-Code/Prometeo-Pyrrha) · [Pyrrha rules](https://github.com/Pyrrha-Platform/Pyrrha-Rules-Decision#background) · [dashboard](https://github.com/Pyrrha-Platform/Pyrrha-Dashboard) | Check cumulative exposure over several time windows against explicit limits. Surface status to people who can act. | The family chooses a time window. Each row locates the first month a bill cannot be paid. The largest cumulative deficit determines one cash target. A slider tests smaller amounts.           | The threshold is zero cash remaining after bills. There is no sensor feed, risk score or prediction. |
| [Project OWL · ClusterDuck Protocol](https://github.com/ClusterDuck-Protocol/ClusterDuck-Protocol#ducks-explained)                                                                                                    | Keep critical information usable when usual communication channels fail. Nodes can store data locally.             | A portable, bilingual HTML calculator embeds its fonts, images and logic. A smaller, script-free action card captures the selected estimate for a family member even if the calculator closes. | Local use only. There is no mesh network, message delivery or automatic sharing.                     |

## SBI Life competition context

Three public IdeationX 3.0 repositories informed the comparison. Their organizer-award status could not be established.

- [Vaada](https://github.com/harshsriva24/sbi-life-vaada-prototype) describes a nominee card and claim kit. Saath lets users inspect a family card before saving. It includes a reminder to show the nominee where the policy is kept. It omits policy numbers, phone numbers and account credentials.
- [Jeevan360](https://github.com/Priyansh2006-pt/Jeevan360) addresses premium readiness for irregular incomes. Saath’s new feature focuses on the family’s ability to pay recurring bills after a death during a job transition.
- [Sachet Kavach](https://github.com/Aryan-Jangir-01/sbi-life-sachet-kavach) proposes pay-as-you-earn protection for gig workers. Saath leaves policy design, pricing and underwriting to insurers.

## Reproduce the decision in one minute

1. Open Asha’s example. At six months the current job and new job each fund 6/6 months. Between jobs the family can fund 4/6. The 14 days describe when a death would occur. The six months describe the expenses following that death.
2. Select **Try the extra savings**. All rows reach 6/6 with ₹20,000 more. Move the slider to ₹10,000 and the middle row reaches 5/6. The original savings field stays at ₹40,000.
3. Change the target to 24 months. The family needs ₹1,64,000 more in the no-work-cover case. Change the first covered day to 1 June of the same year. With immediate benefits, both remaining rows reach 24/24 and the additional amount falls to zero.
4. Keep the adjacent dates and set the work wait to six months. A ₹20,000 need returns because benefits arrive after the first six bills. A continuous policy can still leave a cash shortage.
5. Open **Prepare an offline family card**. Review the figures and download. The document labels any hypothetical increase and lists the original savings separately. Expand the bill schedule or a scenario to inspect the monthly figures.

## Why the amount is minimal

For each scenario and month, start with savings, add all eligible benefits received by then and subtract all bills due by then. Each extra rupee raises every running balance by one rupee. The smallest starting top-up is the largest negative balance in magnitude, or zero when all balances are nonnegative. Death occurs in only one period, so one reserve must meet the largest of the scenario requirements. Adding the scenario amounts would double count. Unknown dates retain a clearly labeled no-employer case. Adjacent and overlapping dates remove it.

The target calculation scans at most three schedules through the chosen horizon. Runtime and temporary storage are linear in months. The domain suite tests 1,152 combinations of dates, delays and targets by recomputing the schedules with the proposed amount and, for positive targets, one rupee less. This establishes behavior on the tested grid. It does not measure adoption, claims approval, default rates or insurer performance.

## Files and verification

- `src/transition.ts` contains the date rules, payout ledger and target solver. `src/components/FundingTarget.tsx` and `funding-target.css` implement comparison, preview and export. `JobSwitch.tsx` shares the personal and example workflows with the offline build.
- `npm run build` checks types and produces the hosted application. The build also packages the offline application. Use `npm run build:offline` to rebuild it separately. The offline entry is `src/offline.tsx` and packaging is in `scripts/offline.ts`.
- `npm test` checks the domain. With the server running, `npm run test:e2e` checks the hosted app and loads the downloaded card content in an offline tab.
- `npm run test:offline` builds the calculator and loads its HTML in a blank Chromium tab with networking disabled. The test exercises partial cash, language switching, embedded images and a Hindi download. Managed Chromium blocks navigation to local file URLs here, so direct opening in a desktop file manager remains unverified.

The default calculator file contains the example and no saved personal data. An exported editable copy carries the active scenario locally and recalculates when reopened. It cannot sync with other copies. Downloaded family cards contain sensitive estimates in plain text. They are snapshots and cannot update themselves. External policy links require connectivity. The full household planner still requires its server. The illustration assumes full eligible benefits, whole-month waits and no borrowing charges. It cannot verify a policy.
