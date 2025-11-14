import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Plus, ThumbsUp, ThumbsDown } from "lucide-react";

interface Solution {
  id: string;
  solution_text: string;
  upvotes: number;
  downvotes: number;
  user_id: string;
  profiles: { username: string };
}

interface AlternativeSolutionsProps {
  flashcardId: string;
}

export default function AlternativeSolutions({ flashcardId }: AlternativeSolutionsProps) {
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [solutions, setSolutions] = useState<Solution[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSolution, setNewSolution] = useState("");
  const [userVotes, setUserVotes] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
    loadSolutions();
  }, [flashcardId]);

  const loadSolutions = async () => {
    const { data: solutionsData } = await supabase
      .from("flashcard_solutions")
      .select("*")
      .eq("flashcard_id", flashcardId)
      .order("upvotes", { ascending: false });

    if (solutionsData) {
      // Load user profiles separately
      const solutionsWithProfiles = await Promise.all(
        solutionsData.map(async (solution) => {
          const { data: profileData } = await supabase
            .from("profiles")
            .select("username")
            .eq("id", solution.user_id)
            .single();

          return {
            ...solution,
            profiles: profileData || { username: "Unknown" }
          };
        })
      );

      setSolutions(solutionsWithProfiles);
      loadUserVotes(solutionsWithProfiles);
    }
  };

  const loadUserVotes = async (solutionsList: Solution[]) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("solution_votes")
      .select("solution_id, vote_type")
      .eq("user_id", user.id)
      .in("solution_id", solutionsList.map(s => s.id));

    if (data) {
      const votesMap = new Map(data.map(v => [v.solution_id, v.vote_type]));
      setUserVotes(votesMap);
    }
  };

  const addSolution = async () => {
    if (!user || !newSolution.trim()) return;

    const { error } = await supabase
      .from("flashcard_solutions")
      .insert({
        flashcard_id: flashcardId,
        user_id: user.id,
        solution_text: newSolution,
      });

    if (!error) {
      toast({ title: "Alternative solution added!" });
      setNewSolution("");
      setShowAddForm(false);
      loadSolutions();
    }
  };

  const voteSolution = async (solutionId: string, voteType: "upvote" | "downvote") => {
    if (!user) {
      toast({ title: "Please login to vote", variant: "destructive" });
      return;
    }

    const existingVote = userVotes.get(solutionId);
    const solution = solutions.find(s => s.id === solutionId);
    if (!solution) return;

    // Remove existing vote if same type clicked
    if (existingVote) {
      await supabase
        .from("solution_votes")
        .delete()
        .eq("user_id", user.id)
        .eq("solution_id", solutionId);

      const updateField = existingVote === "upvote" ? "upvotes" : "downvotes";
      await supabase
        .from("flashcard_solutions")
        .update({ [updateField]: solution[updateField] - 1 })
        .eq("id", solutionId);

      if (existingVote === voteType) {
        const newVotes = new Map(userVotes);
        newVotes.delete(solutionId);
        setUserVotes(newVotes);
        loadSolutions();
        return;
      }
    }

    // Add new vote
    await supabase
      .from("solution_votes")
      .insert({ user_id: user.id, solution_id: solutionId, vote_type: voteType });

    const updateField = voteType === "upvote" ? "upvotes" : "downvotes";
    await supabase
      .from("flashcard_solutions")
      .update({ [updateField]: solution[updateField] + 1 })
      .eq("id", solutionId);

    const newVotes = new Map(userVotes);
    newVotes.set(solutionId, voteType);
    setUserVotes(newVotes);
    loadSolutions();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Alternative Solutions</h3>
        {!showAddForm && (
          <Button size="sm" onClick={() => setShowAddForm(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Add Solution
          </Button>
        )}
      </div>

      {showAddForm && (
        <Card className="p-4">
          <Textarea
            placeholder="Enter alternative solution..."
            value={newSolution}
            onChange={(e) => setNewSolution(e.target.value)}
            className="mb-2"
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={addSolution}>Submit</Button>
            <Button size="sm" variant="outline" onClick={() => setShowAddForm(false)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        {solutions.map((solution) => (
          <Card key={solution.id} className="p-4">
            <p className="text-sm mb-2">{solution.solution_text}</p>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                by {solution.profiles.username}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant={userVotes.get(solution.id) === "upvote" ? "default" : "outline"}
                  size="sm"
                  onClick={() => voteSolution(solution.id, "upvote")}
                >
                  <ThumbsUp className="h-3 w-3 mr-1" />
                  {solution.upvotes}
                </Button>
                <Button
                  variant={userVotes.get(solution.id) === "downvote" ? "default" : "outline"}
                  size="sm"
                  onClick={() => voteSolution(solution.id, "downvote")}
                >
                  <ThumbsDown className="h-3 w-3 mr-1" />
                  {solution.downvotes}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
