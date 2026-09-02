ALTER TABLE public.imported_price_rows
  ADD COLUMN IF NOT EXISTS stock_quantity integer,
  ADD COLUMN IF NOT EXISTS cost_price numeric,
  ADD COLUMN IF NOT EXISTS row_type text NOT NULL DEFAULT 'rental';