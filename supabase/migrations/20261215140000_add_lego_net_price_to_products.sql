ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS lego_net_price numeric(12,2);

COMMENT ON COLUMN public.products.lego_net_price IS
  'LEGO net target amount to remain after marketplace commission and configured shipping charges.';
