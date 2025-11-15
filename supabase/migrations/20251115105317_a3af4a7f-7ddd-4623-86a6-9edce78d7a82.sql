-- Enable realtime for flashcard_reviews table so progress updates are visible immediately
ALTER TABLE public.flashcard_reviews REPLICA IDENTITY FULL;

-- Add the table to the realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.flashcard_reviews;