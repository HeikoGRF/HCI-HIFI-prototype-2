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

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
    loadUserVote();
  }, [flashcardId]);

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

    // Remove previous vote if exists
    if (userVote) {
      await supabase
        .from("flashcard_votes")
        .delete()
        .eq("user_id", user.id)
        .eq("flashcard_id", flashcardId);

      // Update counts
      if (userVote === "upvote") {
        await supabase
          .from("flashcards")
          .update({ upvotes: currentUpvotes - 1 })
          .eq("id", flashcardId);
        setCurrentUpvotes(currentUpvotes - 1);
      } else {
        await supabase
          .from("flashcards")
          .update({ downvotes: currentDownvotes - 1 })
          .eq("id", flashcardId);
        setCurrentDownvotes(currentDownvotes - 1);
      }
    }

    // If clicking same vote, just remove it
    if (userVote === voteType) {
      setUserVote(null);
      return;
    }

    // Add new vote
    const { error } = await supabase
      .from("flashcard_votes")
      .insert({ user_id: user.id, flashcard_id: flashcardId, vote_type: voteType });

    if (!error) {
      if (voteType === "upvote") {
        await supabase
          .from("flashcards")
          .update({ upvotes: currentUpvotes + 1 })
          .eq("id", flashcardId);
        setCurrentUpvotes(currentUpvotes + 1);
      } else {
        await supabase
          .from("flashcards")
          .update({ downvotes: currentDownvotes + 1 })
          .eq("id", flashcardId);
        setCurrentDownvotes(currentDownvotes + 1);
      }
      setUserVote(voteType);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <Button
        variant={userVote === "upvote" ? "default" : "outline"}
        size="sm"
        onClick={() => handleVote("upvote")}
      >
        <ThumbsUp className="h-4 w-4 mr-1" />
        {currentUpvotes}
      </Button>
      <Button
        variant={userVote === "downvote" ? "default" : "outline"}
        size="sm"
        onClick={() => handleVote("downvote")}
      >
        <ThumbsDown className="h-4 w-4 mr-1" />
        {currentDownvotes}
      </Button>
    </div>
  );
}
