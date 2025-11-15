-- Drop the existing restrictive policy
DROP POLICY IF EXISTS "Users can view own stats" ON user_stats;

-- Create a new policy that allows viewing own stats AND friends' stats
CREATE POLICY "Users can view own and friends stats"
ON user_stats
FOR SELECT
USING (
  auth.uid() = user_id OR 
  are_friends(auth.uid(), user_id)
);