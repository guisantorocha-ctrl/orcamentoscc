
-- Enums
CREATE TYPE public.quote_status AS ENUM ('rascunho','enviado','aprovado','recusado','expirado');
CREATE TYPE public.contract_status AS ENUM ('ativo','finalizado','cancelado');

-- Sequence helpers for numeração anual
CREATE TABLE public.doc_counters (
  doc_type TEXT NOT NULL,
  year INT NOT NULL,
  last_number INT NOT NULL DEFAULT 0,
  PRIMARY KEY (doc_type, year)
);
GRANT SELECT, INSERT, UPDATE ON public.doc_counters TO authenticated;
GRANT ALL ON public.doc_counters TO service_role;
ALTER TABLE public.doc_counters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read counters" ON public.doc_counters FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write counters" ON public.doc_counters FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.next_doc_number(_prefix TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE y INT := EXTRACT(YEAR FROM now())::INT; n INT;
BEGIN
  INSERT INTO public.doc_counters (doc_type, year, last_number)
  VALUES (_prefix, y, 1)
  ON CONFLICT (doc_type, year) DO UPDATE SET last_number = doc_counters.last_number + 1
  RETURNING last_number INTO n;
  RETURN _prefix || '-' || y::TEXT || '-' || lpad(n::TEXT, 4, '0');
END; $$;

-- QUOTES
CREATE TABLE public.quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  number TEXT NOT NULL UNIQUE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_snapshot JSONB,
  work_name TEXT,
  work_address TEXT,
  work_contact TEXT,
  work_phone TEXT,
  start_date DATE,
  end_date DATE,
  delivery_cost NUMERIC(12,2) DEFAULT 0,
  pickup_cost NUMERIC(12,2) DEFAULT 0,
  moving_parts_cost NUMERIC(12,2) DEFAULT 0,
  discount_percent NUMERIC(5,2) DEFAULT 0,
  items_total NUMERIC(12,2) DEFAULT 0,
  total NUMERIC(12,2) DEFAULT 0,
  payment_method TEXT,
  validity_days INT DEFAULT 7,
  observations TEXT,
  status public.quote_status NOT NULL DEFAULT 'rascunho',
  sent_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  refused_at TIMESTAMPTZ,
  expires_at DATE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotes TO authenticated;
GRANT ALL ON public.quotes TO service_role;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners manage quotes" ON public.quotes FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER set_quotes_updated_at BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_quotes_user ON public.quotes(user_id);
CREATE INDEX idx_quotes_client ON public.quotes(client_id);
CREATE INDEX idx_quotes_status ON public.quotes(status);

-- QUOTE ITEMS
CREATE TABLE public.quote_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  equipment_id UUID REFERENCES public.equipments(id) ON DELETE SET NULL,
  equipment_snapshot JSONB,
  period TEXT,
  qty NUMERIC(12,2) NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_items TO authenticated;
GRANT ALL ON public.quote_items TO service_role;
ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners manage quote_items" ON public.quote_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.quotes q WHERE q.id = quote_id AND q.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.quotes q WHERE q.id = quote_id AND q.user_id = auth.uid()));
CREATE INDEX idx_quote_items_quote ON public.quote_items(quote_id);

-- CONTRACTS
CREATE TABLE public.contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  number TEXT NOT NULL UNIQUE,
  quote_id UUID REFERENCES public.quotes(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_snapshot JSONB,
  start_date DATE,
  end_date DATE,
  total NUMERIC(12,2) DEFAULT 0,
  status public.contract_status NOT NULL DEFAULT 'ativo',
  observations TEXT,
  finalized_at TIMESTAMPTZ,
  canceled_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contracts TO authenticated;
GRANT ALL ON public.contracts TO service_role;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners manage contracts" ON public.contracts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER set_contracts_updated_at BEFORE UPDATE ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_contracts_user ON public.contracts(user_id);
CREATE INDEX idx_contracts_client ON public.contracts(client_id);
CREATE INDEX idx_contracts_status ON public.contracts(status);
