-- Make school_name and subject required fields for decks
-- First, set a default value for existing NULL entries
UPDATE public.decks 
SET school_name = 'Not specified' 
WHERE school_name IS NULL;

UPDATE public.decks 
SET subject = 'General' 
WHERE subject IS NULL;

-- Now make the columns NOT NULL
ALTER TABLE public.decks 
ALTER COLUMN school_name SET NOT NULL;

ALTER TABLE public.decks 
ALTER COLUMN subject SET NOT NULL;