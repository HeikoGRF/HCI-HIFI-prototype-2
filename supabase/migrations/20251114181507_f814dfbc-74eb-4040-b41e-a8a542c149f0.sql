-- Add foreign key constraints for friendships table
ALTER TABLE public.friendships
  DROP CONSTRAINT IF EXISTS friendships_requester_id_fkey,
  DROP CONSTRAINT IF EXISTS friendships_addressee_id_fkey,
  ADD CONSTRAINT friendships_requester_id_fkey 
    FOREIGN KEY (requester_id) 
    REFERENCES public.profiles(id) 
    ON DELETE CASCADE,
  ADD CONSTRAINT friendships_addressee_id_fkey 
    FOREIGN KEY (addressee_id) 
    REFERENCES public.profiles(id) 
    ON DELETE CASCADE;

-- Add foreign key constraints for user_saved_decks table
ALTER TABLE public.user_saved_decks
  DROP CONSTRAINT IF EXISTS user_saved_decks_user_id_fkey,
  DROP CONSTRAINT IF EXISTS user_saved_decks_deck_id_fkey,
  ADD CONSTRAINT user_saved_decks_user_id_fkey 
    FOREIGN KEY (user_id) 
    REFERENCES public.profiles(id) 
    ON DELETE CASCADE,
  ADD CONSTRAINT user_saved_decks_deck_id_fkey 
    FOREIGN KEY (deck_id) 
    REFERENCES public.decks(id) 
    ON DELETE CASCADE;