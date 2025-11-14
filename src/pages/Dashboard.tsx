import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Flame, Trophy, BookOpen, Plus, LogOut, Zap, Target, BarChart3, FolderOpen, Play, Users, Globe } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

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
      // Load user stats
      const { data: statsData } = await supabase
        .from("user_stats")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (statsData) {
        setStats(statsData);
      }

      // Load user's own decks with card count and subtopics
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
        // Load subtopics for each deck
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

      // Load saved public decks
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
    } catch (error: any) {
      toast({
        title: "Error loading data",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast({
      title: "Signed out",
      description: "See you next time!",
    });
    navigate("/auth");
  };

  const xpForNextLevel = stats ? stats.level * 100 : 100;
  const xpProgress = stats ? (stats.total_xp % 100) : 0;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card shadow-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-2xl font-bold">FlashMind</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="icon" onClick={() => navigate("/statistics")}>
              <BarChart3 className="w-5 h-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleSignOut}>
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="shadow-card border-l-4 border-l-accent">
            <CardHeader className="pb-3">
              <CardDescription className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-accent" />
                Current Streak
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{stats?.current_streak || 0}</div>
              <p className="text-sm text-muted-foreground mt-1">
                Best: {stats?.longest_streak || 0} days
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-card border-l-4 border-l-primary">
            <CardHeader className="pb-3">
              <CardDescription className="flex items-center gap-2">
                <Target className="w-4 h-4 text-primary" />
                Level
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{stats?.level || 1}</div>
              <div className="mt-3 space-y-2">
                <Progress value={xpProgress} className="h-2" />
                <p className="text-xs text-muted-foreground">
                  {xpProgress}/{xpForNextLevel} XP
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card border-l-4 border-l-secondary">
            <CardHeader className="pb-3">
              <CardDescription className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-secondary" />
                Total XP
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{stats?.total_xp || 0}</div>
              <p className="text-sm text-muted-foreground mt-1">
                Keep learning!
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Decks Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold">My Decks</h2>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => navigate("/public-decks")} className="gap-2">
                <Globe className="w-4 h-4" />
                Browse Public Decks
              </Button>
              <Button variant="outline" onClick={() => navigate("/friends")} className="gap-2">
                <Users className="w-4 h-4" />
                Friends
              </Button>
              <Button onClick={() => navigate("/deck/new")} className="gap-2">
                <Plus className="w-4 h-4" />
                New Deck
              </Button>
            </div>
          </div>

          {decks.length === 0 ? (
            <Card className="shadow-card">
              <CardContent className="py-12 text-center">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <BookOpen className="w-8 h-8 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-2">No decks yet</h3>
                <p className="text-muted-foreground mb-4">
                  Create your first deck to start learning
                </p>
                <Button onClick={() => navigate("/deck/new")}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Deck
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {decks.map((deck) => (
                <Card
                  key={deck.id}
                  className="shadow-card hover:shadow-elevated transition-shadow"
                >
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Zap className="w-5 h-5 text-primary" />
                      {deck.title}
                    </CardTitle>
                    {deck.description && (
                      <CardDescription>{deck.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between text-sm mb-3">
                      <span className="text-muted-foreground">
                        {deck.card_count} cards
                      </span>
                      {deck.subtopics && deck.subtopics.length > 0 && (
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <FolderOpen className="w-4 h-4" />
                          {deck.subtopics.length} topics
                        </span>
                      )}
                    </div>

                    {deck.subtopics && deck.subtopics.length > 0 && (
                      <Accordion type="single" collapsible className="mb-3">
                        <AccordionItem value="subtopics" className="border-0">
                          <AccordionTrigger className="py-2 text-sm hover:no-underline">
                            View Subtopics
                          </AccordionTrigger>
                          <AccordionContent>
                            <div className="space-y-1 pt-1">
                              {deck.subtopics.map((subtopic) => (
                                <div key={subtopic.id} className="text-sm text-muted-foreground pl-2 py-1">
                                  • {subtopic.name}
                                </div>
                              ))}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    )}

                    <Button 
                      size="sm" 
                      onClick={() => navigate(`/deck/${deck.id}`)}
                      className="w-full"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Open Deck
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {savedDecks.length > 0 && (
            <div className="mt-8">
              <h2 className="text-2xl font-bold mb-4">Saved Public Decks</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedDecks.map((deck) => (
                  <Card
                    key={deck.id}
                    className="shadow-card hover:shadow-elevated transition-shadow"
                  >
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-secondary" />
                        {deck.title}
                      </CardTitle>
                      {deck.description && (
                        <CardDescription>{deck.description}</CardDescription>
                      )}
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between text-sm mb-3">
                        <span className="text-muted-foreground">
                          {deck.card_count} cards
                        </span>
                      </div>
                      <Button
                        onClick={() => navigate(`/deck/${deck.id}`)}
                        className="w-full gap-2"
                        variant="outline"
                      >
                        <Play className="w-4 h-4" />
                        View Deck
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;