# Proposed retention of YoPratiqo learning records

On December 4, 2026, Marc-André Théberge, Pratiqo’s privacy officer, chose to keep this rule under review. Publication of the section 12 wording and activation of automatic erasure are pending approval.

## What starts the year

Learners use one account across eight languages. The proposed purpose of retention is to let a returning learner resume lessons and reviews with their earned progress intact. Calculate one deadline for the learner across all courses. Use the later of the following timestamps, then add one calendar year.

1. The latest contractual end of any of the learner’s paid YoPratiqo passes or itineraries. These products provide twelve months of access. Use the recorded entitlement end, including a renewed entitlement, and preserve the terms of earlier purchases.
2. The most recent lesson, review or practice the learner saved to their account. A learner with only free access uses this date. A later saved activity in any language extends the clock for the whole account.

For example, if an Italian itinerary ends on August 15, 2027 and the learner saves a free Spanish review on September 2, 2027, the proposed deadline is September 2, 2028. A later purchase extending paid access through December 10, 2028 changes the deadline to December 10, 2029.

A sign-in, summary refresh, withdrawn consent, welcome pass, payment attempt or replay of an already saved exercise does not start another year. A user who never purchased or saved learning has no clock. Historical learning records with incomplete evidence need reconciliation before expiry. The reference calculation uses UTC and treats the anniversary as the first eligible instant. A February 29 anniversary falls on February 28 in a common year.

## Which records are affected

| Event | Proposed treatment |
| --- | --- |
| The learning deadline is reached | Erase the learner’s saved progress, review queue and history, practice records, XP ledger and booking-scoped teacher summaries across languages. Rankings must reflect removal of the learner’s XP. Other learners keep their records. |
| The learner deletes their account | Erase learning records immediately when the account deletion request is accepted, including shared summaries, even if a paid entitlement has time left. Prevent delayed saves from recreating those records. |
| A retention worker examines a booking or purchase | Preserve booking, payment and tax records under their own schedules. A teacher’s copy of a YoPratiqo summary is learning data. |

## Proposed text for the section 12 table

| Locale | Retention period for YoPratiqo learning data |
| --- | --- |
| Français | Jusqu’à un an après la fin de votre dernier accès payant à YoPratiqo ou après votre dernière leçon, révision ou activité de pratique enregistrée dans votre compte, selon la date la plus tardive. Si vous supprimez votre compte, vos données d’apprentissage sont effacées dès la prise en compte de votre demande. |
| English | Up to one year after your last paid YoPratiqo access ends or your last lesson, review or practice is saved to your account, whichever is later. If you delete your account, we erase your learning data as soon as we accept your request. |
| Español | Hasta un año después de que termine tu último acceso de pago a YoPratiqo o de que se guarde en tu cuenta tu última lección, repaso o práctica, lo que ocurra más tarde. Si eliminas tu cuenta, borramos tus datos de aprendizaje en cuanto aceptamos tu solicitud. |

Proposed purpose for the table: « Vous permettre de reprendre votre apprentissage et de retrouver votre progression. » / “To let you resume learning with your progress intact.” / « Para que puedas retomar tu aprendizaje conservando tu progreso. »

Québec’s private-sector privacy law ties destruction or anonymization to fulfillment of the purposes for which the information was collected or used, subject to retention periods prescribed by law. The proposed year is Pratiqo’s choice and requires a documented purpose. [Act respecting the protection of personal information in the private sector, section 23](https://www.legisquebec.gouv.qc.ca/fr/pdf/lc/P-39.1.pdf#page=17)

## Evidence needed for release

- Reconcile the ends of fulfilled YoPratiqo entitlements and the timestamps of genuine saved activities for every enabled course. The checkout configuration describes an entitlement integration still needed for its hosted payment link. A daily mission date alone cannot establish an exact save time.
- The current deletion-request handler deactivates the profile. The hard-deletion test proves the downstream cascades. Demonstrate immediate learning erasure through the actual request handler, retries and a delayed save before promising it in the public policy.
- For expiry, recheck the learner’s latest events in the same transaction as erasure. Verify races with purchases and practice, reruns, all affected learning stores, another learner, bookings and payment records.

The [reference query](retention-preview.sql) evaluates synthetic input in the [boundary test](../../tests/yo/yopratiqoRetentionProposal.test.ts). It only returns eligibility. Run the test with `node --import tsx --test tests/yo/yopratiqoRetentionProposal.test.ts`.
