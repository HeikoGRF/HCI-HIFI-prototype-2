import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Loader2 } from "lucide-react";

interface QuickAddFlashcardProps {
  deckId: string;
  subtopics: Array<{ id: string; name: string }>;
  onAdded?: () => void;
}

export default function QuickAddFlashcard({ deckId, subtopics, onAdded }: QuickAddFlashcardProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [subtopicId, setSubtopicId] = useState<string>("");
  const [isAdding, setIsAdding] = useState(false);

  const handleAdd = async () => {
    if (!question.trim() || !answer.trim()) {
      toast({
        title: "Missing information",
        description: "Please provide both question and answer.",
        variant: "destructive",
      });
      return;
    }

    setIsAdding(true);
    try {
      const { error } = await supabase.from("flashcards").insert({
        deck_id: deckId,
        question: question.trim(),
        answer: answer.trim(),
        subtopic_id: subtopicId || null,
      });

      if (error) throw error;

      toast({
        title: "Flashcard added!",
        description: "Your flashcard has been successfully created.",
      });

      // Reset form
      setQuestion("");
      setAnswer("");
      setSubtopicId("");
      setOpen(false);

      // Notify parent
      if (onAdded) onAdded();
    } catch (error: any) {
      toast({
        title: "Error adding flashcard",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Add Flashcard
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Flashcard</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Question</label>
            <Textarea
              placeholder="Enter the question..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Answer</label>
            <Textarea
              placeholder="Enter the answer..."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={3}
            />
          </div>

          {subtopics.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Subtopic (Optional)</label>
              <Select value={subtopicId} onValueChange={setSubtopicId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a subtopic or leave unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Unassigned</SelectItem>
                  {subtopics.map((subtopic) => (
                    <SelectItem key={subtopic.id} value={subtopic.id}>
                      {subtopic.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex gap-2 justify-end pt-4">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isAdding}>
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={isAdding}>
              {isAdding ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Flashcard
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
