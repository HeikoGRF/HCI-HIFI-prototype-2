-- Create friendships table
CREATE TABLE public.friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL,
  addressee_id UUID NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(requester_id, addressee_id),
  CHECK (requester_id != addressee_id)
);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own friendships"
  ON public.friendships FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE POLICY "Users can create friendship requests"
  ON public.friendships FOR INSERT
  WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Users can update friendships they're part of"
  ON public.friendships FOR UPDATE
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE POLICY "Users can delete their own friendships"
  ON public.friendships FOR DELETE
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- Create user_saved_decks table
CREATE TABLE public.user_saved_decks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  deck_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, deck_id)
);

ALTER TABLE public.user_saved_decks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own saved decks"
  ON public.user_saved_decks FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can save decks"
  ON public.user_saved_decks FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unsave decks"
  ON public.user_saved_decks FOR DELETE
  USING (auth.uid() = user_id);

-- Create flashcard_votes table
CREATE TABLE public.flashcard_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  flashcard_id UUID NOT NULL,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('upvote', 'downvote')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, flashcard_id)
);

ALTER TABLE public.flashcard_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view all votes"
  ON public.flashcard_votes FOR SELECT
  USING (true);

CREATE POLICY "Users can create their own votes"
  ON public.flashcard_votes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own votes"
  ON public.flashcard_votes FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own votes"
  ON public.flashcard_votes FOR DELETE
  USING (auth.uid() = user_id);

-- Create flashcard_solutions table
CREATE TABLE public.flashcard_solutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flashcard_id UUID NOT NULL,
  user_id UUID NOT NULL,
  solution_text TEXT NOT NULL,
  upvotes INTEGER DEFAULT 0,
  downvotes INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.flashcard_solutions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view all solutions"
  ON public.flashcard_solutions FOR SELECT
  USING (true);

CREATE POLICY "Users can create solutions"
  ON public.flashcard_solutions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own solutions"
  ON public.flashcard_solutions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own solutions"
  ON public.flashcard_solutions FOR DELETE
  USING (auth.uid() = user_id);

-- Create solution_votes table
CREATE TABLE public.solution_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  solution_id UUID NOT NULL,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('upvote', 'downvote')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, solution_id)
);

ALTER TABLE public.solution_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view all solution votes"
  ON public.solution_votes FOR SELECT
  USING (true);

CREATE POLICY "Users can create their own solution votes"
  ON public.solution_votes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own solution votes"
  ON public.solution_votes FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own solution votes"
  ON public.solution_votes FOR DELETE
  USING (auth.uid() = user_id);

-- Create triggers for updated_at
CREATE TRIGGER update_friendships_updated_at
  BEFORE UPDATE ON public.friendships
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_flashcard_solutions_updated_at
  BEFORE UPDATE ON public.flashcard_solutions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for performance
CREATE INDEX idx_friendships_requester ON public.friendships(requester_id);
CREATE INDEX idx_friendships_addressee ON public.friendships(addressee_id);
CREATE INDEX idx_friendships_status ON public.friendships(status);
CREATE INDEX idx_user_saved_decks_user ON public.user_saved_decks(user_id);
CREATE INDEX idx_user_saved_decks_deck ON public.user_saved_decks(deck_id);
CREATE INDEX idx_flashcard_votes_flashcard ON public.flashcard_votes(flashcard_id);
CREATE INDEX idx_flashcard_votes_user ON public.flashcard_votes(user_id);
CREATE INDEX idx_flashcard_solutions_flashcard ON public.flashcard_solutions(flashcard_id);
CREATE INDEX idx_solution_votes_solution ON public.solution_votes(solution_id);
CREATE INDEX idx_solution_votes_user ON public.solution_votes(user_id);