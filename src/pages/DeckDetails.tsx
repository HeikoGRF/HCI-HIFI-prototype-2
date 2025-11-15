import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, BookOpen, Edit, Play, Target, TrendingUp, Calendar, Clock, Settings, Plus, Check, Heart } from "lucide-react";
import { StudyPlanDialog } from "@/components/StudyPlanDialog";
import { calculateStudyPlanRecommendation } from "@/utils/studyPlanCalculator";
import DeckRoadmap from "@/components/DeckRoadmap";
import QuickAddFlashcard from "@/components/QuickAddFlashcard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
  const [studyPlan, setStudyPlan] = useState<any>(null);
  const [planRecommendation, setPlanRecommendation] = useState<any>(null);
  const [showPlanDialog, setShowPlanDialog] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [pomodoroWorkMinutes, setPomodoroWorkMinutes] = useState<number>(() => {
    const saved = localStorage.getItem(`pomodoro_work_${deckId}`);
    return saved ? parseInt(saved) : 25;
  });

  useEffect(() => {
    loadDeckDetails();
    loadStudyPlan();

    // Reload when page becomes visible (user returns from study session)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadDeckDetails();
        loadStudyPlan();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Set up real-time subscription for progress updates
    const channel = supabase
      .channel('deck-details-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'flashcard_reviews'
        },
        () => {
          // Reload deck details when any review changes
          loadDeckDetails();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deck_likes',
          filter: `deck_id=eq.${deckId}`
        },
        async (payload) => {
          const { data: { user: currentUser } } = await supabase.auth.getUser();
          
          if (payload.eventType === 'INSERT') {
            const newLike = payload.new as { deck_id: string; user_id: string };
            setLikesCount((prev) => prev + 1);
            if (currentUser && newLike.user_id === currentUser.id) {
              setIsLiked(true);
            }
          } else if (payload.eventType === 'DELETE') {
            const deletedLike = payload.old as { deck_id: string; user_id: string };
            setLikesCount((prev) => Math.max(prev - 1, 0));
            if (currentUser && deletedLike.user_id === currentUser.id) {
              setIsLiked(false);
            }
          }
        }
      )
      .subscribe();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      supabase.removeChannel(channel);
    };
  }, [deckId]);

  useEffect(() => {
    if (studyPlan) {
      loadPlanRecommendation();
    }
  }, [studyPlan]);

  const loadDeckDetails = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      // Load deck (own or public/saved)
      const { data: deckData, error: deckError } = await supabase
        .from("decks")
        .select("*")
        .eq("id", deckId)
        .or(`user_id.eq.${user.id},is_public.eq.true`)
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
      setLikesCount(deckData.likes_count || 0);

      // Check if user can edit (owns it or has saved the public deck)
      const isOwner = deckData.user_id === user.id;
      const { data: savedDeck } = await supabase
        .from("user_saved_decks")
        .select("id")
        .eq("user_id", user.id)
        .eq("deck_id", deckId)
        .maybeSingle();

      setIsSaved(!!savedDeck);
      setCanEdit(isOwner || !!savedDeck);

      // Check if user has liked this deck
      const { data: likeData } = await supabase
        .from("deck_likes")
        .select("id")
        .eq("user_id", user.id)
        .eq("deck_id", deckId)
        .maybeSingle();

      setIsLiked(!!likeData);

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

  const loadStudyPlan = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("study_plans")
        .select("*")
        .eq("user_id", user.id)
        .eq("deck_id", deckId)
        .maybeSingle();

      if (error) throw error;
      setStudyPlan(data);
    } catch (error) {
      console.error("Error loading study plan:", error);
    }
  };

  const loadPlanRecommendation = async () => {
    if (!studyPlan) return;
    
    try {
      const recommendation = await calculateStudyPlanRecommendation(
        deckId!,
        studyPlan.goal_date,
        studyPlan.target_mastery_percentage
      );
      setPlanRecommendation(recommendation);
    } catch (error) {
      console.error("Error calculating recommendation:", error);
    }
  };

  const handlePlanSaved = () => {
    loadStudyPlan();
  };

  const handlePomodoroChange = (minutes: number) => {
    if (minutes >= 5 && minutes <= 60) {
      setPomodoroWorkMinutes(minutes);
      localStorage.setItem(`pomodoro_work_${deckId}`, minutes.toString());
    }
  };

  const toggleSaveDeck = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (isSaved) {
        const { error } = await supabase
          .from("user_saved_decks")
          .delete()
          .eq("user_id", user.id)
          .eq("deck_id", deckId);

        if (!error) {
          setIsSaved(false);
          toast({ title: "Deck removed from your dashboard" });
        }
      } else {
        const { error } = await supabase
          .from("user_saved_decks")
          .insert({ user_id: user.id, deck_id: deckId });

        if (!error) {
          setIsSaved(true);
          toast({ title: "Deck added to your dashboard" });
        }
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const toggleLikeDeck = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (isLiked) {
        await supabase
          .from("deck_likes")
          .delete()
          .eq("user_id", user.id)
          .eq("deck_id", deckId);
        // Real-time subscription will handle state updates
      } else {
        await supabase
          .from("deck_likes")
          .insert({ user_id: user.id, deck_id: deckId });
        // Real-time subscription will handle state updates
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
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
        <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const referrer = sessionStorage.getItem("deckDetailsReferrer");
              if (referrer) {
                sessionStorage.removeItem("deckDetailsReferrer");
                navigate(referrer);
              } else {
                navigate("/dashboard");
              }
            }}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back</span>
            <span className="sm:hidden">Back</span>
          </Button>
          <div className="flex gap-2 flex-wrap w-full sm:w-auto">
            {deck?.is_public && !canEdit && (
              <Button
                variant={isSaved ? "secondary" : "default"}
                onClick={toggleSaveDeck}
                className="gap-2"
              >
                {isSaved ? (
                  <>
                    <Check className="w-4 h-4" />
                    Added
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Add to Dashboard
                  </>
                )}
              </Button>
            )}
            {deck?.is_public && (
              <Button
                variant="outline"
                onClick={toggleLikeDeck}
                className="gap-2"
              >
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-current text-red-500' : ''}`} />
                {likesCount}
              </Button>
            )}
            {canEdit && (
              <>
                <QuickAddFlashcard
                  deckId={deckId!}
                  subtopics={subtopics.map(s => ({ id: s.id, name: s.name }))}
                  onAdded={loadDeckDetails}
                />
                <Button
                  variant="outline"
                  onClick={() => navigate(`/deck/${deckId}/edit`)}
                  className="gap-2"
                >
                  <Edit className="w-4 h-4" />
                  Edit Deck
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-8 max-w-4xl">
        {/* Deck Overview */}
        <Card className="shadow-elevated mb-4 sm:mb-6">
          <CardHeader className="px-4 sm:px-6 py-4 sm:py-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <CardTitle className="text-2xl sm:text-3xl mb-2 break-words">{deck?.title}</CardTitle>
                {deck?.description && (
                  <CardDescription className="text-sm sm:text-base">{deck.description}</CardDescription>
                )}
              </div>
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl gradient-primary flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-4">
              <div className="text-center">
                <div className="text-xl sm:text-2xl font-bold text-primary">{totalCards}</div>
                <div className="text-xs sm:text-sm text-muted-foreground">Total Cards</div>
              </div>
              <div className="text-center">
                <div className="text-xl sm:text-2xl font-bold text-secondary">{totalMastered}</div>
                <div className="text-xs sm:text-sm text-muted-foreground">Mastered</div>
              </div>
              <div className="text-center">
                <div className="text-xl sm:text-2xl font-bold">{overallProgress}%</div>
                <div className="text-xs sm:text-sm text-muted-foreground">Progress</div>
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

        {/* Pomodoro Settings */}
        <Card className="shadow-card mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="h-5 w-5 text-primary" />
              Focus Timer Settings
            </CardTitle>
            <CardDescription>
              Adjust your Pomodoro session length for study sessions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1 max-w-xs">
                <Label htmlFor="pomodoro-duration" className="text-sm mb-2 block">
                  Session Duration (minutes)
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="pomodoro-duration"
                    type="number"
                    min="5"
                    max="60"
                    value={pomodoroWorkMinutes}
                    onChange={(e) => handlePomodoroChange(parseInt(e.target.value) || 25)}
                    className="w-24"
                  />
                  <span className="text-sm text-muted-foreground">minutes</span>
                </div>
              </div>
              <div className="text-sm text-muted-foreground">
                The timer will start automatically when you begin studying and help you stay focused.
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Study Plan Section */}
        {studyPlan && planRecommendation && (
          <Card className="border-primary/20 shadow-elevated mb-6">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Study Plan
                </CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPlanDialog(true)}
                >
                  Edit
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    Goal Date
                  </div>
                  <p className="text-lg font-semibold">
                    {new Date(studyPlan.goal_date).toLocaleDateString()}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    Hours/Week
                  </div>
                  <p className="text-lg font-semibold">
                    {planRecommendation.hoursPerWeek}h
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <TrendingUp className="h-4 w-4" />
                    Progress
                  </div>
                  <p className="text-lg font-semibold">
                    {planRecommendation.currentProgress}%
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Target className="h-4 w-4" />
                    Status
                  </div>
                  <p className={`text-lg font-semibold ${
                    planRecommendation.isOnTrack ? "text-green-500" : "text-yellow-500"
                  }`}>
                    {planRecommendation.isOnTrack ? "On Track" : "Needs Effort"}
                  </p>
                </div>
              </div>
              <div className="pt-2 space-y-2">
                <Progress value={planRecommendation.currentProgress} className="h-2" />
                <p className="text-sm text-muted-foreground">
                  {planRecommendation.cardsRemaining} cards remaining • {planRecommendation.weeksRemaining} weeks left
                  • Study speed: {planRecommendation.studySpeed} cards/hour
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {!studyPlan && (
          <Card className="border-dashed shadow-card mb-6">
            <CardContent className="flex flex-col items-center justify-center py-8">
              <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Create a Study Plan</h3>
              <p className="text-sm text-muted-foreground text-center mb-4">
                Set a goal date and get personalized study recommendations based on your habits
              </p>
              <Button onClick={() => setShowPlanDialog(true)}>
                <Target className="h-4 w-4 mr-2" />
                Create Study Plan
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Friend Progress Roadmap */}
        {(subtopics.length > 0 || unassignedCards) && (
          <div className="mb-6">
            <DeckRoadmap 
              deckId={deckId!} 
              subtopics={[
                ...subtopics.map(s => ({ id: s.id, name: s.name })),
                ...(unassignedCards ? [{ id: 'unassigned', name: 'Unassigned Cards' }] : [])
              ]} 
            />
          </div>
        )}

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

      <StudyPlanDialog
        open={showPlanDialog}
        onOpenChange={setShowPlanDialog}
        deckId={deckId!}
        existingPlan={studyPlan}
        onPlanSaved={handlePlanSaved}
      />
    </div>
  );
};

export default DeckDetails;
