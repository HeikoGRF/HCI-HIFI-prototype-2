-- Add rating column to flashcard_votes table
ALTER TABLE flashcard_votes 
ADD COLUMN rating INTEGER CHECK (rating >= 1 AND rating <= 5);

-- Update existing votes to have a rating based on vote_type (approximation)
UPDATE flashcard_votes SET rating = 5 WHERE vote_type = 'upvote';
UPDATE flashcard_votes SET rating = 1 WHERE vote_type = 'downvote';
