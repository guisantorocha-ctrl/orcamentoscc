ALTER TABLE public.equipments
  ADD COLUMN IF NOT EXISTS item_type text NOT NULL DEFAULT 'rental',
  ADD COLUMN IF NOT EXISTS sale_price numeric DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_equipments_item_type ON public.equipments(item_type);