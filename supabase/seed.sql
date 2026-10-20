-- Development seed: fictional verified donors with open listings so the public pages have content.
-- Safe to re-run: it skips if the seed organizations already exist.
-- These organizations have no members; sign up and use the dev helper at the bottom to join one.
do $seed$
declare
  o_sunrise uuid; o_casa uuid; o_green uuid; o_river uuid; o_bay uuid;
begin
  if exists (select 1 from public.organizations where name = 'Sunrise Bakeshop') then
    raise notice 'seed already applied';
    return;
  end if;

  insert into public.organizations (name, organization_type, verification_status, city, barangay, about) values
    ('Sunrise Bakeshop', 'donor', 'verified', 'Davao City', 'Poblacion', 'Neighborhood bakery donating unsold bread every evening.') returning id into o_sunrise;
  insert into public.organizations (name, organization_type, verification_status, city, barangay, about) values
    ('Casa Mesa Restaurant', 'donor', 'verified', 'Davao City', 'Lanang', 'Filipino-Spanish restaurant with daily surplus trays.') returning id into o_casa;
  insert into public.organizations (name, organization_type, verification_status, city, barangay, about) values
    ('Green Basket Grocery', 'donor', 'verified', 'Davao City', 'Matina', 'Grocery donating near-date produce and packaged goods.') returning id into o_green;
  insert into public.organizations (name, organization_type, verification_status, city, barangay, about) values
    ('Riverside Canteen', 'donor', 'verified', 'Tagum City', 'Visayan Village', 'School canteen sharing extra cooked meals after lunch service.') returning id into o_river;
  insert into public.organizations (name, organization_type, verification_status, city, barangay, about) values
    ('Bayview Events Co.', 'donor', 'verified', 'Davao City', 'Bajada', 'Catering and events team rescuing buffet surplus.') returning id into o_bay;

  insert into public.organization_contacts (organization_id, address_line, contact_name, contact_phone)
  select id, '', '', '' from public.organizations where id in (o_sunrise, o_casa, o_green, o_river, o_bay);

  insert into public.donations (donor_organization_id, title, description, category, quantity_total, unit, prepared_at,
    pickup_window_start, pickup_deadline, storage_requirements, allergens, pickup_area, status, published_at) values
  (o_casa, 'Chicken Adobo with Rice', 'Freshly cooked lunch trays: chicken adobo with steamed rice, individually packed in food-safe containers.', 'prepared-meals', 40, 'servings', now() - interval '2 hours', now() + interval '1 hour', now() + interval '2 days', 'hot-holding', '{soy}', 'Lanang, Davao City', 'PUBLISHED', now()),
  (o_sunrise, 'Pandesal & Ensaymada', 'Unsold morning batch of pandesal and ensaymada, packed in paper bags of 10.', 'bakery', 25, 'packs', now() - interval '4 hours', now(), now() + interval '2 days', 'room-temp', '{wheat,milk,eggs}', 'Poblacion, Davao City', 'PUBLISHED', now()),
  (o_green, 'Mixed Vegetables Crate', 'Near-date tomatoes, eggplant, string beans and pechay. Good condition, sorted this morning.', 'produce', 18, 'kg', null, now() + interval '2 hours', now() + interval '3 days', 'chilled', '{}', 'Matina, Davao City', 'PUBLISHED', now()),
  (o_bay, 'Pancit Canton Buffet Trays', 'Buffet surplus from a corporate event: pancit canton with vegetables, never served out.', 'prepared-meals', 60, 'servings', now() - interval '1 hour', now(), now() + interval '1 day', 'hot-holding', '{wheat,soy,shellfish}', 'Bajada, Davao City', 'PUBLISHED', now()),
  (o_green, 'Fresh Milk (1L)', 'Sealed 1-liter fresh milk cartons, best before in 3 days. Keep refrigerated.', 'dairy', 24, 'liters', null, now() + interval '1 hour', now() + interval '3 days', 'chilled', '{milk}', 'Matina, Davao City', 'PUBLISHED', now()),
  (o_river, 'Canned Goods Bundle', 'Corned beef, sardines and meat loaf: dented cans with intact seals, sorted by type.', 'packaged', 120, 'pieces', null, now() + interval '4 hours', now() + interval '6 days', 'room-temp', '{fish}', 'Visayan Village, Tagum City', 'PUBLISHED', now()),
  (o_green, 'Bananas & Mangoes', 'Ripe lakatan bananas and carabao mangoes, best eaten within two days.', 'produce', 12, 'kg', null, now() + interval '1 hour', now() + interval '2 days', 'room-temp', '{}', 'Matina, Davao City', 'PUBLISHED', now()),
  (o_bay, 'Bottled Juice & Water', 'Sealed bottled calamansi juice and mineral water from an event.', 'beverages', 80, 'pieces', null, now() + interval '2 hours', now() + interval '7 days', 'room-temp', '{}', 'Bajada, Davao City', 'PUBLISHED', now());

  insert into public.donation_private (donation_id)
  select id from public.donations where donor_organization_id in (o_sunrise, o_casa, o_green, o_river, o_bay);
end
$seed$;

-- ---------- Dev helpers (run manually in the SQL editor) ----------
-- Make yourself a platform administrator:
--   insert into public.platform_admins (user_id)
--   select id from auth.users where email = 'you@example.com';
--
-- Join a seeded donor organization as owner (to try the donor dashboard):
--   insert into public.organization_memberships (organization_id, user_id, role)
--   select o.id, u.id, 'owner' from public.organizations o, auth.users u
--   where o.name = 'Sunrise Bakeshop' and u.email = 'you@example.com';
