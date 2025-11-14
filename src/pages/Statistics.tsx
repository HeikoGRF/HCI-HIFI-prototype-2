import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, TrendingUp, TrendingDown, Flame } from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";
import { format, subDays, startOfDay } from "date-fns";

interface StudyData {
  date: string;
  xp: number;
  cards: number;
}

interface CardPerformance {
  question: string;
  successRate: number;
  reviews: number;
}

const Statistics = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [studyData, setStudyData] = useState<StudyData[]>([]);
  const [bestCards, setBestCards] = useState<CardPerformance[]>([]);
  const [worstCards, setWorstCards] = useState<CardPerformance[]>([]);
  const [streakData, setStreakData] = useState({ current: 0, longest: 0 });

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }
      loadStatistics(session.user.id);
    };

    checkUser();
  }, [navigate]);

  const loadStatistics = async (userId: string) => {
    try {
      // Load last 30 days of study sessions
      const thirtyDaysAgo = startOfDay(subDays(new Date(), 30));
      const { data: sessions } = await supabase
        .from("study_sessions")
        .select("*")
        .eq("user_id", userId)
        .gte("started_at", thirtyDaysAgo.toISOString())
        .order("started_at", { ascending: true });

      // Aggregate by day
      const dailyData: { [key: string]: StudyData } = {};
      sessions?.forEach((session) => {
        const date = format(new Date(session.started_at), "MMM dd");
        if (!dailyData[date]) {
          dailyData[date] = { date, xp: 0, cards: 0 };
        }
        dailyData[date].xp += session.xp_earned || 0;
        dailyData[date].cards += session.cards_studied || 0;
      });

      setStudyData(Object.values(dailyData));

      // Load flashcard reviews with flashcard details
      const { data: reviews } = await supabase
        .from("flashcard_reviews")
        .select("*, flashcards(question, deck_id, decks(user_id))")
        .eq("user_id", userId);

      // Calculate card performance
      const cardStats: { [key: string]: { correct: number; total: number; question: string } } = {};
      
      reviews?.forEach((review) => {
        const flashcard = review.flashcards as any;
        if (!flashcard || !flashcard.decks || flashcard.decks.user_id !== userId) return;
        
        const key = review.flashcard_id;
        if (!cardStats[key]) {
          cardStats[key] = { correct: 0, total: 0, question: flashcard.question };
        }
        cardStats[key].total += 1;
        // Consider a card correct if repetitions > 0 (meaning it was rated positively)
        if (review.repetitions > 0) {
          cardStats[key].correct += 1;
        }
      });

      const performance = Object.entries(cardStats)
        .map(([_, stats]) => ({
          question: stats.question.substring(0, 50) + (stats.question.length > 50 ? "..." : ""),
          successRate: (stats.correct / stats.total) * 100,
          reviews: stats.total,
        }))
        .filter((card) => card.reviews >= 3); // Only cards with 3+ reviews

      // Sort by success rate
      const sorted = [...performance].sort((a, b) => b.successRate - a.successRate);
      setBestCards(sorted.slice(0, 5));
      setWorstCards(sorted.slice(-5).reverse());

      // Load streak data
      const { data: stats } = await supabase
        .from("user_stats")
        .select("current_streak, longest_streak")
        .eq("user_id", userId)
        .single();

      if (stats) {
        setStreakData({
          current: stats.current_streak || 0,
          longest: stats.longest_streak || 0,
        });
      }
    } catch (error) {
      console.error("Error loading statistics:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6 max-w-7xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <Button
              variant="ghost"
              onClick={() => navigate("/dashboard")}
              className="mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
            <h1 className="text-4xl font-bold">Study Statistics</h1>
            <p className="text-muted-foreground mt-2">
              Track your progress and identify areas for improvement
            </p>
          </div>
        </div>

        {/* Streak Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-orange-500" />
                Current Streak
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{streakData.current} days</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-yellow-500" />
                Longest Streak
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{streakData.longest} days</div>
            </CardContent>
          </Card>
        </div>

        {/* Progress Over Time Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>XP Progress (Last 30 Days)</CardTitle>
              <CardDescription>Daily XP earned from study sessions</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={{
                  xp: {
                    label: "XP Earned",
                    color: "hsl(var(--primary))",
                  },
                }}
                className="h-[300px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={studyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="date" className="text-xs" />
                    <YAxis className="text-xs" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line
                      type="monotone"
                      dataKey="xp"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--primary))" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cards Studied (Last 30 Days)</CardTitle>
              <CardDescription>Number of flashcards reviewed daily</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={{
                  cards: {
                    label: "Cards Studied",
                    color: "hsl(var(--secondary))",
                  },
                }}
                className="h-[300px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={studyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="date" className="text-xs" />
                    <YAxis className="text-xs" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="cards" fill="hsl(var(--secondary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>

        {/* Best and Worst Performing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-500" />
                Best Performing Cards
              </CardTitle>
              <CardDescription>Cards you've mastered (3+ reviews)</CardDescription>
            </CardHeader>
            <CardContent>
              {bestCards.length > 0 ? (
                <div className="space-y-4">
                  {bestCards.map((card, index) => (
                    <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-muted">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{card.question}</p>
                        <p className="text-xs text-muted-foreground">{card.reviews} reviews</p>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-green-600 dark:text-green-400">
                          {card.successRate.toFixed(0)}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No data yet. Keep studying!</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingDown className="h-5 w-5 text-red-500" />
                Cards Needing Practice
              </CardTitle>
              <CardDescription>Focus on these for improvement (3+ reviews)</CardDescription>
            </CardHeader>
            <CardContent>
              {worstCards.length > 0 ? (
                <div className="space-y-4">
                  {worstCards.map((card, index) => (
                    <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-muted">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{card.question}</p>
                        <p className="text-xs text-muted-foreground">{card.reviews} reviews</p>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-red-600 dark:text-red-400">
                          {card.successRate.toFixed(0)}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No data yet. Keep studying!</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Statistics;
