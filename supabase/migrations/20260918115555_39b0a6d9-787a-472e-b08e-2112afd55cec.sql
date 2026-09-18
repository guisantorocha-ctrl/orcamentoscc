ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS work_name text,
  ADD COLUMN IF NOT EXISTS work_contact text,
  ADD COLUMN IF NOT EXISTS work_phone text,
  ADD COLUMN IF NOT EXISTS work_address text,
  ADD COLUMN IF NOT EXISTS work_lat numeric,
  ADD COLUMN IF NOT EXISTS work_lng numeric,
  ADD COLUMN IF NOT EXISTS discount_percent numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_cost numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pickup_cost numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS billing_period text,
  ADD COLUMN IF NOT EXISTS interest_rate numeric NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS items_total numeric NOT NULL DEFAULT 0;

ALTER TABLE public.contract_items
  ADD COLUMN IF NOT EXISTS discount_percent numeric NOT NULL DEFAULT 0;