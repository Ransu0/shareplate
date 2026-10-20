-- SharePlate tests for reminders, the notification outbox and the AI rate limit.
-- Same pattern as db_rules_test.sql: one block that ends by raising its results,
-- which rolls back everything it created.
do $test$
declare
  r jsonb := '[]'::jsonb;
  u_donor uuid; u_rec uuid; u_admin uuid;
  o_d uuid; o_r uuid;
  v_soon uuid; v_closing uuid; c1 uuid; v_gen uuid; v_gen2 uuid; v_n uuid; v_pend uuid;
  v_cnt bigint; v_txt text; v_arr text[]; i integer;
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role, created_at, updated_at)
  select gen_random_uuid(), x || '@test.shareplate', jsonb_build_object('display_name', x), 'authenticated', 'authenticated', now(), now()
  from unnest(array['p5donor', 'p5rec', 'p5admin']) x;
  select id into u_donor from auth.users where email = 'p5donor@test.shareplate';
  select id into u_rec from auth.users where email = 'p5rec@test.shareplate';
  select id into u_admin from auth.users where email = 'p5admin@test.shareplate';
  insert into public.platform_admins (user_id) values (u_admin);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  o_d := public.register_organization('P5 Bakery', 'donor', 'Davao City', 'Poblacion', '', '1 Main St', 'Ana', '0917', '{}');
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec, 'role', 'authenticated')::text, true);
  o_r := public.register_organization('P5 Kitchen', 'recipient', 'Davao City', 'Agdao');
  perform set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  perform public.decide_verification(id, true, null) from public.verification_applications where organization_id in (o_d, o_r);

  -- Listing A: pickup opens in 30 minutes; listing B: closes in 1 hour, unclaimed.
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  v_soon := public.create_donation(o_d, 'P5 Pandesal', 'Bread', 'bakery', 10, 'packs', null,
    now() + interval '30 minutes', now() + interval '5 hours', 'room-temp', '{}', 'Poblacion, Davao City', 'Addr', 'Ana', '0917', '', true);
  v_closing := public.create_donation(o_d, 'P5 Ensaymada', 'Bread', 'bakery', 6, 'packs', null,
    now(), now() + interval '1 hour', 'room-temp', '{}', 'Poblacion, Davao City', 'Addr', 'Ana', '0917', '', true);

  perform set_config('request.jwt.claims', json_build_object('sub', u_rec, 'role', 'authenticated')::text, true);
  c1 := (public.create_claim(v_soon, o_r, 4, '', 'p5-claim-0001')).id;
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  perform public.respond_to_claim(c1, true, 4, null);

  -- ---------- reminders (run as the cron job's owner) ----------
  perform set_config('role', 'none', true);
  perform public.send_due_reminders();
  select count(*) into v_cnt from public.notifications where event_type = 'pickup_reminder' and organization_id in (o_d, o_r);
  r := r || jsonb_build_object('test', 'pickup reminder sent to both organizations', 'pass', v_cnt = 2, 'got', v_cnt);
  select body into v_txt from public.notifications where event_type = 'pickup_reminder' and organization_id = o_r;
  r := r || jsonb_build_object('test', 'reminder names quantity and listing', 'pass', v_txt like 'Collect 4 packs of P5 Pandesal between %', 'got', v_txt);
  select count(*) into v_cnt from public.notifications where event_type = 'listing_expiring' and organization_id = o_d;
  r := r || jsonb_build_object('test', 'closing-soon warning for unclaimed listing', 'pass', v_cnt = 1, 'got', v_cnt);
  perform public.send_due_reminders();
  select count(*) into v_cnt from public.notifications where event_type in ('pickup_reminder', 'listing_expiring') and organization_id in (o_d, o_r);
  r := r || jsonb_build_object('test', 'second run sends nothing new', 'pass', v_cnt = 3, 'got', v_cnt);

  -- ---------- outbox ----------
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  begin
    perform * from public.claim_notification_batch(10);
    r := r || jsonb_build_object('test', 'signed-in users cannot read the delivery queue', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'signed-in users cannot read the delivery queue', 'pass', sqlerrm like 'permission denied%', 'got', sqlerrm);
  end;

  perform set_config('role', 'service_role', true);
  select b.id, b.recipients into v_n, v_arr
  from public.claim_notification_batch(200) b
  where (b.payload ->> 'claim_id')::uuid = c1 and b.body like 'Collect%';
  r := r || jsonb_build_object('test', 'worker gets recipient emails for an org notification', 'pass', v_arr = array['p5rec@test.shareplate'], 'got', v_arr);
  select count(*) into v_cnt from public.claim_notification_batch(200) b where b.id = v_n;
  r := r || jsonb_build_object('test', 'leased row is not handed out twice', 'pass', v_cnt = 0);

  perform public.report_notification_delivery(v_n, 'failed', 'SMTP timeout');
  select delivery_status || ':' || (next_attempt_at > now() + interval '4 minutes')::text into v_txt from public.notifications where id = v_n;
  r := r || jsonb_build_object('test', 'failed send stays pending with backoff', 'pass', v_txt = 'pending:true', 'got', v_txt);
  update public.notifications set next_attempt_at = now() where id = v_n;
  perform 1 from public.claim_notification_batch(200);
  perform public.report_notification_delivery(v_n, 'sent');
  select delivery_status || ':' || (delivered_at is not null)::text || ':' || delivery_attempts into v_txt from public.notifications where id = v_n;
  r := r || jsonb_build_object('test', 'retry marked sent', 'pass', v_txt = 'sent:true:2', 'got', v_txt);
  select status::text into v_txt from public.claims where id = c1;
  r := r || jsonb_build_object('test', 'delivery never changes the claim', 'pass', v_txt = 'CONFIRMED', 'got', v_txt);

  -- ---------- AI generations ----------
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec, 'role', 'authenticated')::text, true);
  begin
    perform public.start_ai_generation('listing_description', 'test-model');
    r := r || jsonb_build_object('test', 'recipients cannot use listing drafts', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'recipients cannot use listing drafts', 'pass', sqlerrm = 'not_a_donor', 'got', sqlerrm);
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  v_gen := public.start_ai_generation('listing_description', 'test-model');
  r := r || jsonb_build_object('test', 'donor can start a draft', 'pass', v_gen is not null);
  perform public.finish_ai_generation(v_gen, 'succeeded');
  perform public.mark_ai_generation_reviewed(v_gen, v_soon);
  select status || ':' || (reviewed_at is not null)::text || ':' || coalesce(related_entity_id::text, '') into v_txt from public.ai_generations where id = v_gen;
  r := r || jsonb_build_object('test', 'draft logged, reviewed and linked to listing', 'pass', v_txt = 'succeeded:true:' || v_soon, 'got', v_txt);

  for i in 1..9 loop
    v_gen2 := public.start_ai_generation('listing_description', 'test-model');
    if i = 1 then v_pend := v_gen2; end if;
  end loop;
  r := r || jsonb_build_object('test', '10th draft in an hour allowed', 'pass', v_gen2 is not null);
  v_gen2 := public.start_ai_generation('listing_description', 'test-model');
  r := r || jsonb_build_object('test', '11th draft in an hour refused', 'pass', v_gen2 is null);
  select count(*) into v_cnt from public.ai_generations where requested_by = u_donor and status = 'rate_limited';
  r := r || jsonb_build_object('test', 'refusal is logged', 'pass', v_cnt = 1, 'got', v_cnt);

  perform set_config('request.jwt.claims', json_build_object('sub', u_rec, 'role', 'authenticated')::text, true);
  select count(*) into v_cnt from public.ai_generations where requested_by = u_donor;
  r := r || jsonb_build_object('test', 'others cannot read your AI log', 'pass', v_cnt = 0, 'got', v_cnt);
  perform public.finish_ai_generation(v_pend, 'failed');
  perform set_config('role', 'none', true);
  select status into v_txt from public.ai_generations where id = v_pend;
  r := r || jsonb_build_object('test', 'others cannot change your AI log', 'pass', v_txt = 'pending', 'got', v_txt);

  raise exception 'TEST_RESULTS %', jsonb_build_object(
    'passed', (select count(*) from jsonb_array_elements(r) e where (e ->> 'pass')::boolean),
    'total', jsonb_array_length(r),
    'failures', (select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(r) e where not (e ->> 'pass')::boolean));
end
$test$;
