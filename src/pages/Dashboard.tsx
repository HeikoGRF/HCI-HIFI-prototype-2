import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Flame, Trophy, BookOpen, Plus, LogOut, Zap, Users, Globe, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface UserStats {
  current_streak: number;
  longest_streak: number;
  total_xp: number;
  level: number;
}

interface Deck {
  id: string;
  title: string;
  description: string;
  card_count: number;
  subtopics?: Array<{ id: string; name: string }>;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [savedDecks, setSavedDecks] = useState<Deck[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }
      setUser(user);
      await loadUserData(user.id);
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const loadUserData = async (userId: string) => {
    try {
      const { data: statsData } = await supabase
        .from("user_stats")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (statsData) {
        setStats(statsData);
      }

      const { data: decksData } = await supabase
        .from("decks")
        .select(`
          id,
          title,
          description,
          flashcards (count)
        `)
        .eq("user_id", userId);

      if (decksData) {
        const decksWithSubtopics = await Promise.all(
          decksData.map(async (deck) => {
            const { data: subtopicsData } = await supabase
              .from("subtopics")
              .select("id, name")
              .eq("deck_id", deck.id)
              .order("created_at");

            return {
              id: deck.id,
              title: deck.title,
              description: deck.description,
              card_count: deck.flashcards?.[0]?.count || 0,
              subtopics: subtopicsData || []
            };
          })
        );
        setDecks(decksWithSubtopics);
      }

      const { data: savedData } = await supabase
        .from("user_saved_decks")
        .select(`
          deck_id,
          decks (
            id,
            title,
            description,
            flashcards (count)
          )
        `)
        .eq("user_id", userId);

      if (savedData) {
        const savedDecksWithSubtopics = await Promise.all(
          savedData.map(async (saved: any) => {
            const deck = saved.decks;
            const { data: subtopicsData } = await supabase
              .from("subtopics")
              .select("id, name")
              .eq("deck_id", deck.id)
              .order("created_at");

            return {
              id: deck.id,
              title: deck.title,
              description: deck.description,
              card_count: deck.flashcards?.[0]?.count || 0,
              subtopics: subtopicsData || []
            };
          })
        );
        setSavedDecks(savedDecksWithSubtopics);
      }
    } catch (error) {
      console.error("Error loading user data:", error);
      toast({
        title: "Error",
        description: "Failed to load your data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const currentLevel = stats?.level || 1;
  const currentXP = stats?.total_xp || 0;
  const xpForCurrentLevel = (currentLevel - 1) * 100;
  const xpForNextLevel = currentLevel * 100;
  const xpProgress = ((currentXP - xpForCurrentLevel) / (xpForNextLevel - xpForCurrentLevel)) * 100;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60 shadow-card">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 gradient-primary px-3 py-1.5 rounded-lg shadow-glow">
                <Zap className="w-5 h-5 text-white" />
                <span className="text-white font-bold text-lg hidden sm:inline">FlashLearn</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/statistics")}
                className="gap-2"
              >
                <TrendingUp className="w-4 h-4" />
                <span className="hidden sm:inline">Stats</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                className="gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 lg:px-8 py-6 lg:py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 mb-8">
          {/* Streak Card */}
          <Card 
            className="shadow-card hover:shadow-elevated transition-all cursor-pointer border-l-4 border-l-accent group"
            onClick={() => navigate("/statistics")}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2 group-hover:text-accent transition-colors">
                  <Flame className="w-5 h-5 text-accent" />
                  Streak
                </CardTitle>
                <Badge variant="secondary" className="bg-accent/10 text-accent border-accent/20">
                  {stats?.current_streak || 0} days
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl lg:text-3xl font-bold text-foreground">
                {stats?.current_streak || 0}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Longest: {stats?.longest_streak || 0} days
              </p>
            </CardContent>
          </Card>

          {/* Level Card */}
          <Card 
            className="shadow-card hover:shadow-elevated transition-all cursor-pointer border-l-4 border-l-primary group"
            onClick={() => navigate("/statistics")}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2 group-hover:text-primary transition-colors">
                  <Trophy className="w-5 h-5 text-primary" />
                  Level
                </CardTitle>
                <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                  Level {currentLevel}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl lg:text-3xl font-bold text-foreground mb-2">
                {currentLevel}
              </p>
              <Progress value={xpProgress} className="h-2 mb-1" />
              <p className="text-xs text-muted-foreground">
                {currentXP} / {xpForNextLevel} XP
              </p>
            </CardContent>
          </Card>

          {/* Total XP Card */}
          <Card 
            className="shadow-card hover:shadow-elevated transition-all cursor-pointer border-l-4 border-l-success sm:col-span-2 lg:col-span-1 group"
            onClick={() => navigate("/statistics")}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2 group-hover:text-success transition-colors">
                  <Zap className="w-5 h-5 text-success" />
                  Total XP
                </CardTitle>
                <Badge variant="secondary" className="bg-success/10 text-success border-success/20">
                  Lifetime
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl lg:text-3xl font-bold text-foreground">
                {stats?.total_xp || 0}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Experience points earned
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-4 mb-8">
          <Button
            onClick={() => navigate("/deck/new")}
            className="h-auto py-4 gradient-primary shadow-glow hover:opacity-90 transition-opacity"
          >
            <Plus className="w-5 h-5 mr-2" />
            <span className="font-semibold">Create New Deck</span>
          </Button>
          <Button
            onClick={() => navigate("/public-decks")}
            variant="outline"
            className="h-auto py-4 border-2 hover:bg-secondary/50 transition-colors"
          >
            <Globe className="w-5 h-5 mr-2" />
            <span className="font-semibold">Browse Public Decks</span>
          </Button>
          <Button
            onClick={() => navigate("/friends")}
            variant="outline"
            className="h-auto py-4 border-2 hover:bg-secondary/50 transition-colors sm:col-span-2 lg:col-span-1"
          >
            <Users className="w-5 h-5 mr-2" />
            <span className="font-semibold">View Friends</span>
          </Button>
        </div>

        {/* My Decks */}
        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl lg:text-3xl font-bold flex items-center gap-2">
              <BookOpen className="w-6 h-6 lg:w-7 lg:h-7 text-primary" />
              My Decks
            </h2>
            <Badge variant="secondary" className="text-sm">
              {decks.length} {decks.length === 1 ? 'deck' : 'decks'}
            </Badge>
          </div>

          {decks.length === 0 ? (
            <Card className="shadow-card">
              <CardContent className="flex flex-col items-center justify-center py-12 lg:py-16">
                <BookOpen className="w-12 h-12 lg:w-16 lg:h-16 text-muted-foreground mb-4" />
                <h3 className="text-lg lg:text-xl font-semibold mb-2">No decks yet</h3>
                <p className="text-muted-foreground text-center mb-6 max-w-md">
                  Create your first deck to start learning with flashcards
                </p>
                <Button
                  onClick={() => navigate("/deck/new")}
                  className="gradient-primary shadow-glow"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Your First Deck
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
              {decks.map((deck) => (
                <Card
                  key={deck.id}
                  className="shadow-card hover:shadow-elevated transition-all cursor-pointer group border-2 hover:border-primary/50"
                  onClick={() => navigate(`/deck/${deck.id}`)}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-xl group-hover:text-primary transition-colors line-clamp-1">
                          {deck.title}
                        </CardTitle>
                        <CardDescription className="mt-2 line-clamp-2">
                          {deck.description}
                        </CardDescription>
                      </div>
                      <Badge variant="secondary" className="shrink-0 bg-primary/10 text-primary border-primary/20">
                        {deck.card_count} cards
                      </Badge>
                    </div>
                  </CardHeader>
                  {deck.subtopics && deck.subtopics.length > 0 && (
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {deck.subtopics.slice(0, 3).map((subtopic) => (
                          <Badge
                            key={subtopic.id}
                            variant="outline"
                            className="text-xs"
                          >
                            {subtopic.name}
                          </Badge>
                        ))}
                        {deck.subtopics.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{deck.subtopics.length - 3} more
                          </Badge>
                        )}
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Saved Public Decks */}
        {savedDecks.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl lg:text-3xl font-bold flex items-center gap-2">
                <Globe className="w-6 h-6 lg:w-7 lg:h-7 text-accent" />
                Saved Public Decks
              </h2>
              <Badge variant="secondary" className="text-sm">
                {savedDecks.length} saved
              </Badge>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
              {savedDecks.map((deck) => (
                <Card
                  key={deck.id}
                  className="shadow-card hover:shadow-elevated transition-all cursor-pointer group border-2 hover:border-accent/50"
                  onClick={() => navigate(`/deck/${deck.id}`)}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-xl group-hover:text-accent transition-colors line-clamp-1">
                          {deck.title}
                        </CardTitle>
                        <CardDescription className="mt-2 line-clamp-2">
                          {deck.description}
                        </CardDescription>
                      </div>
                      <Badge variant="secondary" className="shrink-0 bg-accent/10 text-accent border-accent/20">
                        {deck.card_count} cards
                      </Badge>
                    </div>
                  </CardHeader>
                  {deck.subtopics && deck.subtopics.length > 0 && (
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {deck.subtopics.slice(0, 3).map((subtopic) => (
                          <Badge
                            key={subtopic.id}
                            variant="outline"
                            className="text-xs"
                          >
                            {subtopic.name}
                          </Badge>
                        ))}
                        {deck.subtopics.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{deck.subtopics.length - 3} more
                          </Badge>
                        )}
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default Dashboard;
