alter table public.sites drop constraint sites_platform_check;
alter table public.sites add constraint sites_platform_check
  check (platform in ('GoBase','WordPress','Shopify'));
alter table public.sites add constraint shopify_domain_check
  check (platform <> 'Shopify' or domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$');
