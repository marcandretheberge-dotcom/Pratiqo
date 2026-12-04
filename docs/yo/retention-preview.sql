-- Proposed policy. Read-only reference query over the test's synthetic inputs.
-- $1 is the instant at which to evaluate eligibility.
WITH paid AS (
  SELECT learner_id, max(ends_at) AS last_paid_end
  FROM retention_example_paid_access
  GROUP BY learner_id
), learning AS (
  SELECT learner_id, max(saved_at) AS last_learning_save
  FROM retention_example_events
  WHERE kind IN ('lesson', 'review', 'practice')
  GROUP BY learner_id
), clocks AS (
  SELECT a.id, a.deletion_requested_at, a.history_complete,
         greatest(p.last_paid_end, l.last_learning_save) AS anchor
  FROM retention_example_accounts a
  LEFT JOIN paid p ON p.learner_id = a.id
  LEFT JOIN learning l ON l.learner_id = a.id
), deadlines AS (
  SELECT *, ((anchor AT TIME ZONE 'UTC') + interval '1 year') AT TIME ZONE 'UTC' AS anniversary
  FROM clocks
)
SELECT id,
       CASE WHEN deletion_requested_at <= $1::timestamptz THEN 'erase_on_request'
            WHEN NOT history_complete THEN 'reconcile_history'
            WHEN anniversary IS NULL THEN 'no_clock'
            WHEN anniversary <= $1::timestamptz THEN 'eligible_for_expiry'
            ELSE 'retain' END AS decision,
       CASE WHEN history_complete THEN anniversary END AS learning_anniversary
FROM deadlines
ORDER BY id;
