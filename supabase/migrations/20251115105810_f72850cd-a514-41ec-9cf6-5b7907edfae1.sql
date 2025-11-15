-- Create a helper function to check if two users are friends
CREATE OR REPLACE FUNCTION public.are_friends(user_id_1 uuid, user_id_2 uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.friendships
    WHERE status = 'accepted'
      AND (
        (requester_id = user_id_1 AND addressee_id = user_id_2)
        OR (requester_id = user_id_2 AND addressee_id = user_id_1)
      )
  );
$$;

-- Update the flashcard_reviews policy to allow viewing friends' reviews
DROP POLICY IF EXISTS "Users can view own reviews" ON public.flashcard_reviews;

CREATE POLICY "Users can view own and friends reviews"
ON public.flashcard_reviews
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id 
  OR public.are_friends(auth.uid(), user_id)
);