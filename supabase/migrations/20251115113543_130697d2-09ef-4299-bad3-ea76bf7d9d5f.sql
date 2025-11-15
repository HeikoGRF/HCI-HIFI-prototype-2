-- Add unique constraint to prevent duplicate likes from same user
ALTER TABLE public.deck_likes 
ADD CONSTRAINT deck_likes_user_deck_unique UNIQUE (user_id, deck_id);