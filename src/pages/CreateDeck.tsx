import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X, Globe, Lock } from "lucide-react";
import AIFlashcardGenerator from "@/components/AIFlashcardGenerator";
import { cn } from "@/lib/utils";

interface Flashcard {
  question: string;
  answer: string;
}

const CreateDeck = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([
    { question: "", answer: "" }
  ]);

  const addFlashcard = () => {
    setFlashcards([...flashcards, { question: "", answer: "" }]);
  };

  const addGeneratedFlashcards = (generated: Array<{ question: string; answer: string }>) => {
    setFlashcards([...flashcards.filter(f => f.question || f.answer), ...generated]);
  };

  const removeFlashcard = (index: number) => {
    if (flashcards.length > 1) {
      setFlashcards(flashcards.filter((_, i) => i !== index));
    }
  };

  const updateFlashcard = (index: number, field: 'question' | 'answer', value: string) => {
    const updated = [...flashcards];
    updated[index][field] = value;
    setFlashcards(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Create deck
      const { data: deck, error: deckError } = await supabase
        .from("decks")
        .insert({
          user_id: user.id,
          title,
          description,
          subject,
          school_name: schoolName,
          is_public: isPublic
        })
        .select()
        .single();

      if (deckError) throw deckError;

      // Create flashcards
      const validFlashcards = flashcards.filter(
        card => card.question.trim() && card.answer.trim()
      );

      if (validFlashcards.length > 0) {
        const { error: cardsError } = await supabase
          .from("flashcards")
          .insert(
            validFlashcards.map(card => ({
              deck_id: deck.id,
              question: card.question,
              answer: card.answer
            }))
          );

        if (cardsError) throw cardsError;
      }

      toast({
        title: "Deck created!",
        description: `${title} with ${validFlashcards.length} cards is ready to study.`,
      });

      navigate(`/deck/${deck.id}`);
    } catch (error: any) {
      toast({
        title: "Error creating deck",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-card">
        <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/dashboard")}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Dashboard</span>
            <span className="sm:hidden">Back</span>
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-8 max-w-3xl">
        <Card className="shadow-elevated">
          <CardHeader className="px-4 sm:px-6 py-4 sm:py-6">
            <CardTitle className="text-2xl sm:text-3xl">Create New Deck</CardTitle>
            <CardDescription className="text-sm sm:text-base">
              Build a collection of flashcards to master your subject
            </CardDescription>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6">
            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
              {/* Deck Information */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Deck Title *</Label>
                  <Input
                    id="title"
                    placeholder="e.g., Spanish Vocabulary Chapter 3"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    placeholder="What will you learn from this deck?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="subject">Subject *</Label>
                  <Input
                    id="subject"
                    placeholder="e.g., Spanish, Biology, Math"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="schoolName">University/School *</Label>
                  <Input
                    id="schoolName"
                    placeholder="e.g., Harvard University, MIT, Stanford"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-4">
                    <div
                      className={cn(
                        "cursor-pointer rounded-lg border-2 p-4 hover:bg-accent/5 transition-all",
                        !isPublic ? "border-primary bg-primary/5" : "border-muted"
                      )}
                      onClick={() => setIsPublic(false)}
                    >
                      <div className="flex flex-col items-center gap-2 text-center">
                        <Lock className={cn("w-8 h-8", !isPublic ? "text-primary" : "text-muted-foreground")} />
                        <div className="font-semibold">Private Deck</div>
                        <div className="text-xs text-muted-foreground">Only you can see and study this deck</div>
                      </div>
                    </div>
                    <div
                      className={cn(
                        "cursor-pointer rounded-lg border-2 p-4 hover:bg-accent/5 transition-all",
                        isPublic ? "border-primary bg-primary/5" : "border-muted"
                      )}
                      onClick={() => setIsPublic(true)}
                    >
                      <div className="flex flex-col items-center gap-2 text-center">
                        <Globe className={cn("w-8 h-8", isPublic ? "text-primary" : "text-muted-foreground")} />
                        <div className="font-semibold">Public Deck</div>
                        <div className="text-xs text-muted-foreground">Share with the community and friends</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Generator */}
              <AIFlashcardGenerator
                onFlashcardsGenerated={addGeneratedFlashcards}
                subject={subject}
              />

              {/* Flashcards */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-lg">Flashcards</Label>
                  <Button type="button" onClick={addFlashcard} size="sm" variant="outline">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Card
                  </Button>
                </div>

                <div className="space-y-4">
                  {flashcards.map((card, index) => (
                    <Card key={index} className="border-l-4 border-l-primary">
                      <CardContent className="pt-6 space-y-4">
                        <div className="flex items-start justify-between">
                          <span className="text-sm font-medium text-muted-foreground">
                            Card {index + 1}
                          </span>
                          {flashcards.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeFlashcard(index)}
                              className="h-8 w-8"
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label>Question</Label>
                          <Textarea
                            placeholder="Enter your question..."
                            value={card.question}
                            onChange={(e) => updateFlashcard(index, 'question', e.target.value)}
                            rows={2}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>Answer</Label>
                          <Textarea
                            placeholder="Enter the answer..."
                            value={card.answer}
                            onChange={(e) => updateFlashcard(index, 'answer', e.target.value)}
                            rows={2}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              <div className="flex gap-4">
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? "Creating..." : "Create Deck"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/dashboard")}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CreateDeck;