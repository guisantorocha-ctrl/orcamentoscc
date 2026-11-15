CREATE TYPE public.lead_status AS ENUM ('novo', 'em_prospeccao', 'orcamento_enviado', 'convertido', 'perdido');
CREATE TYPE public.lead_segment AS ENUM ('construtora', 'condominio', 'imobiliaria', 'industria', 'prefeitura', 'outro');
CREATE TYPE public.store_unit AS ENUM ('pontal_do_parana', 'paranagua', 'matinhos', 'guaratuba', 'morretes');
CREATE TYPE public.interaction_type AS ENUM ('ligacao', 'whatsapp', 'visita', 'email', 'outro');

CREATE TABLE public.crm_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  unit public.store_unit NOT NULL,
  company_name TEXT NOT NULL,
  contact_name TEXT,
  phone TEXT,
  email TEXT,
  segment public.lead_segment NOT NULL DEFAULT 'outro',
  status public.lead_status NOT NULL DEFAULT 'novo',
  address TEXT,
  city TEXT,
  neighborhood TEXT,
  lat NUMERIC,
  lng NUMERIC,
  notes TEXT,
  next_contact_at DATE,
  last_contact_at TIMESTAMPTZ,
  converted_client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_leads TO authenticated;
GRANT ALL ON public.crm_leads TO service_role;

ALTER TABLE public.crm_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage leads of their unit or all if admin"
ON public.crm_leads FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR user_id = auth.uid())
WITH CHECK (public.has_role(auth.uid(), 'admin') OR user_id = auth.uid());

CREATE TABLE public.crm_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type public.interaction_type NOT NULL,
  summary TEXT NOT NULL,
  next_contact_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_interactions TO authenticated;
GRANT ALL ON public.crm_interactions TO service_role;

ALTER TABLE public.crm_interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage interactions of their leads or all if admin"
ON public.crm_interactions FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = lead_id AND l.user_id = auth.uid())
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = lead_id AND l.user_id = auth.uid())
);

CREATE TRIGGER update_crm_leads_updated_at BEFORE UPDATE ON public.crm_leads
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_crm_leads_unit ON public.crm_leads(unit);
CREATE INDEX idx_crm_leads_status ON public.crm_leads(status);
CREATE INDEX idx_crm_leads_next_contact ON public.crm_leads(next_contact_at);
CREATE INDEX idx_crm_interactions_lead ON public.crm_interactions(lead_id);