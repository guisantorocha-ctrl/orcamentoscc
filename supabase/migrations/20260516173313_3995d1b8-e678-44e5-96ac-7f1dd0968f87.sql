ALTER TABLE public.store_settings
ADD COLUMN IF NOT EXISTS card_style text NOT NULL DEFAULT 'modern';

UPDATE public.store_settings
SET card_style = 'modern'
WHERE card_style IS NULL;

ALTER TABLE public.store_settings
DROP CONSTRAINT IF EXISTS store_settings_card_style_check;

ALTER TABLE public.store_settings
ADD CONSTRAINT store_settings_card_style_check
CHECK (card_style IN ('modern', 'compact', 'minimal', 'large', 'small'));
