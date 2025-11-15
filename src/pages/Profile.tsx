import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, User, Trophy, Flame, Mail, Zap } from "lucide-react";

export default function Profile() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [decks, setDecks] = useState<any[]>([]);

  useEffect(() => {
    if (userId) {
      loadProfile();
      loadStats();
      loadDecks();
    }
  }, [userId]);

  const loadProfile = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    setProfile(data);
  };

  const loadStats = async () => {
    const { data } = await supabase
      .from("user_stats")
      .select("*")
      .eq("user_id", userId)
      .single();
    setStats(data);
  };

  const loadDecks = async () => {
    const { data } = await supabase
      .from("decks")
      .select("*")
      .eq("user_id", userId)
      .eq("is_public", true);
    setDecks(data || []);
  };

  if (!profile) {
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/95 backdrop-blur shadow-card">
        <div className="container mx-auto px-3 sm:px-4 lg:px-8">
          <div className="flex h-14 sm:h-16 items-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/friends")}
              className="gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Friends</span>
              <span className="sm:hidden">Back</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-3 sm:px-4 lg:px-8 py-4 sm:py-6 lg:py-8">
        {/* Profile Header */}
        <Card className="shadow-card mb-6 sm:mb-8">
          <CardContent className="pt-4 sm:pt-6 px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
              <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-full gradient-primary flex items-center justify-center shadow-glow">
                <User className="h-10 w-10 sm:h-12 sm:w-12 text-white" />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2">{profile.username}</h1>
                {profile.email && (
                  <div className="flex items-center gap-2 text-muted-foreground justify-center sm:justify-start mb-4">
                    <Mail className="h-4 w-4" />
                    <span className="text-sm">{profile.email}</span>
                  </div>
                )}
                {stats && (
                  <div className="flex flex-wrap gap-3 justify-center sm:justify-start">
                    <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                      <Trophy className="h-3 w-3 mr-1" />
                      Level {stats.level}
                    </Badge>
                    <Badge variant="secondary" className="bg-accent/10 text-accent border-accent/20">
                      <Flame className="h-3 w-3 mr-1" />
                      {stats.current_streak} day streak
                    </Badge>
                    <Badge variant="secondary" className="bg-success/10 text-success border-success/20">
                      <Zap className="h-3 w-3 mr-1" />
                      {stats.total_xp} XP
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Statistics Grid */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 mb-8">
            <Card className="shadow-card border-l-4 border-l-primary">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-muted-foreground font-normal">Total XP</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-foreground">{stats.total_xp}</p>
              </CardContent>
            </Card>

            <Card className="shadow-card border-l-4 border-l-accent">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-muted-foreground font-normal">Current Streak</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-foreground">{stats.current_streak}</p>
                <p className="text-xs text-muted-foreground mt-1">days</p>
              </CardContent>
            </Card>

            <Card className="shadow-card border-l-4 border-l-success">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-muted-foreground font-normal">Longest Streak</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-foreground">{stats.longest_streak}</p>
                <p className="text-xs text-muted-foreground mt-1">days</p>
              </CardContent>
            </Card>

            <Card className="shadow-card border-l-4 border-l-primary">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-muted-foreground font-normal">Level</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-foreground">{stats.level}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {currentXP - xpForCurrentLevel} / {xpForNextLevel - xpForCurrentLevel} XP to next
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Public Decks */}
        <Card className="shadow-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl">Public Decks</CardTitle>
              <Badge variant="secondary">{decks.length}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {decks.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No public decks available
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {decks.map((deck) => (
                  <Card
                    key={deck.id}
                    className="shadow-card hover:shadow-elevated transition-all cursor-pointer group border-2 hover:border-primary/50"
                    onClick={() => navigate(`/deck/${deck.id}`)}
                  >
                    <CardHeader>
                      <CardTitle className="text-lg group-hover:text-primary transition-colors">
                        {deck.title}
                      </CardTitle>
                      {deck.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">{deck.description}</p>
                      )}
                    </CardHeader>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
