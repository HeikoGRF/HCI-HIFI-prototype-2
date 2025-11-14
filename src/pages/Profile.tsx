import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, User, Trophy, Flame } from "lucide-react";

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

  if (!profile) return <div className="p-6">Loading...</div>;

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto">
        <Button variant="ghost" size="icon" onClick={() => navigate("/friends")} className="mb-6">
          <ArrowLeft className="h-5 w-5" />
        </Button>

        <Card className="p-8 mb-6">
          <div className="flex items-center gap-6">
            <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-12 w-12 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold mb-2">{profile.username}</h1>
              {stats && (
                <div className="flex gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4" />
                    <span>Level {stats.level}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4" />
                    <span>{stats.current_streak} day streak</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>

        {stats && (
          <Card className="p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">Statistics</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total XP</p>
                <p className="text-2xl font-bold">{stats.total_xp}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Longest Streak</p>
                <p className="text-2xl font-bold">{stats.longest_streak} days</p>
              </div>
            </div>
          </Card>
        )}

        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">Public Decks ({decks.length})</h2>
          <div className="space-y-3">
            {decks.map((deck) => (
              <div
                key={deck.id}
                className="p-4 border rounded-lg hover:border-primary transition-colors cursor-pointer"
                onClick={() => navigate(`/deck/${deck.id}`)}
              >
                <h3 className="font-medium">{deck.title}</h3>
                {deck.description && (
                  <p className="text-sm text-muted-foreground mt-1">{deck.description}</p>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
