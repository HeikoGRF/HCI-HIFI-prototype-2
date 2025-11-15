-- Add unique constraint to prevent duplicate votes from same user on same flashcard
ALTER TABLE public.flashcard_votes 
ADD CONSTRAINT flashcard_votes_user_flashcard_unique UNIQUE (user_id, flashcard_id);

-- Enable realtime for flashcard_votes table
ALTER PUBLICATION supabase_realtime ADD TABLE public.flashcard_votes;