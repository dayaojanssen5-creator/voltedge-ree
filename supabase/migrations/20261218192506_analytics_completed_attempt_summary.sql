-- Read-only, per-account analytics. No table privileges on protected Mock snapshots are added.
BEGIN;
CREATE SCHEMA ve_analytics_private;
REVOKE ALL ON SCHEMA ve_analytics_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA ve_analytics_private TO service_role;

CREATE FUNCTION ve_analytics_private.completed_summary(p_user uuid, p_mode text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $fn$
DECLARE result jsonb;
BEGIN
 IF p_mode IS NULL OR p_mode NOT IN ('quiz','mock') THEN
   RAISE EXCEPTION 'Invalid analytics mode' USING ERRCODE='22023';
 END IF;
 -- Only the authenticated server route may call the invoker wrapper. It verifies the
 -- user's current access token before it supplies this UUID; this check is defense in depth.
 IF p_user IS NULL OR NOT EXISTS (
   SELECT 1 FROM auth.users u
   WHERE u.id=p_user AND u.email_confirmed_at IS NOT NULL
     AND NOT coalesce(u.is_anonymous,false) AND (u.banned_until IS NULL OR u.banned_until <= pg_catalog.now())
     AND coalesce((SELECT r.role FROM public.ve_account_roles r WHERE r.user_id=u.id),'regular') IN ('regular','beta','owner')
 ) THEN RAISE EXCEPTION 'Verified account required' USING ERRCODE='42501'; END IF;

 WITH quiz AS MATERIALIZED (
   SELECT a.id,a.subject,a.quiz_type,a.completed_at
     FROM ve_quiz_review.regular_attempts a
    WHERE p_mode='quiz' AND a.user_id=p_user AND a.completed_at IS NOT NULL AND a.expired_at IS NULL
 ), mock AS MATERIALIZED (
   SELECT a.id,a.started_at,a.completed_at,a.deadline_at,a.score,a.answers,a.question_snapshot
     FROM public.ve_board_pilot_attempts a
    WHERE p_mode='mock' AND a.user_id=p_user AND a.completed_at IS NOT NULL
      AND a.score IS NOT NULL
 ), quiz_scores AS (
   SELECT a.id,a.subject,a.quiz_type AS type,a.completed_at AS date,
     count(*) FILTER (WHERE i.correct_index BETWEEN 0 AND 3 AND i.selected_index=i.correct_index) AS correct,
     count(*) AS total, NULL::bigint AS duration_seconds
   FROM quiz a JOIN ve_quiz_review.regular_attempt_items i ON i.attempt_id=a.id
   GROUP BY a.id,a.subject,a.quiz_type,a.completed_at
 ), mock_scores AS (
   SELECT a.id,NULL::text AS subject,'MOCK'::text AS type,a.completed_at AS date,
     a.score::bigint AS correct,
     CASE WHEN pg_catalog.jsonb_typeof(a.question_snapshot)='array' THEN pg_catalog.jsonb_array_length(a.question_snapshot) ELSE 0 END::bigint AS total,
     CASE WHEN a.deadline_at IS NOT NULL AND a.started_at IS NOT NULL
               AND least(a.completed_at,a.deadline_at)>=a.started_at
          THEN floor(extract(epoch FROM (least(a.completed_at,a.deadline_at)-a.started_at)))::bigint
          ELSE NULL END AS duration_seconds
   FROM mock a
 ), scores AS MATERIALIZED (
   SELECT * FROM (SELECT * FROM quiz_scores UNION ALL SELECT * FROM mock_scores) a
    WHERE a.total>0 AND a.correct BETWEEN 0 AND a.total
 ), latest AS MATERIALIZED (
   SELECT * FROM scores ORDER BY date DESC,id DESC LIMIT 1
 ), items AS (
   SELECT a.id,a.completed_at,a.subject,
     CASE i.kind WHEN 'FORMULA' THEN 'solving' WHEN 'THEORY' THEN 'theory' ELSE NULL END AS kind,
     nullif(btrim(i.topic),'') AS topic,i.correct_index::text AS answer_key,i.selected_index::text AS picked
     FROM quiz a JOIN scores ok ON ok.id=a.id JOIN ve_quiz_review.regular_attempt_items i ON i.attempt_id=a.id
   UNION ALL
   SELECT a.id,a.completed_at,q->>'subject',q->>'question_type',nullif(btrim(q->>'topic'),''),
     q->>'correct',a.answers->>(q->>'id')
     FROM mock a JOIN scores ok ON ok.id=a.id
     CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(
       CASE WHEN pg_catalog.jsonb_typeof(a.question_snapshot)='array' THEN a.question_snapshot ELSE '[]'::jsonb END
     ) AS questions(q)
 ), per_attempt AS MATERIALIZED (
   SELECT id,completed_at,subject,kind,lower(topic) AS topic_key,min(topic) AS topic,
      count(*) FILTER (WHERE picked IN ('0','1','2','3')) AS answered,
      count(*) FILTER (WHERE picked IN ('0','1','2','3') AND picked=answer_key) AS correct,
      count(*) FILTER (WHERE picked IS NULL OR picked NOT IN ('0','1','2','3')) AS blank
    FROM items
    WHERE subject IN ('EE','ESAS','MATH') AND kind IN ('solving','theory') AND answer_key IN ('0','1','2','3')
    GROUP BY id,completed_at,subject,kind,lower(topic)
 ), grouped AS (
    SELECT subject,kind,min(topic) AS topic,sum(answered) AS answered,sum(correct) AS correct,sum(blank) AS blank
      FROM per_attempt GROUP BY subject,kind,topic_key
 ), latest_groups AS (
    SELECT p.subject,p.kind,p.topic,p.answered,p.correct,p.blank FROM per_attempt p JOIN latest l ON l.id=p.id
 ), latest_decisive AS (
   -- No new evidence when absent or all answered correctly but some were left blank.
   -- Any new wrong answer updates the ranking; a clean completed reassessment clears it.
   SELECT DISTINCT ON (subject,kind,topic_key) subject,kind,topic,answered,correct,blank
    FROM per_attempt
    WHERE topic IS NOT NULL AND answered>0 AND (answered>correct OR blank=0)
    ORDER BY subject,kind,topic_key,completed_at DESC,id DESC
 ), priorities AS (
    SELECT subject,kind,topic,answered,correct,blank,answered-correct AS wrong
      FROM latest_decisive WHERE answered>correct
 ), by_subject AS (
    SELECT subject,sum(answered+blank) AS total,sum(correct) AS correct
      FROM per_attempt WHERE p_mode='quiz' GROUP BY subject
 ), estimated AS (
    SELECT CASE WHEN count(*) FILTER (WHERE total>0)=3 AND sum(total)>=10
      THEN round(sum((CASE subject WHEN 'EE' THEN .45 WHEN 'ESAS' THEN .30 WHEN 'MATH' THEN .25 END)*round(100*correct/nullif(total,0))),1)
      ELSE NULL END AS percent
      FROM by_subject
 ), history AS (
    SELECT id,date,subject,type,correct,total,duration_seconds AS "durationSeconds"
      FROM scores ORDER BY date DESC,id DESC LIMIT 20
 )
 SELECT jsonb_build_object(
   'mode',p_mode,
   'attempts',coalesce((SELECT jsonb_agg(to_jsonb(h) ORDER BY h.date DESC,h.id DESC) FROM history h),'[]'::jsonb),
   'latest',(SELECT to_jsonb(h) FROM history h ORDER BY h.date DESC,h.id DESC LIMIT 1),
   'finishedCount',(SELECT count(*) FROM scores),
   'averagePercent',(SELECT round(avg(100.0*correct/total),1) FROM scores),
   'highestPercent',(SELECT round(max(100.0*correct/total),1) FROM scores),
   'estimatedPercent',(SELECT percent FROM estimated),
   'groups',coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.subject,g.kind,g.topic) FROM grouped g),'[]'::jsonb),
   'latestGroups',coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.subject,g.kind,g.topic) FROM latest_groups g),'[]'::jsonb),
   'priorities',coalesce((SELECT jsonb_agg(to_jsonb(pr) ORDER BY pr.kind,pr.wrong DESC,pr.correct::numeric/pr.answered,pr.subject,pr.topic) FROM priorities pr),'[]'::jsonb),
   'studySeconds',NULL::integer
 ) INTO result;
 RETURN result;
END
$fn$;
REVOKE ALL ON FUNCTION ve_analytics_private.completed_summary(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION ve_analytics_private.completed_summary(uuid,text) TO service_role;

CREATE FUNCTION public.ve_analytics_summary(p_user uuid,p_mode text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT ve_analytics_private.completed_summary(p_user,p_mode) $fn$;
REVOKE ALL ON FUNCTION public.ve_analytics_summary(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ve_analytics_summary(uuid,text) TO service_role;
COMMIT;
