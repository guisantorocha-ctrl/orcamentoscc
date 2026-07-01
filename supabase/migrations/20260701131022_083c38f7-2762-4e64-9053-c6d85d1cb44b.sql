
DO $$ BEGIN
  CREATE TYPE public.return_item_condition AS ENUM ('ok','avaria_leve','avaria_grave','extraviado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.return_status AS ENUM ('parcial','total','cancelada');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  return_date DATE NOT NULL DEFAULT CURRENT_DATE,
  responsible TEXT,
  status public.return_status NOT NULL DEFAULT 'parcial',
  observations TEXT,
  damage_total NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.returns TO authenticated;
GRANT ALL ON public.returns TO service_role;
ALTER TABLE public.returns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own returns" ON public.returns FOR ALL
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_returns_contract ON public.returns(contract_id);
CREATE INDEX IF NOT EXISTS idx_returns_user ON public.returns(user_id);

CREATE TRIGGER trg_returns_updated
BEFORE UPDATE ON public.returns
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.return_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id UUID NOT NULL REFERENCES public.returns(id) ON DELETE CASCADE,
  contract_item_id UUID REFERENCES public.contract_items(id) ON DELETE SET NULL,
  equipment_id UUID REFERENCES public.equipments(id) ON DELETE SET NULL,
  equipment_name TEXT NOT NULL,
  qty_returned NUMERIC NOT NULL DEFAULT 0,
  condition public.return_item_condition NOT NULL DEFAULT 'ok',
  damage_cost NUMERIC NOT NULL DEFAULT 0,
  damage_description TEXT,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.return_items TO authenticated;
GRANT ALL ON public.return_items TO service_role;
ALTER TABLE public.return_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own return items" ON public.return_items FOR ALL
USING (EXISTS (SELECT 1 FROM public.returns r WHERE r.id = return_items.return_id AND r.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.returns r WHERE r.id = return_items.return_id AND r.user_id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_return_items_return ON public.return_items(return_id);

-- Storage policies for return-photos bucket
CREATE POLICY "return-photos read own" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'return-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "return-photos insert own" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'return-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "return-photos delete own" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'return-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
