import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Star } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface FlashcardRatingProps {
  flashcardId: string;
  upvotes: number;
  downvotes: number;
}

export default function FlashcardRating({ flashcardId, upvotes, downvotes }: FlashcardRatingProps) {
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [userRating, setUserRating] = useState<number>(0); // 0 = no rating, 1-5 stars
  const [currentUpvotes, setCurrentUpvotes] = useState(upvotes);
  const [currentDownvotes, setCurrentDownvotes] = useState(downvotes);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [averageRating, setAverageRating] = useState<number | null>(null);
  const [totalVotes, setTotalVotes] = useState<number>(0);

  const netScore = currentUpvotes - currentDownvotes;

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
    loadUserVote();
    loadAverageRating();

    // Subscribe to real-time vote changes for this flashcard
    const channel = supabase
      .channel(`flashcard-ratings-${flashcardId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'flashcard_votes',
          filter: `flashcard_id=eq.${flashcardId}`
        },
        async (payload) => {
          const { data: { user: currentUser } } = await supabase.auth.getUser();

          if (payload.eventType === 'INSERT') {
            const newVote = payload.new as { flashcard_id: string; user_id: string; vote_type: string; rating?: number };
            if (currentUser && newVote.user_id === currentUser.id) {
              if (newVote.rating) setUserRating(newVote.rating);
              else {
                if (newVote.vote_type === 'upvote') setUserRating(5);
                if (newVote.vote_type === 'downvote') setUserRating(1);
              }
            }
          } else if (payload.eventType === 'DELETE') {
            const deletedVote = payload.old as { flashcard_id: string; user_id: string; vote_type: string };
            if (currentUser && deletedVote.user_id === currentUser.id) {
              setUserRating(0);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedVote = payload.new as { flashcard_id: string; user_id: string; vote_type: string; rating?: number };
            if (currentUser && updatedVote.user_id === currentUser.id) {
              if (updatedVote.rating) setUserRating(updatedVote.rating);
              else {
                if (updatedVote.vote_type === 'upvote') setUserRating(5);
                if (updatedVote.vote_type === 'downvote') setUserRating(1);
              }
            }
          }
          // Reload average on any change
          loadAverageRating();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [flashcardId]);

  useEffect(() => {
    setCurrentUpvotes(upvotes);
    setCurrentDownvotes(downvotes);
  }, [upvotes, downvotes]);

  const loadUserVote = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("flashcard_votes")
      .select("vote_type, rating")
      .eq("user_id", user.id)
      .eq("flashcard_id", flashcardId)
      .maybeSingle();

    if (data) {
      if (data.rating) {
        setUserRating(data.rating);
      } else {
        // Fallback for legacy votes
        if (data.vote_type === 'upvote') setUserRating(5);
        else if (data.vote_type === 'downvote') setUserRating(1);
      }
    } else {
      setUserRating(0);
    }
  };

  const loadAverageRating = async () => {
    const { data } = await supabase
      .from("flashcard_votes")
      .select("rating")
      .eq("flashcard_id", flashcardId);

    if (data && data.length > 0) {
      const validRatings = data.filter(v => v.rating !== null).map(v => v.rating);
      if (validRatings.length > 0) {
        const sum = validRatings.reduce((a, b) => a + b, 0);
        setAverageRating(sum / validRatings.length);
        setTotalVotes(validRatings.length);
      } else {
        setAverageRating(null);
        setTotalVotes(0);
      }
    } else {
      setAverageRating(null);
      setTotalVotes(0);
    }
  };

  const handleRate = async (rating: number) => {
    if (!user) {
      toast({ title: "Please login to rate", variant: "destructive" });
      return;
    }

    // Optimistic update
    setUserRating(rating);

    try {
      // Logic to map 5-star rating to upvote/downvote
      // 1-2 stars = downvote
      // 3 stars = neutral (delete vote)
      // 4-5 stars = upvote

      let voteType: "upvote" | "downvote" | null = null;
      if (rating >= 4) voteType = "upvote";
      else if (rating <= 2) voteType = "downvote";

      // First delete any existing vote
      await supabase
        .from("flashcard_votes")
        .delete()
        .eq("user_id", user.id)
        .eq("flashcard_id", flashcardId);

      // If it maps to a vote, insert it
      if (voteType) {
        await supabase
          .from("flashcard_votes")
          .insert({
            user_id: user.id,
            flashcard_id: flashcardId,
            vote_type: voteType,
            rating: rating
          });
      }

    } catch (error: any) {
      toast({
        title: "Error rating",
        description: error.message,
        variant: "destructive",
      });
      // Revert on error
      loadUserVote();
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => handleRate(star)}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(0)}
            className="focus:outline-none transition-transform hover:scale-110"
          >
            <Star
              className={cn(
                "w-6 h-6 transition-colors",
                (hoverRating ? star <= hoverRating : star <= userRating)
                  ? "fill-yellow-400 text-yellow-400"
                  : "text-muted-foreground"
              )}
            />
          </button>
        ))}
      </div>
      <div className="flex flex-col items-center">
        {averageRating !== null ? (
          <span className="text-sm font-medium text-primary">
            {averageRating.toFixed(1)} / 5
            <span className="text-xs text-muted-foreground ml-1">({totalVotes} votes)</span>
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">No ratings yet</span>
        )}
      </div>
    </div>
  );
}
