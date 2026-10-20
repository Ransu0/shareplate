-- SharePlate database rule tests (RLS, permissions, lifecycle, idempotency, impact).
-- The whole test is ONE block that ends by raising an exception carrying the results,
-- which rolls back every change: running it leaves no data behind.
-- Run with:  psql "$DB_URL" -f supabase/tests/db_rules_test.sql   (or the SQL editor)
-- Read the JSON in the error message: every entry should have "pass": true.
do $test$
declare
  r jsonb := '[]'::jsonb;
  u_donor uuid; u_rec1 uuid; u_rec2 uuid; u_rec3 uuid; u_admin uuid; u_out uuid;
  o_d uuid; o_r1 uuid; o_r2 uuid; o_r3 uuid;
  v_don uuid; c1 uuid; c2 uuid; v_tmp uuid; v_num numeric; v_cnt bigint; v_txt text;

  -- helpers as nested blocks are not allowed, so we inline: see the ok() pattern below
begin
  -- ---------- setup (as postgres) ----------
  insert into auth.users (id, email, raw_user_meta_data, aud, role, created_at, updated_at)
  select gen_random_uuid(), x || '@test.shareplate', jsonb_build_object('display_name', x), 'authenticated', 'authenticated', now(), now()
  from unnest(array['donor', 'rec1', 'rec2', 'rec3', 'admin', 'outsider']) x;
  select id into u_donor from auth.users where email = 'donor@test.shareplate';
  select id into u_rec1 from auth.users where email = 'rec1@test.shareplate';
  select id into u_rec2 from auth.users where email = 'rec2@test.shareplate';
  select id into u_rec3 from auth.users where email = 'rec3@test.shareplate';
  select id into u_admin from auth.users where email = 'admin@test.shareplate';
  select id into u_out from auth.users where email = 'outsider@test.shareplate';
  insert into public.platform_admins (user_id) values (u_admin);
  select count(*) into v_cnt from public.profiles where id in (u_donor, u_rec1, u_rec2, u_rec3, u_admin, u_out);
  r := r || jsonb_build_object('test', 'profiles created by auth trigger', 'pass', v_cnt = 6);

  -- ---------- register organizations ----------
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  o_d := public.register_organization('Test Bakery', 'donor', 'Davao City', 'Poblacion', '', '1 Main St', 'Ana', '0917', '{}');
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec1, 'role', 'authenticated')::text, true);
  o_r1 := public.register_organization('Test Kitchen One', 'recipient', 'Davao City', 'Agdao');
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec2, 'role', 'authenticated')::text, true);
  o_r2 := public.register_organization('Test Kitchen Two', 'recipient', 'Davao City', 'Toril');
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec3, 'role', 'authenticated')::text, true);
  o_r3 := public.register_organization('Unverified Shelter', 'recipient', 'Panabo City', 'New Pandan');
  select count(*) into v_cnt from public.organization_memberships where user_id = u_rec3 and role = 'owner';
  r := r || jsonb_build_object('test', 'registrant becomes owner', 'pass', v_cnt = 1);

  -- non-admin cannot approve
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  begin
    perform public.decide_verification((select id from public.verification_applications where organization_id = o_d), true, null);
    r := r || jsonb_build_object('test', 'non-admin cannot approve', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'non-admin cannot approve', 'pass', sqlerrm = 'not_authorized', 'got', sqlerrm);
  end;

  -- admin: rejection needs a reason, then approve three
  perform set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  begin
    perform public.decide_verification((select id from public.verification_applications where organization_id = o_r3), false, ' ');
    r := r || jsonb_build_object('test', 'rejection requires reason', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'rejection requires reason', 'pass', sqlerrm = 'reason_required', 'got', sqlerrm);
  end;
  perform public.decide_verification(id, true, null) from public.verification_applications where organization_id in (o_d, o_r1, o_r2);
  select count(*) into v_cnt from public.organizations where verification_status = 'verified' and id in (o_d, o_r1, o_r2);
  r := r || jsonb_build_object('test', 'admin approved 3 organizations', 'pass', v_cnt = 3);

  -- ---------- donor lists 10 servings ----------
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  v_don := public.create_donation(o_d, 'Test Adobo Trays', 'Chicken adobo', 'prepared-meals', 10, 'servings',
    now() - interval '1 hour', now(), now() + interval '6 hours', 'hot-holding', array['Soy', ' soy ', ''], 'Poblacion, Davao City',
    '21 San Pedro St', 'Ana', '0917 000 0000', 'Side door', true);
  select allergens::text into v_txt from public.donations where id = v_don;
  r := r || jsonb_build_object('test', 'allergens normalized', 'pass', v_txt = '{soy}', 'got', v_txt);

  -- recipient cannot list food
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec1, 'role', 'authenticated')::text, true);
  begin
    perform public.create_donation(o_r1, 'Fake', '', 'bakery', 1, 'packs', null, now(), now() + interval '1 hour', 'room-temp', '{}', 'Agdao', '', '', '', '', true);
    r := r || jsonb_build_object('test', 'recipient cannot create listing', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'recipient cannot create listing', 'pass', sqlerrm = 'not_a_donor', 'got', sqlerrm);
  end;

  -- unverified recipient rejected before any write
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec3, 'role', 'authenticated')::text, true);
  begin
    perform public.create_claim(v_don, o_r3, 1, '', 'key-r3-000001');
    r := r || jsonb_build_object('test', 'unverified recipient cannot claim', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'unverified recipient cannot claim', 'pass', sqlerrm = 'organization_not_verified', 'got', sqlerrm);
  end;
  begin
    perform public.create_claim(v_don, o_r1, 1, '', 'key-r3-000002');
    r := r || jsonb_build_object('test', 'cannot claim for another org', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'cannot claim for another org', 'pass', sqlerrm = 'not_authorized', 'got', sqlerrm);
  end;

  -- R1 claims 6; retry with same key returns the same claim; second open claim blocked
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec1, 'role', 'authenticated')::text, true);
  c1 := (public.create_claim(v_don, o_r1, 6, 'Van at noon', 'key-r1-000001')).id;
  v_tmp := (public.create_claim(v_don, o_r1, 6, 'Van at noon', 'key-r1-000001')).id;
  r := r || jsonb_build_object('test', 'retry with same key returns same claim', 'pass', v_tmp = c1);
  select count(*) into v_cnt from public.claims where recipient_organization_id = o_r1;
  r := r || jsonb_build_object('test', 'retry created no duplicate', 'pass', v_cnt = 1);
  begin
    perform public.create_claim(v_don, o_r1, 1, '', 'key-r1-000002');
    r := r || jsonb_build_object('test', 'second open claim blocked', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'second open claim blocked', 'pass', sqlerrm = 'claim_already_open', 'got', sqlerrm);
  end;

  -- R2 asks for 5 (only 4 left) then 4
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec2, 'role', 'authenticated')::text, true);
  begin
    perform public.create_claim(v_don, o_r2, 5, '', 'key-r2-000001');
    r := r || jsonb_build_object('test', 'over-reservation blocked', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'over-reservation blocked', 'pass', sqlerrm = 'insufficient_quantity', 'got', sqlerrm);
  end;
  c2 := (public.create_claim(v_don, o_r2, 4, '', 'key-r2-000002')).id;
  select status::text into v_txt from public.donations where id = v_don;
  r := r || jsonb_build_object('test', 'listing RESERVED when fully held', 'pass', v_txt = 'RESERVED', 'got', v_txt);
  select count(*) into v_cnt from public.claims;
  r := r || jsonb_build_object('test', 'recipient sees only its own claims', 'pass', v_cnt = 1, 'got', v_cnt);
  select count(*) into v_cnt from public.donation_private where donation_id = v_don;
  r := r || jsonb_build_object('test', 'pickup address hidden before confirmation', 'pass', v_cnt = 0);

  -- outsider
  perform set_config('request.jwt.claims', json_build_object('sub', u_out, 'role', 'authenticated')::text, true);
  select count(*) into v_cnt from public.claims;
  r := r || jsonb_build_object('test', 'outsider sees no claims', 'pass', v_cnt = 0);
  select count(*) into v_cnt from public.organizations where id = o_r3;
  r := r || jsonb_build_object('test', 'pending org hidden from outsiders', 'pass', v_cnt = 0);
  select count(*) into v_cnt from public.donations where id = v_don;
  r := r || jsonb_build_object('test', 'fully reserved listing hidden from browse', 'pass', v_cnt = 0);
  begin
    perform public.impact_by_unit(o_d);
    r := r || jsonb_build_object('test', 'outsider cannot read org impact', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'outsider cannot read org impact', 'pass', sqlerrm = 'not_authorized', 'got', sqlerrm);
  end;

  -- recipient cannot confirm its own claim, even directly
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec1, 'role', 'authenticated')::text, true);
  begin
    perform public.respond_to_claim(c1, true, 6, null);
    r := r || jsonb_build_object('test', 'recipient cannot confirm own claim', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'recipient cannot confirm own claim', 'pass', sqlerrm = 'not_authorized', 'got', sqlerrm);
  end;
  begin
    update public.claims set status = 'CONFIRMED' where id = c1;
    r := r || jsonb_build_object('test', 'direct claim update denied', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'direct claim update denied', 'pass', sqlerrm like 'permission denied%', 'got', sqlerrm);
  end;

  -- donor confirms R1, rejects R2
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  perform public.respond_to_claim(c1, true, 6, null);
  perform public.respond_to_claim(c2, false, null, 'Too far for pickup');
  select status::text into v_txt from public.donations where id = v_don;
  r := r || jsonb_build_object('test', 'listing PARTIALLY_RESERVED after reject', 'pass', v_txt = 'PARTIALLY_RESERVED', 'got', v_txt);
  begin
    perform public.respond_to_claim(c1, true, 6, null);
    r := r || jsonb_build_object('test', 'claim cannot be answered twice', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'claim cannot be answered twice', 'pass', sqlerrm = 'invalid_transition', 'got', sqlerrm);
  end;
  select count(*) into v_cnt from public.notifications where organization_id = o_d and event_type = 'claim_requested';
  r := r || jsonb_build_object('test', 'donor notified of 2 requests', 'pass', v_cnt = 2, 'got', v_cnt);

  perform set_config('request.jwt.claims', json_build_object('sub', u_rec1, 'role', 'authenticated')::text, true);
  select pickup_address into v_txt from public.donation_private where donation_id = v_don;
  r := r || jsonb_build_object('test', 'confirmed recipient sees pickup address', 'pass', v_txt = '21 San Pedro St', 'got', v_txt);
  select count(*) into v_cnt from public.notifications where event_type = 'claim_confirmed';
  r := r || jsonb_build_object('test', 'recipient notified of confirmation', 'pass', v_cnt = 1, 'got', v_cnt);

  -- pickup: partial 5 of 6, retry safe, second record blocked
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  v_num := (public.record_pickup(c1, 5, 'One tray short', 'pick-key-0001')).quantity_picked_up;
  v_num := v_num + (public.record_pickup(c1, 5, 'One tray short', 'pick-key-0001')).quantity_picked_up;
  select count(*) into v_cnt from public.pickup_records where claim_id = c1;
  r := r || jsonb_build_object('test', 'pickup retry is idempotent', 'pass', v_cnt = 1 and v_num = 10);
  begin
    perform public.record_pickup(c1, 1, '', 'pick-key-0002');
    r := r || jsonb_build_object('test', 'duplicate pickup blocked', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'duplicate pickup blocked', 'pass', sqlerrm = 'pickup_already_recorded', 'got', sqlerrm);
  end;
  select status::text into v_txt from public.claims where id = c1;
  r := r || jsonb_build_object('test', 'claim PARTIALLY_PICKED_UP', 'pass', v_txt = 'PARTIALLY_PICKED_UP', 'got', v_txt);
  select status::text into v_txt from public.donations where id = v_don;
  r := r || jsonb_build_object('test', 'listing PICKED_UP', 'pass', v_txt = 'PICKED_UP', 'got', v_txt);

  -- distribution capped at collected, idempotent
  perform set_config('request.jwt.claims', json_build_object('sub', u_rec1, 'role', 'authenticated')::text, true);
  begin
    perform public.record_distribution(c1, 6, 40, '', 'dist-key-0001', now());
    r := r || jsonb_build_object('test', 'distribution above pickup blocked', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'distribution above pickup blocked', 'pass', sqlerrm = 'exceeds_collected', 'got', sqlerrm);
  end;
  perform public.record_distribution(c1, 5, 40, 'Lunch', 'dist-key-0002', now());
  perform public.record_distribution(c1, 5, 40, 'Lunch', 'dist-key-0002', now());
  select count(*) into v_cnt from public.distribution_records where claim_id = c1;
  r := r || jsonb_build_object('test', 'distribution retry not double counted', 'pass', v_cnt = 1);
  select status::text into v_txt from public.donations where id = v_don;
  r := r || jsonb_build_object('test', 'listing DISTRIBUTION_RECORDED', 'pass', v_txt = 'DISTRIBUTION_RECORDED', 'got', v_txt);

  -- impact, completion, direct status write
  perform set_config('request.jwt.claims', json_build_object('sub', u_donor, 'role', 'authenticated')::text, true);
  select rescued into v_num from public.impact_by_unit(o_d) where unit = 'servings';
  r := r || jsonb_build_object('test', 'impact: rescued 5 servings', 'pass', v_num = 5, 'got', v_num);
  select distributed into v_num from public.impact_by_unit(o_d) where unit = 'servings';
  r := r || jsonb_build_object('test', 'impact: distributed 5 servings', 'pass', v_num = 5, 'got', v_num);
  select rescued into v_num from public.impact_by_unit(o_d) where unit = 'kg';
  r := r || jsonb_build_object('test', 'impact: other units untouched', 'pass', v_num = 0);
  perform public.donor_update_donation_status(v_don, 'complete');
  select status::text into v_txt from public.donations where id = v_don;
  r := r || jsonb_build_object('test', 'donor completes listing', 'pass', v_txt = 'COMPLETED', 'got', v_txt);
  begin
    update public.donations set status = 'PUBLISHED' where id = v_don;
    r := r || jsonb_build_object('test', 'direct status change denied', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'direct status change denied', 'pass', sqlerrm like 'permission denied%', 'got', sqlerrm);
  end;
  select count(*) into v_cnt from public.audit_logs;
  r := r || jsonb_build_object('test', 'donor cannot read audit log', 'pass', v_cnt = 0);

  -- admin reads audit; nobody can edit it
  perform set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  select count(*) into v_cnt from public.audit_logs where entity_id = c1;
  r := r || jsonb_build_object('test', 'admin reads audit trail', 'pass', v_cnt >= 4, 'got', v_cnt);
  perform set_config('role', 'none', true);
  begin
    update public.audit_logs set action = 'tampered' where entity_id = c1;
    r := r || jsonb_build_object('test', 'audit log append-only', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'audit log append-only', 'pass', sqlerrm = 'audit_logs is append-only', 'got', sqlerrm);
  end;

  -- anonymous visitor
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  begin
    perform 1 from public.claims;
    r := r || jsonb_build_object('test', 'anon cannot read claims', 'pass', false);
  exception when others then
    r := r || jsonb_build_object('test', 'anon cannot read claims', 'pass', sqlerrm like 'permission denied%', 'got', sqlerrm);
  end;
  perform set_config('role', 'none', true);

  raise exception 'TEST_RESULTS %', jsonb_build_object(
    'passed', (select count(*) from jsonb_array_elements(r) e where (e ->> 'pass')::boolean),
    'total', jsonb_array_length(r),
    'failures', (select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(r) e where not (e ->> 'pass')::boolean),
    'all', r);
end
$test$;
