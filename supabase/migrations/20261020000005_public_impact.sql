-- Platform-wide impact totals for the public homepage: aggregate numbers only, by unit.
-- Rescued = confirmed pickups, distributed = distribution records (each counted once).
create or replace function public.public_impact_totals()
returns table (unit public.quantity_unit, rescued numeric, distributed numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select u.u,
    coalesce((select sum(pr.quantity_picked_up) from public.pickup_records pr
              join public.claims c on c.id = pr.claim_id join public.donations d on d.id = c.donation_id
              where d.unit = u.u), 0),
    coalesce((select sum(dr.quantity_distributed) from public.distribution_records dr
              join public.claims c on c.id = dr.claim_id join public.donations d on d.id = c.donation_id
              where d.unit = u.u), 0)
  from unnest(enum_range(null::public.quantity_unit)) as u(u);
$$;

revoke execute on function public.public_impact_totals() from public;
grant execute on function public.public_impact_totals() to anon, authenticated;
