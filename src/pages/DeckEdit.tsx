import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Trash2, Save, Sparkles, Loader2 } from "lucide-react";
import AIFlashcardGenerator from "@/components/AIFlashcardGenerator";

interface Flashcard {
  id?: string;
  question: string;
  answer: string;
  isNew?: boolean;
}

const DeckEdit = () => {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [deck, setDeck] = useState<any>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [improvingCardId, setImprovingCardId] = useState<string | null>(null);

  useEffect(() => {
    loadDeck();
  }, [deckId]);

  const loadDeck = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      const { data: deckData, error: deckError } = await supabase
        .from("decks")
        .select("*")
        .eq("id", deckId)
        .eq("user_id", user.id)
        .single();

      if (deckError) throw deckError;

      setDeck(deckData);
      setTitle(deckData.title);
      setDescription(deckData.description || "");

      const { data: cardsData, error: cardsError } = await supabase
        .from("flashcards")
        .select("*")
        .eq("deck_id", deckId);

      if (cardsError) throw cardsError;

      setFlashcards(cardsData || []);
    } catch (error: any) {
      toast({
        title: "Error loading deck",
        description: error.message,
        variant: "destructive",
      });
      navigate("/dashboard");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast({
        title: "Title required",
        description: "Please enter a deck title.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      // Update deck
      const { error: deckError } = await supabase
        .from("decks")
        .update({
          title: title.trim(),
          description: description.trim(),
        })
        .eq("id", deckId);

      if (deckError) throw deckError;

      // Handle flashcards
      for (const card of flashcards) {
        if (card.isNew) {
          // Insert new card
          const { error } = await supabase
            .from("flashcards")
            .insert({
              deck_id: deckId,
              question: card.question.trim(),
              answer: card.answer.trim(),
            });
          if (error) throw error;
        } else {
          // Update existing card
          const { error } = await supabase
            .from("flashcards")
            .update({
              question: card.question.trim(),
              answer: card.answer.trim(),
            })
            .eq("id", card.id);
          if (error) throw error;
        }
      }

      toast({
        title: "Deck saved",
        description: "Your changes have been saved successfully.",
      });

      navigate("/dashboard");
    } catch (error: any) {
      toast({
        title: "Error saving deck",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const addFlashcard = () => {
    setFlashcards([...flashcards, { question: "", answer: "", isNew: true }]);
  };

  const removeFlashcard = async (index: number) => {
    const card = flashcards[index];
    
    if (!card.isNew && card.id) {
      try {
        const { error } = await supabase
          .from("flashcards")
          .delete()
          .eq("id", card.id);

        if (error) throw error;

        toast({
          title: "Card deleted",
          description: "Flashcard removed successfully.",
        });
      } catch (error: any) {
        toast({
          title: "Error deleting card",
          description: error.message,
          variant: "destructive",
        });
        return;
      }
    }

    setFlashcards(flashcards.filter((_, i) => i !== index));
  };

  const updateFlashcard = (index: number, field: 'question' | 'answer', value: string) => {
    const updated = [...flashcards];
    updated[index][field] = value;
    setFlashcards(updated);
  };

  const improveFlashcard = async (index: number) => {
    const card = flashcards[index];
    const cardId = card.id || `temp-${index}`;
    setImprovingCardId(cardId);

    try {
      const { data, error } = await supabase.functions.invoke('improve-flashcard', {
        body: {
          question: card.question,
          answer: card.answer
        }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      const updated = [...flashcards];
      updated[index].question = data.question;
      updated[index].answer = data.answer;
      setFlashcards(updated);

      toast({
        title: "Card improved",
        description: "AI has enhanced this flashcard for better learning.",
      });
    } catch (error: any) {
      toast({
        title: "Failed to improve",
        description: error.message || "Could not improve flashcard.",
        variant: "destructive",
      });
    } finally {
      setImprovingCardId(null);
    }
  };

  const addGeneratedFlashcards = (generated: Array<{ question: string; answer: string }>) => {
    const newCards = generated.map(card => ({
      ...card,
      isNew: true
    }));
    setFlashcards([...flashcards, ...newCards]);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Button
          variant="ghost"
          onClick={() => navigate("/dashboard")}
          className="mb-6"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>

        <Card className="shadow-elevated mb-6">
          <CardHeader>
            <CardTitle>Edit Deck</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Deck Title</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter deck title"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Description (Optional)</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a description for this deck"
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        <AIFlashcardGenerator
          onFlashcardsGenerated={addGeneratedFlashcards}
          subject={deck?.subject}
        />

        <Card className="shadow-elevated mt-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Flashcards ({flashcards.length})</span>
              <Button onClick={addFlashcard} size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add Card
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {flashcards.map((card, index) => (
              <Card key={card.id || index} className="p-4">
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Question</label>
                    <Textarea
                      value={card.question}
                      onChange={(e) => updateFlashcard(index, 'question', e.target.value)}
                      placeholder="Enter question"
                      rows={2}
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-1 block">Answer</label>
                    <Textarea
                      value={card.answer}
                      onChange={(e) => updateFlashcard(index, 'answer', e.target.value)}
                      placeholder="Enter answer"
                      rows={2}
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => improveFlashcard(index)}
                      disabled={improvingCardId === (card.id || `temp-${index}`) || !card.question || !card.answer}
                      variant="outline"
                      size="sm"
                    >
                      {improvingCardId === (card.id || `temp-${index}`) ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Improving...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 mr-2" />
                          Improve with AI
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={() => removeFlashcard(index)}
                      variant="destructive"
                      size="sm"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            {flashcards.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No flashcards yet. Add some or generate them with AI!
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex gap-4 mt-6">
          <Button
            onClick={handleSave}
            disabled={isSaving || !title.trim()}
            className="flex-1"
            size="lg"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-5 h-5 mr-2" />
                Save Changes
              </>
            )}
          </Button>
          <Button
            onClick={() => navigate("/dashboard")}
            variant="outline"
            size="lg"
          >
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
};

export default DeckEdit;
