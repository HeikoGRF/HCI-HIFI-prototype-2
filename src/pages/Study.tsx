import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Trophy, Zap, Target, Mic, Filter } from "lucide-react";
import FlashcardDisplay from "@/components/FlashcardDisplay";
import CompactPomodoroTimer from "@/components/CompactPomodoroTimer";
import AITutor from "@/components/AITutor";
import VoiceStudyMode from "@/components/VoiceStudyMode";
import FlashcardVoting from "@/components/FlashcardVoting";
import AlternativeSolutions from "@/components/AlternativeSolutions";
import { calculateNextReview, calculateXP, Difficulty } from "@/utils/spacedRepetition";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Flashcard {
  id: string;
  question: string;
  answer: string;
  subtopic_id?: string | null;
  ease_factor?: number;
  interval?: number;
  repetitions?: number;
  upvotes?: number;
  downvotes?: number;
}

interface SessionStats {
  cardsStudied: number;
  xpEarned: number;
  correct: number;
  hard: number;
}

const Study = () => {
  const { deckId, subtopicId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [deck, setDeck] = useState<any>(null);
  const [subtopicName, setSubtopicName] = useState<string>("");
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionStats, setSessionStats] = useState<SessionStats>({
    cardsStudied: 0,
    xpEarned: 0,
    correct: 0,
    hard: 0
  });
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [studyMode, setStudyMode] = useState<'regular' | 'voice'>('regular');
  const [minUpvotes, setMinUpvotes] = useState<number>(0);
  const [allFlashcards, setAllFlashcards] = useState<Flashcard[]>([]);
  const [pomodoroWorkMinutes, setPomodoroWorkMinutes] = useState<number>(() => {
    const saved = localStorage.getItem(`pomodoro_work_${deckId}`);
    return saved ? parseInt(saved) : 25;
  });

  useEffect(() => {
    loadStudySession();

    // Subscribe to real-time flashcard changes (vote counts)
    const channel = supabase
      .channel('study-flashcard-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'flashcards'
        },
        (payload) => {
          const updatedCard = payload.new as Flashcard;
          // Update the flashcard in state with new vote counts
          setFlashcards((prev) =>
            prev.map((card) =>
              card.id === updatedCard.id
                ? { ...card, upvotes: updatedCard.upvotes, downvotes: updatedCard.downvotes }
                : card
            )
          );
          setAllFlashcards((prev) =>
            prev.map((card) =>
              card.id === updatedCard.id
                ? { ...card, upvotes: updatedCard.upvotes, downvotes: updatedCard.downvotes }
                : card
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [deckId, subtopicId]);

  const filterFlashcards = (cards: Flashcard[], threshold: number) => {
    const filtered = cards.filter((card: any) => ((card.upvotes || 0) - (card.downvotes || 0)) >= threshold);
    setFlashcards(filtered);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleMinUpvotesChange = (value: string) => {
    const threshold = parseInt(value);
    setMinUpvotes(threshold);
    filterFlashcards(allFlashcards, threshold);
  };

  const loadStudySession = async () => {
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
        .single();

      if (deckError) throw deckError;
      setDeck(deckData);

      // Load subtopic name if studying a specific subtopic
      if (subtopicId && subtopicId !== "unassigned") {
        const { data: subtopicData } = await supabase
          .from("subtopics")
          .select("name")
          .eq("id", subtopicId)
          .maybeSingle();
        
        if (subtopicData) {
          setSubtopicName(subtopicData.name);
        }
      } else if (subtopicId === "unassigned") {
        setSubtopicName("Unassigned Cards");
      }

      // Load flashcards for the specific subtopic
      let query = supabase
        .from("flashcards")
        .select("*")
        .eq("deck_id", deckId);

      // Filter by subtopic
      if (subtopicId === "unassigned") {
        query = query.is("subtopic_id", null);
      } else if (subtopicId) {
        query = query.eq("subtopic_id", subtopicId);
      }

      const { data: cardsData, error: cardsError } = await query;

      if (cardsError) throw cardsError;

      if (!cardsData || cardsData.length === 0) {
        toast({
          title: "No cards found",
          description: "Add some flashcards to this deck first.",
          variant: "destructive",
        });
        navigate(`/deck/${deckId}`);
        return;
      }

      // Load review data for each card
      const { data: reviewsData } = await supabase
        .from("flashcard_reviews")
        .select("*")
        .eq("user_id", user.id)
        .in("flashcard_id", cardsData.map(c => c.id));

      // Merge review data with cards
      const cardsWithReviews = cardsData.map(card => {
        const review = reviewsData?.find(r => r.flashcard_id === card.id);
        return {
          ...card,
          ease_factor: review?.ease_factor || 2.5,
          interval: review?.interval || 1,
          repetitions: review?.repetitions || 0
        };
      });

      // Sort by next review date (cards due first)
      const sortedCards = cardsWithReviews.sort((a, b) => {
        const reviewA = reviewsData?.find(r => r.flashcard_id === a.id);
        const reviewB = reviewsData?.find(r => r.flashcard_id === b.id);
        
        const dateA = reviewA?.next_review_date ? new Date(reviewA.next_review_date) : new Date(0);
        const dateB = reviewB?.next_review_date ? new Date(reviewB.next_review_date) : new Date(0);
        
        return dateA.getTime() - dateB.getTime();
      });

      setFlashcards(sortedCards);
      setAllFlashcards(sortedCards);

      // Create study session
      const { data: session, error: sessionError } = await supabase
        .from("study_sessions")
        .insert({
          user_id: user.id,
          deck_id: deckId
        })
        .select()
        .single();

      if (sessionError) throw sessionError;
      setSessionId(session.id);

    } catch (error: any) {
      toast({
        title: "Error loading study session",
        description: error.message,
        variant: "destructive",
      });
      navigate("/dashboard");
    } finally {
      setIsLoading(false);
    }
  };

  const updateSessionProgress = async (stats: SessionStats) => {
    if (!sessionId) return;
    
    try {
      await supabase
        .from("study_sessions")
        .update({
          cards_studied: stats.cardsStudied,
          xp_earned: stats.xpEarned,
        })
        .eq("id", sessionId);
    } catch (error) {
      console.error("Error updating session progress:", error);
    }
  };

  const handleResponse = async (difficulty: Difficulty) => {
    if (!isFlipped) {
      toast({
        title: "Flip the card first",
        description: "Check the answer before rating your performance.",
        variant: "destructive",
      });
      return;
    }

    setIsCompleting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const currentCard = flashcards[currentIndex];
      const isCorrect = difficulty !== 'hard';

      // Calculate next review using SM-2 algorithm
      const reviewResult = calculateNextReview(
        difficulty,
        currentCard.ease_factor,
        currentCard.interval,
        currentCard.repetitions
      );

      // Update or create flashcard review
      const { error: reviewError } = await supabase
        .from("flashcard_reviews")
        .upsert({
          user_id: user.id,
          flashcard_id: currentCard.id,
          ease_factor: reviewResult.easeFactor,
          interval: reviewResult.interval,
          repetitions: reviewResult.repetitions,
          next_review_date: reviewResult.nextReviewDate.toISOString()
        }, {
          onConflict: 'user_id,flashcard_id'
        });

      if (reviewError) throw reviewError;

      // Calculate XP
      const xp = calculateXP(difficulty, isCorrect);

      // Update session stats
      const newStats = {
        cardsStudied: sessionStats.cardsStudied + 1,
        xpEarned: sessionStats.xpEarned + xp,
        correct: isCorrect ? sessionStats.correct + 1 : sessionStats.correct,
        hard: difficulty === 'hard' ? sessionStats.hard + 1 : sessionStats.hard
      };
      setSessionStats(newStats);

      // Save progress immediately after each card
      await updateSessionProgress(newStats);

      // Move to next card or complete session
      if (currentIndex < flashcards.length - 1) {
        setCurrentIndex(currentIndex + 1);
        setIsFlipped(false);
      } else {
        await completeSession(newStats);
      }
    } catch (error: any) {
      toast({
        title: "Error recording response",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsCompleting(false);
    }
  };

  const completeSession = async (finalStats: SessionStats) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Update study session
      if (sessionId) {
        await supabase
          .from("study_sessions")
          .update({
            cards_studied: finalStats.cardsStudied,
            xp_earned: finalStats.xpEarned,
            completed_at: new Date().toISOString()
          })
          .eq("id", sessionId);
      }

      // Update user stats
      const { data: currentStats } = await supabase
        .from("user_stats")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (currentStats) {
        const today = new Date().toISOString().split('T')[0];
        const lastStudyDate = currentStats.last_study_date;
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        let newStreak = currentStats.current_streak;
        if (lastStudyDate === yesterdayStr) {
          newStreak += 1;
        } else if (lastStudyDate !== today) {
          newStreak = 1;
        }

        const newTotalXP = currentStats.total_xp + finalStats.xpEarned;
        const newLevel = Math.floor(newTotalXP / 100) + 1;

        await supabase
          .from("user_stats")
          .update({
            total_xp: newTotalXP,
            level: newLevel,
            current_streak: newStreak,
            longest_streak: Math.max(newStreak, currentStats.longest_streak),
            last_study_date: today
          })
          .eq("user_id", user.id);
      }

      toast({
        title: "Session complete!",
        description: `Great job! You earned ${finalStats.xpEarned} XP`,
      });

      navigate("/dashboard");
    } catch (error: any) {
      toast({
        title: "Error completing session",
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

  if (flashcards.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card shadow-card">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                onClick={() => navigate(`/deck/${deckId}`)}
                className="gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Deck
              </Button>
            </div>
          </div>
        </header>
        <div className="container mx-auto px-4 py-8 max-w-4xl">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>No Flashcards Available</CardTitle>
              <CardDescription>
                {minUpvotes > 0 
                  ? `No flashcards found with net score >= ${minUpvotes}. Try lowering the filter threshold.`
                  : "This subtopic doesn't have any flashcards yet."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => navigate(`/deck/${deckId}`)}>
                Return to Deck
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const currentCard = flashcards[currentIndex];
  const progress = ((currentIndex) / flashcards.length) * 100;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-card">
        <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4">
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/deck/${deckId}`)}
              className="gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Deck</span>
              <span className="sm:hidden">Back</span>
            </Button>
            {subtopicName && (
              <div className="text-xs sm:text-sm text-muted-foreground truncate">
                Studying: <span className="font-medium text-foreground">{subtopicName}</span>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Compact Pomodoro Timer - Fixed position */}
      <CompactPomodoroTimer workMinutes={pomodoroWorkMinutes} autoStart={true} />
      
      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-8 max-w-6xl">
        <Tabs value={studyMode} onValueChange={(v) => setStudyMode(v as 'regular' | 'voice')} className="space-y-4 sm:space-y-6">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2">
            <TabsTrigger value="regular" className="text-xs sm:text-sm">Regular Study</TabsTrigger>
            <TabsTrigger value="voice" className="text-xs sm:text-sm">
              <Mic className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
              Voice Mode
            </TabsTrigger>
          </TabsList>

          <TabsContent value="regular" className="space-y-0">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Main Study Area */}
          <div className="lg:col-span-2 space-y-4 sm:space-y-6">
            {/* Progress */}
            <Card className="shadow-card">
              <CardHeader className="pb-2 sm:pb-3 px-4 sm:px-6">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base sm:text-xl truncate">{deck?.title}</CardTitle>
                  <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                    <div className="flex items-center gap-1 sm:gap-2">
                      <Filter className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                      <Select value={minUpvotes.toString()} onValueChange={handleMinUpvotesChange}>
                        <SelectTrigger className="w-[100px] sm:w-[140px] text-xs sm:text-sm h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0">All Cards</SelectItem>
                          <SelectItem value="1">1+ Upvotes</SelectItem>
                          <SelectItem value="5">5+ Upvotes</SelectItem>
                          <SelectItem value="10">10+ Upvotes</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {currentIndex + 1} / {flashcards.length}
                    </span>
                  </div>
                </div>
                <Progress value={progress} className="h-2" />
              </CardHeader>
            </Card>

            {/* Flashcard */}
            <FlashcardDisplay
              question={currentCard.question}
              answer={currentCard.answer}
              isFlipped={isFlipped}
              onFlip={setIsFlipped}
            />

            {/* Voting */}
            {isFlipped && (
              <Card className="shadow-card">
                <CardContent className="pt-6">
                  <FlashcardVoting
                    flashcardId={currentCard.id}
                    upvotes={currentCard.upvotes || 0}
                    downvotes={currentCard.downvotes || 0}
                  />
                </CardContent>
              </Card>
            )}

            {/* Alternative Solutions */}
            {isFlipped && (
              <Card className="shadow-card mb-32">
                <CardContent className="pt-6">
                  <AlternativeSolutions flashcardId={currentCard.id} />
                </CardContent>
              </Card>
            )}

            {/* Response Buttons - Sticky at bottom when flipped */}
            {isFlipped && (
              <div className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-sm border-t shadow-elevated">
                <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4 max-w-6xl">
                  <div className="lg:max-w-[66.666%]">
                    <p className="text-xs sm:text-sm text-muted-foreground text-center mb-2 sm:mb-3">
                      How well did you know this?
                    </p>
                    <div className="grid grid-cols-3 gap-2 sm:gap-4">
                      <Button
                        onClick={() => handleResponse('hard')}
                        disabled={isCompleting}
                        variant="outline"
                        className="h-16 sm:h-20 flex flex-col gap-1 sm:gap-2 border-destructive/50 hover:bg-destructive/10"
                      >
                        <span className="text-xl sm:text-2xl">😰</span>
                        <span className="text-xs sm:text-sm font-semibold">Hard</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground hidden sm:inline">Review soon</span>
                      </Button>
                      <Button
                        onClick={() => handleResponse('good')}
                        disabled={isCompleting}
                        className="h-16 sm:h-20 flex flex-col gap-1 sm:gap-2"
                      >
                        <span className="text-xl sm:text-2xl">😊</span>
                        <span className="text-xs sm:text-sm font-semibold">Good</span>
                        <span className="text-[10px] sm:text-xs opacity-90">+10 XP</span>
                      </Button>
                      <Button
                        onClick={() => handleResponse('easy')}
                        disabled={isCompleting}
                        variant="outline"
                        className="h-16 sm:h-20 flex flex-col gap-1 sm:gap-2 border-accent/50 hover:bg-accent/10"
                      >
                        <span className="text-xl sm:text-2xl">🎉</span>
                        <span className="text-xs sm:text-sm font-semibold">Easy</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">+15 XP</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Placeholder for not flipped state */}
            {!isFlipped && (
              <Card className="shadow-card">
                <CardContent className="pt-6">
                  <p className="text-sm text-muted-foreground text-center mb-4">
                    Flip the card to see the answer
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* AI Tutor - Always available */}
              <AITutor
                question={currentCard.question}
                answer={currentCard.answer}
              />
          </div>
        </div>
      </TabsContent>

      <TabsContent value="voice">
        <VoiceStudyMode
          deckTitle={deck?.title || "Flashcard Deck"}
          flashcards={flashcards}
        />
      </TabsContent>
    </Tabs>
  </div>
    </div>
  );
};

export default Study;