-- Create subtopics table for organizing flashcards within decks
CREATE TABLE public.subtopics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deck_id UUID NOT NULL REFERENCES public.decks(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add subtopic_id to flashcards table (nullable for backwards compatibility)
ALTER TABLE public.flashcards
ADD COLUMN subtopic_id UUID REFERENCES public.subtopics(id) ON DELETE SET NULL;

-- Enable RLS on subtopics
ALTER TABLE public.subtopics ENABLE ROW LEVEL SECURITY;

-- Users can view subtopics from accessible decks
CREATE POLICY "Users can view subtopics from accessible decks"
ON public.subtopics
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.decks
    WHERE decks.id = subtopics.deck_id
    AND (decks.user_id = auth.uid() OR decks.is_public = true)
  )
);

-- Users can create subtopics in own decks
CREATE POLICY "Users can create subtopics in own decks"
ON public.subtopics
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.decks
    WHERE decks.id = subtopics.deck_id
    AND decks.user_id = auth.uid()
  )
);

-- Users can update subtopics in own decks
CREATE POLICY "Users can update subtopics in own decks"
ON public.subtopics
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.decks
    WHERE decks.id = subtopics.deck_id
    AND decks.user_id = auth.uid()
  )
);

-- Users can delete subtopics in own decks
CREATE POLICY "Users can delete subtopics in own decks"
ON public.subtopics
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.decks
    WHERE decks.id = subtopics.deck_id
    AND decks.user_id = auth.uid()
  )
);

-- Add trigger for updated_at on subtopics
CREATE TRIGGER update_subtopics_updated_at
BEFORE UPDATE ON public.subtopics
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster lookups
CREATE INDEX idx_subtopics_deck_id ON public.subtopics(deck_id);
CREATE INDEX idx_flashcards_subtopic_id ON public.flashcards(subtopic_id);