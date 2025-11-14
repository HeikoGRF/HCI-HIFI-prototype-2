import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, BookOpen, Edit, Play, Target, TrendingUp } from "lucide-react";

interface Subtopic {
  id: string;
  name: string;
  totalCards: number;
  masteredCards: number;
  progress: number;
}

const DeckDetails = () => {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [deck, setDeck] = useState<any>(null);
  const [subtopics, setSubtopics] = useState<Subtopic[]>([]);
  const [unassignedCards, setUnassignedCards] = useState<{ total: number; mastered: number; progress: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDeckDetails();
  }, [deckId]);

  const loadDeckDetails = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      // Load deck
      const { data: deckData, error: deckError } = await supabase
        .from("decks")
        .select("*")
        .eq("id", deckId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (deckError) throw deckError;
      if (!deckData) {
        toast({
          title: "Deck not found",
          description: "This deck doesn't exist or you don't have access to it.",
          variant: "destructive",
        });
        navigate("/dashboard");
        return;
      }

      setDeck(deckData);

      // Load subtopics
      const { data: subtopicsData, error: subtopicsError } = await supabase
        .from("subtopics")
        .select("*")
        .eq("deck_id", deckId)
        .order("created_at");

      if (subtopicsError) throw subtopicsError;

      // Load all flashcards for this deck
      const { data: flashcardsData, error: flashcardsError } = await supabase
        .from("flashcards")
        .select("id, subtopic_id")
        .eq("deck_id", deckId);

      if (flashcardsError) throw flashcardsError;

      // Load all reviews for this user's flashcards in this deck
      const flashcardIds = flashcardsData?.map(f => f.id) || [];
      const { data: reviewsData } = await supabase
        .from("flashcard_reviews")
        .select("flashcard_id, repetitions, ease_factor")
        .eq("user_id", user.id)
        .in("flashcard_id", flashcardIds);

      // Calculate progress for each subtopic
      const subtopicsWithProgress = (subtopicsData || []).map(subtopic => {
        const cardsInSubtopic = flashcardsData?.filter(f => f.subtopic_id === subtopic.id) || [];
        const totalCards = cardsInSubtopic.length;
        
        // A card is "mastered" if it has been reviewed and has repetitions >= 2 and ease_factor >= 2.5
        const masteredCards = cardsInSubtopic.filter(card => {
          const review = reviewsData?.find(r => r.flashcard_id === card.id);
          return review && review.repetitions >= 2 && review.ease_factor >= 2.5;
        }).length;

        const progress = totalCards > 0 ? (masteredCards / totalCards) * 100 : 0;

        return {
          id: subtopic.id,
          name: subtopic.name,
          totalCards,
          masteredCards,
          progress: Math.round(progress),
        };
      });

      setSubtopics(subtopicsWithProgress);

      // Calculate unassigned cards progress
      const unassigned = flashcardsData?.filter(f => !f.subtopic_id) || [];
      if (unassigned.length > 0) {
        const masteredUnassigned = unassigned.filter(card => {
          const review = reviewsData?.find(r => r.flashcard_id === card.id);
          return review && review.repetitions >= 2 && review.ease_factor >= 2.5;
        }).length;

        setUnassignedCards({
          total: unassigned.length,
          mastered: masteredUnassigned,
          progress: Math.round((masteredUnassigned / unassigned.length) * 100),
        });
      }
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

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const totalCards = subtopics.reduce((sum, s) => sum + s.totalCards, 0) + (unassignedCards?.total || 0);
  const totalMastered = subtopics.reduce((sum, s) => sum + s.masteredCards, 0) + (unassignedCards?.mastered || 0);
  const overallProgress = totalCards > 0 ? Math.round((totalMastered / totalCards) * 100) : 0;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card shadow-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => navigate("/dashboard")}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate(`/deck/${deckId}/edit`)}
            className="gap-2"
          >
            <Edit className="w-4 h-4" />
            Edit Deck
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Deck Overview */}
        <Card className="shadow-elevated mb-6">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-3xl mb-2">{deck?.title}</CardTitle>
                {deck?.description && (
                  <CardDescription className="text-base">{deck.description}</CardDescription>
                )}
              </div>
              <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary">{totalCards}</div>
                <div className="text-sm text-muted-foreground">Total Cards</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-secondary">{totalMastered}</div>
                <div className="text-sm text-muted-foreground">Mastered</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{overallProgress}%</div>
                <div className="text-sm text-muted-foreground">Progress</div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Overall Progress</span>
                <span className="font-medium">{overallProgress}%</span>
              </div>
              <Progress value={overallProgress} className="h-3" />
            </div>
          </CardContent>
        </Card>

        {/* Subtopics */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-4">
            <Target className="w-5 h-5 text-primary" />
            <h2 className="text-2xl font-bold">Study Topics</h2>
          </div>

          {subtopics.length === 0 && !unassignedCards ? (
            <Card className="shadow-card">
              <CardContent className="py-12 text-center">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <BookOpen className="w-8 h-8 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-2">No content yet</h3>
                <p className="text-muted-foreground mb-4">
                  Add flashcards and organize them into subtopics to get started
                </p>
                <Button onClick={() => navigate(`/deck/${deckId}/edit`)}>
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Deck
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {subtopics.map((subtopic) => (
                <Card 
                  key={subtopic.id} 
                  className="shadow-card hover:shadow-elevated transition-shadow cursor-pointer group"
                  onClick={() => navigate(`/study/${deckId}/${subtopic.id}`)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold mb-1 group-hover:text-primary transition-colors">
                          {subtopic.name}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {subtopic.masteredCards} of {subtopic.totalCards} cards mastered
                        </p>
                      </div>
                      <Button 
                        size="sm" 
                        className="gap-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/study/${deckId}/${subtopic.id}`);
                        }}
                      >
                        <Play className="w-4 h-4" />
                        Study
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <TrendingUp className="w-4 h-4" />
                          Progress
                        </span>
                        <span className="font-medium">{subtopic.progress}%</span>
                      </div>
                      <Progress value={subtopic.progress} className="h-2" />
                    </div>
                  </CardContent>
                </Card>
              ))}

              {unassignedCards && (
                <Card 
                  className="shadow-card hover:shadow-elevated transition-shadow cursor-pointer group border-dashed"
                  onClick={() => navigate(`/study/${deckId}/unassigned`)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold mb-1 group-hover:text-primary transition-colors">
                          Unassigned Cards
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {unassignedCards.mastered} of {unassignedCards.total} cards mastered
                        </p>
                      </div>
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="gap-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/study/${deckId}/unassigned`);
                        }}
                      >
                        <Play className="w-4 h-4" />
                        Study
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <TrendingUp className="w-4 h-4" />
                          Progress
                        </span>
                        <span className="font-medium">{unassignedCards.progress}%</span>
                      </div>
                      <Progress value={unassignedCards.progress} className="h-2" />
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default DeckDetails;
