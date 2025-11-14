import { supabase } from "@/integrations/supabase/client";

interface StudyPlanRecommendation {
  hoursPerWeek: number;
  cardsPerWeek: number;
  weeksRemaining: number;
  cardsRemaining: number;
  currentProgress: number;
  studySpeed: number; // cards per hour
  isOnTrack: boolean;
}

export async function calculateStudyPlanRecommendation(
  deckId: string,
  goalDate: string,
  targetMasteryPercentage: number
): Promise<StudyPlanRecommendation> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Get total flashcards
  const { data: flashcards, error: flashcardsError } = await supabase
    .from("flashcards")
    .select("id")
    .eq("deck_id", deckId);

  if (flashcardsError) throw flashcardsError;
  const totalCards = flashcards?.length || 0;
  const targetCards = Math.ceil((totalCards * targetMasteryPercentage) / 100);

  // Get current mastered cards (repetitions >= 2 and ease_factor >= 2.5)
  const { data: reviews, error: reviewsError } = await supabase
    .from("flashcard_reviews")
    .select("flashcard_id, repetitions, ease_factor")
    .eq("user_id", user.id)
    .in("flashcard_id", flashcards?.map(f => f.id) || []);

  if (reviewsError) throw reviewsError;
  
  const masteredCards = reviews?.filter(
    r => r.repetitions >= 2 && r.ease_factor >= 2.5
  ).length || 0;

  const cardsRemaining = Math.max(0, targetCards - masteredCards);
  const currentProgress = totalCards > 0 ? (masteredCards / targetCards) * 100 : 0;

  // Calculate weeks remaining
  const now = new Date();
  const goal = new Date(goalDate);
  const daysRemaining = Math.max(1, Math.ceil((goal.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const weeksRemaining = Math.max(1, daysRemaining / 7);

  // Calculate study speed from recent sessions (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const { data: sessions, error: sessionsError } = await supabase
    .from("study_sessions")
    .select("cards_studied, started_at, completed_at")
    .eq("user_id", user.id)
    .eq("deck_id", deckId)
    .gte("started_at", thirtyDaysAgo.toISOString())
    .not("completed_at", "is", null);

  if (sessionsError) throw sessionsError;

  // Calculate average study speed (cards per hour)
  let studySpeed = 20; // default assumption: 20 cards per hour
  if (sessions && sessions.length > 0) {
    const totalCardsStudied = sessions.reduce((sum, s) => sum + (s.cards_studied || 0), 0);
    const totalHours = sessions.reduce((sum, s) => {
      if (s.completed_at && s.started_at) {
        const duration = new Date(s.completed_at).getTime() - new Date(s.started_at).getTime();
        return sum + (duration / (1000 * 60 * 60));
      }
      return sum;
    }, 0);
    
    if (totalHours > 0) {
      studySpeed = totalCardsStudied / totalHours;
    }
  }

  // Calculate recommended hours per week
  const cardsPerWeek = cardsRemaining / weeksRemaining;
  const hoursPerWeek = cardsPerWeek / studySpeed;

  // Check if on track (if they studied this week)
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  const { data: recentSessions } = await supabase
    .from("study_sessions")
    .select("cards_studied")
    .eq("user_id", user.id)
    .eq("deck_id", deckId)
    .gte("started_at", oneWeekAgo.toISOString());

  const cardsStudiedThisWeek = recentSessions?.reduce((sum, s) => sum + (s.cards_studied || 0), 0) || 0;
  const isOnTrack = cardsStudiedThisWeek >= cardsPerWeek * 0.8; // 80% threshold

  return {
    hoursPerWeek: Math.round(hoursPerWeek * 10) / 10,
    cardsPerWeek: Math.ceil(cardsPerWeek),
    weeksRemaining: Math.round(weeksRemaining * 10) / 10,
    cardsRemaining,
    currentProgress: Math.round(currentProgress),
    studySpeed: Math.round(studySpeed * 10) / 10,
    isOnTrack,
  };
}
