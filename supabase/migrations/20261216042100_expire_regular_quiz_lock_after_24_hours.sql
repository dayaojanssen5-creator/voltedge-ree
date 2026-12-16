CREATE OR REPLACE FUNCTION public.ve_enforce_regular_quiz_lock()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  old_ids jsonb;
  new_ids jsonb;
  old_item jsonb;
  new_item jsonb;
  slot_id text;
  old_answer jsonb;
  new_answer jsonb;
  locked boolean := false;
  locked_opened_ms text;
  is_new_locked boolean := coalesce(new.daily_items->0->>'quizLockVersion','')='1';
begin
  if tg_op='UPDATE' and coalesce(old.daily_items->0->>'quizLockVersion','')='1' then
    select coalesce(jsonb_agg(q.value->>'id' order by q.ordinality),'[]'::jsonb) into old_ids
      from jsonb_array_elements(old.daily_items) with ordinality q(value,ordinality);
    select exists(select 1 from jsonb_array_elements_text(old_ids) x(id)
      where jsonb_typeof(old.daily_answers->x.id->'pickedCorrect') is distinct from 'boolean') into locked;
    -- The first slot ID stores quiz-open time in epoch milliseconds.
    locked_opened_ms := substring(old.daily_items->0->>'id' from '__([0-9]{13})_[a-z0-9]+$');
    if locked_opened_ms is not null and
       clock_timestamp() >= to_timestamp(locked_opened_ms::double precision / 1000) + interval '86400 seconds' then
      locked := false;
    end if;
    if locked then
      if jsonb_typeof(new.daily_items) is distinct from 'array' or not is_new_locked then
        raise exception 'Quiz selection locked until the active set is answered' using errcode='23514';
      end if;
      select coalesce(jsonb_agg(q.value->>'id' order by q.ordinality),'[]'::jsonb) into new_ids
        from jsonb_array_elements(new.daily_items) with ordinality q(value,ordinality);
      if new_ids is distinct from old_ids or new.daily_question_ids is distinct from old_ids
         or new.daily_items->0->>'subject' is distinct from old.daily_items->0->>'subject'
         or new.daily_items->0->>'exerciseQuizMode' is distinct from old.daily_items->0->>'exerciseQuizMode' then
        raise exception 'Quiz selection locked until the active set is answered' using errcode='23514';
      end if;
      for old_item in select value from jsonb_array_elements(old.daily_items) loop
        slot_id:=old_item->>'id';
        old_answer:=old.daily_answers->slot_id;
        if jsonb_typeof(old_answer->'pickedCorrect')='boolean' then
          select value into new_item from jsonb_array_elements(new.daily_items) where value->>'id'=slot_id;
          new_answer:=new.daily_answers->slot_id;
          if new_item is distinct from old_item
             or new_answer->'pickedCorrect' is distinct from old_answer->'pickedCorrect'
             or new_answer->'chosenText' is distinct from old_answer->'chosenText'
             or new_answer->'originalItemId' is distinct from old_answer->'originalItemId' then
            raise exception 'Quiz progress changed on another device; reload the saved quiz' using errcode='23514';
          end if;
        end if;
      end loop;
    end if;
  end if;
  if is_new_locked then
    if jsonb_typeof(new.daily_items) is distinct from 'array' or jsonb_array_length(new.daily_items)<>50 then
      raise exception 'A new locked quiz requires 50 question slots' using errcode='23514';
    end if;
    select coalesce(jsonb_agg(q.value->>'id' order by q.ordinality),'[]'::jsonb) into new_ids
      from jsonb_array_elements(new.daily_items) with ordinality q(value,ordinality);
    if new.daily_question_ids is distinct from new_ids
       or (select count(distinct value->>'id') from jsonb_array_elements(new.daily_items))<>50
       or exists(select 1 from jsonb_array_elements(new.daily_items) q(value)
           where coalesce(value->>'id','')='' or coalesce(value->>'quizLockVersion','')<>'1'
           or value->>'subject' is distinct from new.daily_items->0->>'subject'
           or value->>'exerciseQuizMode' is distinct from new.daily_items->0->>'exerciseQuizMode')
       or coalesce(new.daily_items->0->>'subject','') not in ('EE','MATH','ESAS')
       or coalesce(new.daily_items->0->>'exerciseQuizMode','') not in ('THEORY','SOLVING','MIXED') then
      raise exception 'Quiz session has inconsistent question slots' using errcode='23514';
    end if;
  end if;
  return new;
end $function$
;
