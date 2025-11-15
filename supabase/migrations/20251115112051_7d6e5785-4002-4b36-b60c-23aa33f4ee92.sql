-- Create deck_likes table for tracking deck popularity
CREATE TABLE IF NOT EXISTS public.deck_likes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  deck_id UUID NOT NULL REFERENCES public.decks(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, deck_id)
);

-- Enable RLS
ALTER TABLE public.deck_likes ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can like decks"
ON public.deck_likes
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike decks"
ON public.deck_likes
FOR DELETE
USING (auth.uid() = user_id);

CREATE POLICY "Anyone can view deck likes"
ON public.deck_likes
FOR SELECT
USING (true);

-- Add likes count column to decks table
ALTER TABLE public.decks ADD COLUMN IF NOT EXISTS likes_count INTEGER DEFAULT 0;

-- Create function to update likes count
CREATE OR REPLACE FUNCTION public.update_deck_likes_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE decks SET likes_count = likes_count + 1 WHERE id = NEW.deck_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE decks SET likes_count = likes_count - 1 WHERE id = OLD.deck_id;
  END IF;
  RETURN NULL;
END;
$$;

-- Create trigger for automatic likes count updates
DROP TRIGGER IF EXISTS update_deck_likes_count_trigger ON public.deck_likes;
CREATE TRIGGER update_deck_likes_count_trigger
AFTER INSERT OR DELETE ON public.deck_likes
FOR EACH ROW
EXECUTE FUNCTION public.update_deck_likes_count();