-- Create function to update flashcard vote counts
CREATE OR REPLACE FUNCTION public.update_flashcard_votes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  upvote_count INTEGER;
  downvote_count INTEGER;
BEGIN
  -- Calculate vote counts for the flashcard
  SELECT 
    COUNT(*) FILTER (WHERE vote_type = 'upvote'),
    COUNT(*) FILTER (WHERE vote_type = 'downvote')
  INTO upvote_count, downvote_count
  FROM flashcard_votes
  WHERE flashcard_id = COALESCE(NEW.flashcard_id, OLD.flashcard_id);
  
  -- Update the flashcard with new counts
  UPDATE flashcards
  SET 
    upvotes = upvote_count,
    downvotes = downvote_count
  WHERE id = COALESCE(NEW.flashcard_id, OLD.flashcard_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Create trigger on flashcard_votes table
DROP TRIGGER IF EXISTS update_flashcard_votes_trigger ON flashcard_votes;
CREATE TRIGGER update_flashcard_votes_trigger
AFTER INSERT OR UPDATE OR DELETE ON flashcard_votes
FOR EACH ROW
EXECUTE FUNCTION update_flashcard_votes();

-- Enable realtime for flashcards table
ALTER PUBLICATION supabase_realtime ADD TABLE public.flashcards;