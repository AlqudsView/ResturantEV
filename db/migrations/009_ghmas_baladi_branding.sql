alter table public.organizations
  alter column primary_color set default '#982828';

alter table public.organization_settings
  alter column brand_color set default '#982828';

update public.organizations
set primary_color = '#982828'
where primary_color is null
   or lower(primary_color) = '#546a36';

update public.organization_settings
set brand_color = '#982828'
where brand_color is null
   or lower(brand_color) = '#546a36';
