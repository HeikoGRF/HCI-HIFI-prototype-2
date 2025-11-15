import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, TrendingUp, TrendingDown, Flame, Trophy, Award, Target } from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";
import { format, subDays, startOfDay } from "date-fns";
import { Badge } from "@/components/ui/badge";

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
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60 shadow-sm">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex h-14 items-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back</span>
            </Button>
            <div className="ml-4">
              <h1 className="text-lg sm:text-xl font-bold">Statistics</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 lg:px-8 py-6 lg:py-8 space-y-6">
        {/* Hero Stats Cards */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                <Flame className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                <span className="hidden sm:inline">Current Streak</span>
                <span className="sm:hidden">Streak</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-1">
                <div className="text-3xl sm:text-4xl font-bold text-primary">{streakData.current}</div>
                <div className="text-sm text-muted-foreground">days</div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-gradient-to-br from-accent/10 to-accent/5 border-accent/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                <Trophy className="h-4 w-4 sm:h-5 sm:w-5 text-accent" />
                <span className="hidden sm:inline">Best Streak</span>
                <span className="sm:hidden">Best</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-1">
                <div className="text-3xl sm:text-4xl font-bold text-accent">{streakData.longest}</div>
                <div className="text-sm text-muted-foreground">days</div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Progress Over Time Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base sm:text-lg">XP Progress</CardTitle>
                <Badge variant="secondary" className="text-xs">30 days</Badge>
              </div>
              <CardDescription className="text-xs sm:text-sm">Daily XP earned from study sessions</CardDescription>
            </CardHeader>
            <CardContent className="pb-4">
              <div className="h-[200px] sm:h-[250px] lg:h-[280px] w-full">
                <ChartContainer
                  config={{
                    xp: {
                      label: "XP Earned",
                      color: "hsl(var(--primary))",
                    },
                  }}
                  className="h-full w-full"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={studyData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted/30" />
                      <XAxis 
                        dataKey="date" 
                        className="text-[10px] sm:text-xs" 
                        tick={{ fontSize: 10 }}
                        interval="preserveStartEnd"
                      />
                      <YAxis className="text-[10px] sm:text-xs" tick={{ fontSize: 10 }} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Line
                        type="monotone"
                        dataKey="xp"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        dot={{ fill: "hsl(var(--primary))", r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base sm:text-lg">Cards Studied</CardTitle>
                <Badge variant="secondary" className="text-xs">30 days</Badge>
              </div>
              <CardDescription className="text-xs sm:text-sm">Flashcards reviewed daily</CardDescription>
            </CardHeader>
            <CardContent className="pb-4">
              <div className="h-[200px] sm:h-[250px] lg:h-[280px] w-full">
                <ChartContainer
                  config={{
                    cards: {
                      label: "Cards Studied",
                      color: "hsl(var(--secondary))",
                    },
                  }}
                  className="h-full w-full"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={studyData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted/30" />
                      <XAxis 
                        dataKey="date" 
                        className="text-[10px] sm:text-xs" 
                        tick={{ fontSize: 10 }}
                        interval="preserveStartEnd"
                      />
                      <YAxis className="text-[10px] sm:text-xs" tick={{ fontSize: 10 }} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar 
                        dataKey="cards" 
                        fill="hsl(var(--primary))" 
                        radius={[4, 4, 0, 0]}
                        maxBarSize={60}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Performance Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
          <Card className="shadow-card border-l-4 border-l-green-500">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <Award className="h-4 w-4 sm:h-5 sm:w-5 text-green-600 dark:text-green-400" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-base sm:text-lg">Best Performing</CardTitle>
                  <CardDescription className="text-xs sm:text-sm">Cards you've mastered</CardDescription>
                </div>
                <Badge variant="secondary" className="text-xs">3+ reviews</Badge>
              </div>
            </CardHeader>
            <CardContent>
              {bestCards.length > 0 ? (
                <div className="space-y-2 sm:space-y-3">
                  {bestCards.map((card, index) => (
                    <div 
                      key={index} 
                      className="flex items-start sm:items-center justify-between gap-3 p-3 rounded-lg bg-gradient-to-r from-green-500/5 to-transparent border border-green-500/10 hover:border-green-500/20 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center shrink-0">
                            <span className="text-[10px] font-bold text-green-600 dark:text-green-400">
                              {index + 1}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm font-medium line-clamp-2">{card.question}</p>
                        </div>
                        <p className="text-[10px] sm:text-xs text-muted-foreground ml-7">{card.reviews} reviews</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base sm:text-lg font-bold text-green-600 dark:text-green-400">
                          {card.successRate.toFixed(0)}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Award className="h-8 w-8 text-muted-foreground/50 mb-2" />
                  <p className="text-xs sm:text-sm text-muted-foreground">No data yet. Keep studying!</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-card border-l-4 border-l-accent">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-accent/10">
                  <Target className="h-4 w-4 sm:h-5 sm:w-5 text-accent" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-base sm:text-lg">Needs Practice</CardTitle>
                  <CardDescription className="text-xs sm:text-sm">Focus on improvement</CardDescription>
                </div>
                <Badge variant="secondary" className="text-xs">3+ reviews</Badge>
              </div>
            </CardHeader>
            <CardContent>
              {worstCards.length > 0 ? (
                <div className="space-y-2 sm:space-y-3">
                  {worstCards.map((card, index) => (
                    <div 
                      key={index} 
                      className="flex items-start sm:items-center justify-between gap-3 p-3 rounded-lg bg-gradient-to-r from-accent/5 to-transparent border border-accent/10 hover:border-accent/20 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
                            <span className="text-[10px] font-bold text-accent">
                              {index + 1}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm font-medium line-clamp-2">{card.question}</p>
                        </div>
                        <p className="text-[10px] sm:text-xs text-muted-foreground ml-7">{card.reviews} reviews</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base sm:text-lg font-bold text-accent">
                          {card.successRate.toFixed(0)}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Target className="h-8 w-8 text-muted-foreground/50 mb-2" />
                  <p className="text-xs sm:text-sm text-muted-foreground">No data yet. Keep studying!</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default Statistics;
