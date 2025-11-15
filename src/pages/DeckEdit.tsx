import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Trash2, Save, Sparkles, Loader2, FolderOpen } from "lucide-react";
import AIFlashcardGenerator from "@/components/AIFlashcardGenerator";

interface Subtopic {
  id?: string;
  name: string;
  isNew?: boolean;
}

interface Flashcard {
  id?: string;
  question: string;
  answer: string;
  subtopic_id?: string | null;
  isNew?: boolean;
}

const DeckEdit = () => {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [deck, setDeck] = useState<any>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [subtopics, setSubtopics] = useState<Subtopic[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [improvingCardId, setImprovingCardId] = useState<string | null>(null);
  const [selectedSubtopic, setSelectedSubtopic] = useState<string | null>(null);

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
        .single();

      if (deckError) throw deckError;

      // Check if user owns the deck or if it's a saved public deck
      const isOwner = deckData.user_id === user.id;
      const { data: savedDeck } = await supabase
        .from("user_saved_decks")
        .select("id")
        .eq("user_id", user.id)
        .eq("deck_id", deckId)
        .maybeSingle();

      const canEdit = isOwner || (deckData.is_public && savedDeck);

      if (!canEdit) {
        toast({
          title: "Access denied",
          description: "You don't have permission to edit this deck.",
          variant: "destructive",
        });
        navigate("/dashboard");
        return;
      }

      setDeck(deckData);
      setTitle(deckData.title);
      setDescription(deckData.description || "");
      setSubject(deckData.subject || "");
      setSchoolName(deckData.school_name || "");

      // Load subtopics
      const { data: subtopicsData, error: subtopicsError } = await supabase
        .from("subtopics")
        .select("*")
        .eq("deck_id", deckId)
        .order("created_at");

      if (subtopicsError) throw subtopicsError;
      setSubtopics(subtopicsData || []);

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
    if (!title.trim() || !subject.trim() || !schoolName.trim()) {
      toast({
        title: "Required fields missing",
        description: "Please enter a title, subject, and university/school.",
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
          subject: subject.trim(),
          school_name: schoolName.trim(),
        })
        .eq("id", deckId);

      if (deckError) throw deckError;

      // Handle subtopics
      for (const subtopic of subtopics) {
        if (subtopic.isNew) {
          const { error } = await supabase
            .from("subtopics")
            .insert({
              deck_id: deckId,
              name: subtopic.name.trim(),
            });
          if (error) throw error;
        } else if (subtopic.id) {
          const { error } = await supabase
            .from("subtopics")
            .update({ name: subtopic.name.trim() })
            .eq("id", subtopic.id);
          if (error) throw error;
        }
      }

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
              subtopic_id: card.subtopic_id || null,
            });
          if (error) throw error;
        } else {
          // Update existing card
          const { error } = await supabase
            .from("flashcards")
            .update({
              question: card.question.trim(),
              answer: card.answer.trim(),
              subtopic_id: card.subtopic_id || null,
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

  const addSubtopic = () => {
    setSubtopics([...subtopics, { name: "", isNew: true }]);
  };

  const removeSubtopic = async (index: number) => {
    const subtopic = subtopics[index];
    if (subtopic.id) {
      try {
        const { error } = await supabase
          .from("subtopics")
          .delete()
          .eq("id", subtopic.id);
        
        if (error) throw error;
        
        toast({
          title: "Subtopic deleted",
          description: "The subtopic has been removed.",
        });
      } catch (error: any) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
        return;
      }
    }
    setSubtopics(subtopics.filter((_, i) => i !== index));
  };

  const updateSubtopic = (index: number, name: string) => {
    const newSubtopics = [...subtopics];
    newSubtopics[index].name = name;
    setSubtopics(newSubtopics);
  };

  const addFlashcard = () => {
    setFlashcards([...flashcards, { 
      question: "", 
      answer: "", 
      subtopic_id: selectedSubtopic,
      isNew: true 
    }]);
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

  const updateFlashcard = (index: number, field: 'question' | 'answer' | 'subtopic_id', value: string) => {
    const updated = [...flashcards];
    if (field === 'subtopic_id') {
      updated[index][field] = value || null;
    } else {
      updated[index][field] = value;
    }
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
      subtopic_id: selectedSubtopic,
      isNew: true
    }));
    setFlashcards([...flashcards, ...newCards]);
  };

  const filteredFlashcards = selectedSubtopic
    ? flashcards.filter(card => card.subtopic_id === selectedSubtopic)
    : flashcards.filter(card => !card.subtopic_id);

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
              <label className="text-sm font-medium mb-2 block">Deck Title *</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter deck title"
                required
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

            <div>
              <label className="text-sm font-medium mb-2 block">Subject *</label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Spanish, Biology, Math"
                required
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">University/School *</label>
              <Input
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="e.g., Harvard University, MIT, Stanford"
                required
              />
            </div>
          </CardContent>
        </Card>

        <AIFlashcardGenerator
          onFlashcardsGenerated={addGeneratedFlashcards}
          subject={deck?.subject}
        />

        {/* Subtopics Management */}
        <Card className="shadow-elevated mt-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Subtopics ({subtopics.length})</span>
              <Button onClick={addSubtopic} size="sm" variant="outline">
                <Plus className="w-4 h-4 mr-2" />
                Add Subtopic
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {subtopics.map((subtopic, index) => (
              <div key={subtopic.id || index} className="flex gap-2">
                <Input
                  value={subtopic.name}
                  onChange={(e) => updateSubtopic(index, e.target.value)}
                  placeholder="Enter subtopic name (e.g., Chapter 1: Introduction)"
                  className="flex-1"
                />
                <Button
                  onClick={() => removeSubtopic(index)}
                  variant="ghost"
                  size="icon"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            {subtopics.length === 0 && (
              <div className="text-center py-4 text-muted-foreground text-sm">
                No subtopics yet. Add subtopics to organize your flashcards by topic.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Flashcard Filter by Subtopic */}
        {subtopics.length > 0 && (
          <Card className="shadow-elevated mt-6">
            <CardContent className="pt-6">
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => setSelectedSubtopic(null)}
                  variant={selectedSubtopic === null ? "default" : "outline"}
                  size="sm"
                >
                  Unassigned ({flashcards.filter(c => !c.subtopic_id).length})
                </Button>
                {subtopics.map((subtopic) => (
                  <Button
                    key={subtopic.id || subtopic.name}
                    onClick={() => setSelectedSubtopic(subtopic.id || null)}
                    variant={selectedSubtopic === subtopic.id ? "default" : "outline"}
                    size="sm"
                  >
                    {subtopic.name} ({flashcards.filter(c => c.subtopic_id === subtopic.id).length})
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="shadow-elevated mt-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Flashcards ({filteredFlashcards.length}{selectedSubtopic || subtopics.length > 0 ? ` in ${selectedSubtopic ? subtopics.find(s => s.id === selectedSubtopic)?.name : 'Unassigned'}` : ''})</span>
              <Button onClick={addFlashcard} size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add Card
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {filteredFlashcards.map((card, index) => {
              const globalIndex = flashcards.findIndex(c => c === card);
              return (
                <Card key={card.id || globalIndex} className="p-4">
                  <div className="space-y-3">
                    {subtopics.length > 0 && (
                      <div>
                        <label className="text-sm font-medium mb-1 block">Subtopic</label>
                        <select
                          value={card.subtopic_id || ""}
                          onChange={(e) => updateFlashcard(globalIndex, 'subtopic_id', e.target.value)}
                          className="w-full px-3 py-2 border rounded-md bg-background"
                        >
                          <option value="">Unassigned</option>
                          {subtopics.map((subtopic) => (
                            <option key={subtopic.id || subtopic.name} value={subtopic.id || ""}>
                              {subtopic.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="text-sm font-medium mb-1 block">Question</label>
                      <Textarea
                        value={card.question}
                        onChange={(e) => updateFlashcard(globalIndex, 'question', e.target.value)}
                        placeholder="Enter question"
                        rows={2}
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-1 block">Answer</label>
                      <Textarea
                        value={card.answer}
                        onChange={(e) => updateFlashcard(globalIndex, 'answer', e.target.value)}
                        placeholder="Enter answer"
                        rows={2}
                      />
                    </div>

                    <div className="flex gap-2">
                      <Button
                        onClick={() => improveFlashcard(globalIndex)}
                        disabled={improvingCardId === (card.id || `temp-${globalIndex}`) || !card.question || !card.answer}
                        variant="outline"
                        size="sm"
                      >
                        {improvingCardId === (card.id || `temp-${globalIndex}`) ? (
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
                        onClick={() => removeFlashcard(globalIndex)}
                        variant="destructive"
                        size="sm"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}

            {filteredFlashcards.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No flashcards in this {selectedSubtopic || subtopics.length > 0 ? 'category' : 'deck'}. Add some or generate them with AI!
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
