import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface FlashcardVotingProps {
  flashcardId: string;
  upvotes: number;
  downvotes: number;
}

export default function FlashcardVoting({ flashcardId, upvotes, downvotes }: FlashcardVotingProps) {
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [userVote, setUserVote] = useState<"upvote" | "downvote" | null>(null);
  const [currentUpvotes, setCurrentUpvotes] = useState(upvotes);
  const [currentDownvotes, setCurrentDownvotes] = useState(downvotes);

  const netScore = currentUpvotes - currentDownvotes;

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
    loadUserVote();

    // Subscribe to real-time vote changes for this flashcard
    const channel = supabase
      .channel(`flashcard-votes-${flashcardId}`)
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
            const newVote = payload.new as { flashcard_id: string; user_id: string; vote_type: string };
            if (newVote.vote_type === 'upvote') {
              setCurrentUpvotes((prev) => prev + 1);
            } else {
              setCurrentDownvotes((prev) => prev + 1);
            }
            if (currentUser && newVote.user_id === currentUser.id) {
              setUserVote(newVote.vote_type as "upvote" | "downvote");
            }
          } else if (payload.eventType === 'DELETE') {
            const deletedVote = payload.old as { flashcard_id: string; user_id: string; vote_type: string };
            if (deletedVote.vote_type === 'upvote') {
              setCurrentUpvotes((prev) => Math.max(prev - 1, 0));
            } else {
              setCurrentDownvotes((prev) => Math.max(prev - 1, 0));
            }
            if (currentUser && deletedVote.user_id === currentUser.id) {
              setUserVote(null);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedVote = payload.new as { flashcard_id: string; user_id: string; vote_type: string };
            const oldVote = payload.old as { flashcard_id: string; user_id: string; vote_type: string };
            
            if (oldVote.vote_type === 'upvote') {
              setCurrentUpvotes((prev) => Math.max(prev - 1, 0));
            } else {
              setCurrentDownvotes((prev) => Math.max(prev - 1, 0));
            }
            
            if (updatedVote.vote_type === 'upvote') {
              setCurrentUpvotes((prev) => prev + 1);
            } else {
              setCurrentDownvotes((prev) => prev + 1);
            }
            
            if (currentUser && updatedVote.user_id === currentUser.id) {
              setUserVote(updatedVote.vote_type as "upvote" | "downvote");
            }
          }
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
      .select("vote_type")
      .eq("user_id", user.id)
      .eq("flashcard_id", flashcardId)
      .maybeSingle();

    if (data) {
      setUserVote(data.vote_type as "upvote" | "downvote");
    } else {
      setUserVote(null);
    }
  };

  const handleVote = async (voteType: "upvote" | "downvote") => {
    if (!user) {
      toast({ title: "Please login to vote", variant: "destructive" });
      return;
    }

    try {
      // Remove previous vote if exists
      if (userVote) {
        await supabase
          .from("flashcard_votes")
          .delete()
          .eq("user_id", user.id)
          .eq("flashcard_id", flashcardId);

        // Update flashcard counts
        if (userVote === "upvote") {
          await supabase
            .from("flashcards")
            .update({ upvotes: Math.max((currentUpvotes || 0) - 1, 0) })
            .eq("id", flashcardId);
        } else {
          await supabase
            .from("flashcards")
            .update({ downvotes: Math.max((currentDownvotes || 0) - 1, 0) })
            .eq("id", flashcardId);
        }

        // If clicking same vote, just remove it
        if (userVote === voteType) {
          return;
        }
      }

      // Add new vote
      await supabase
        .from("flashcard_votes")
        .insert({ user_id: user.id, flashcard_id: flashcardId, vote_type: voteType });

      // Update flashcard counts
      if (voteType === "upvote") {
        await supabase
          .from("flashcards")
          .update({ upvotes: (currentUpvotes || 0) + 1 })
          .eq("id", flashcardId);
      } else {
        await supabase
          .from("flashcards")
          .update({ downvotes: (currentDownvotes || 0) + 1 })
          .eq("id", flashcardId);
      }
    } catch (error: any) {
      toast({
        title: "Error voting",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex items-center gap-3">
      <Button
        variant={userVote === "upvote" ? "default" : "outline"}
        size="sm"
        onClick={() => handleVote("upvote")}
        className="gap-1"
      >
        <ThumbsUp className="h-4 w-4" />
      </Button>
      
      <div className="flex items-center gap-1 min-w-[3rem] justify-center">
        <span className={`text-lg font-semibold ${netScore > 0 ? 'text-success' : netScore < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
          {netScore > 0 ? '+' : ''}{netScore}
        </span>
      </div>

      <Button
        variant={userVote === "downvote" ? "default" : "outline"}
        size="sm"
        onClick={() => handleVote("downvote")}
        className="gap-1"
      >
        <ThumbsDown className="h-4 w-4" />
      </Button>
    </div>
  );
}
