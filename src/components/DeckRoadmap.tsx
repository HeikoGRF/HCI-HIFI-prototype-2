import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Users, User, Trophy, CheckCircle2, Circle, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface SubtopicProgress {
  subtopic_id: string;
  subtopic_name: string;
  total_cards: number;
  mastered_cards: number;
  progress_percentage: number;
  status: "not-started" | "in-progress" | "mastered";
}

interface FriendProgress {
  user_id: string;
  username: string;
  avatar_url?: string;
  overall_progress: number;
  subtopics: Map<string, SubtopicProgress>;
  total_xp: number;
  level: number;
}

interface DeckRoadmapProps {
  deckId: string;
  subtopics: Array<{ id: string; name: string }>;
}

export default function DeckRoadmap({ deckId, subtopics }: DeckRoadmapProps) {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [friendsProgress, setFriendsProgress] = useState<FriendProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRoadmapData();

    // Set up real-time subscription for flashcard reviews
    const channel = supabase
      .channel('deck-progress-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'flashcard_reviews'
        },
        (payload) => {
          console.log('Progress update detected:', payload);
          // Reload roadmap data when any review is created or updated
          loadRoadmapData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [deckId]);

  const loadRoadmapData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log("DeckRoadmap: No user found");
        return;
      }
      setCurrentUser(user);
      console.log("DeckRoadmap: Current user:", user.id);

      // Get accepted friends
      const { data: friendships, error: friendshipsError } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id")
        .eq("status", "accepted")
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

      console.log("DeckRoadmap: Friendships:", friendships, "Error:", friendshipsError);

      if (!friendships || friendships.length === 0) {
        console.log("DeckRoadmap: No friendships found");
        setLoading(false);
        return;
      }

      // Get friend IDs
      const friendIds = friendships.map(f => 
        f.requester_id === user.id ? f.addressee_id : f.requester_id
      );

      console.log("DeckRoadmap: Friend IDs:", friendIds);

      // Add current user to the list
      const allUserIds = [user.id, ...friendIds];

      // Load progress for all users
      const progressData = await Promise.all(
        allUserIds.map(userId => loadUserProgress(userId))
      );

      console.log("DeckRoadmap: Loaded progress data:", progressData);

      const filtered = progressData.filter(p => p !== null) as FriendProgress[];
      console.log("DeckRoadmap: Filtered progress:", filtered);
      
      setFriendsProgress(filtered);
    } catch (error: any) {
      console.error("DeckRoadmap: Error loading roadmap:", error);
      toast({
        title: "Error loading roadmap",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadUserProgress = async (userId: string): Promise<FriendProgress | null> => {
    try {
      console.log("DeckRoadmap: Loading progress for user:", userId);
      
      // Get user profile
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("username, avatar_url")
        .eq("id", userId)
        .single();

      console.log("DeckRoadmap: Profile data:", profile, "Error:", profileError);

      // Get user stats
      const { data: stats, error: statsError } = await supabase
        .from("user_stats")
        .select("total_xp, level")
        .eq("user_id", userId)
        .single();

      console.log("DeckRoadmap: Stats data:", stats, "Error:", statsError);

      if (!profile) {
        console.log("DeckRoadmap: No profile found for user:", userId);
        return null;
      }

      // Calculate progress for each subtopic
      const subtopicProgressMap = new Map<string, SubtopicProgress>();

      for (const subtopic of subtopics) {
        const progress = await calculateSubtopicProgress(userId, subtopic.id);
        subtopicProgressMap.set(subtopic.id, {
          subtopic_id: subtopic.id,
          subtopic_name: subtopic.name,
          ...progress,
        });
      }

      // Calculate overall progress
      const totalCards = Array.from(subtopicProgressMap.values()).reduce(
        (sum, s) => sum + s.total_cards,
        0
      );
      const masteredCards = Array.from(subtopicProgressMap.values()).reduce(
        (sum, s) => sum + s.mastered_cards,
        0
      );
      const overallProgress = totalCards > 0 ? (masteredCards / totalCards) * 100 : 0;

      return {
        user_id: userId,
        username: profile.username || "Unknown",
        avatar_url: profile.avatar_url,
        overall_progress: overallProgress,
        subtopics: subtopicProgressMap,
        total_xp: stats?.total_xp || 0,
        level: stats?.level || 1,
      };
    } catch (error) {
      console.error("Error loading user progress:", error);
      return null;
    }
  };

  const calculateSubtopicProgress = async (userId: string, subtopicId: string) => {
    // Get all flashcards for this subtopic
    const { data: flashcards } = await supabase
      .from("flashcards")
      .select("id")
      .eq("deck_id", deckId)
      .eq("subtopic_id", subtopicId);

    const totalCards = flashcards?.length || 0;
    if (totalCards === 0) {
      return {
        total_cards: 0,
        mastered_cards: 0,
        progress_percentage: 0,
        status: "not-started" as const,
      };
    }

    // Get flashcard reviews for this user
    const flashcardIds = flashcards?.map(f => f.id) || [];
    const { data: reviews } = await supabase
      .from("flashcard_reviews")
      .select("flashcard_id, repetitions, ease_factor")
      .eq("user_id", userId)
      .in("flashcard_id", flashcardIds);

    // Count mastered cards (repetitions >= 2 and ease_factor >= 2.5)
    const masteredCards =
      reviews?.filter(r => r.repetitions >= 2 && r.ease_factor >= 2.5).length || 0;

    const progressPercentage = (masteredCards / totalCards) * 100;

    let status: "not-started" | "in-progress" | "mastered";
    if (masteredCards === 0) {
      status = "not-started";
    } else if (masteredCards === totalCards) {
      status = "mastered";
    } else {
      status = "in-progress";
    }

    return {
      total_cards: totalCards,
      mastered_cards: masteredCards,
      progress_percentage: progressPercentage,
      status,
    };
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "mastered":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "in-progress":
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <Circle className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "mastered":
        return "bg-green-50 dark:bg-green-950 border-green-400 dark:border-green-600";
      case "in-progress":
        return "bg-yellow-50 dark:bg-yellow-950 border-yellow-400 dark:border-yellow-600";
      default:
        return "bg-muted/50 border-muted-foreground/20";
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        </CardContent>
      </Card>
    );
  }

  if (friendsProgress.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">
            Add friends to see their progress on this deck!
          </p>
        </CardContent>
      </Card>
    );
  }

  // Sort by overall progress (highest first)
  const sortedProgress = [...friendsProgress].sort(
    (a, b) => b.overall_progress - a.overall_progress
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          Progress Roadmap
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Leaderboard Summary */}
        <div className="grid grid-cols-3 gap-4">
          {sortedProgress.slice(0, 3).map((friend, index) => {
            const colors = [
              { border: "border-yellow-400", bg: "bg-yellow-50 dark:bg-yellow-950", icon: "text-yellow-500" },
              { border: "border-gray-400", bg: "bg-gray-50 dark:bg-gray-900", icon: "text-gray-400" },
              { border: "border-orange-400", bg: "bg-orange-50 dark:bg-orange-950", icon: "text-orange-500" }
            ];
            const color = colors[index];

            return (
              <Card
                key={friend.user_id}
                className={`${color.border} ${color.bg} transition-all hover:scale-105`}
              >
                <CardContent className="pt-4 text-center">
                  <div className="flex justify-center mb-2">
                    <Trophy className={`h-6 w-6 ${color.icon} animate-pulse`} />
                  </div>
                  <p className="font-semibold text-sm truncate">
                    {friend.user_id === currentUser?.id ? "You" : friend.username}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {Math.round(friend.overall_progress)}% Complete
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Chapter Roadmap */}
        <div className="space-y-6">
          {subtopics.map((subtopic, index) => (
            <div key={subtopic.id} className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                  {index + 1}
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">{subtopic.name}</h3>
                </div>
              </div>

              {/* Progress for each user */}
              <div className="ml-11 space-y-3">
                {sortedProgress.map((friend) => {
                  const progress = friend.subtopics.get(subtopic.id);
                  if (!progress) return null;

                  const isCurrentUser = friend.user_id === currentUser?.id;

                  return (
                    <div
                      key={friend.user_id}
                      className={`p-3 rounded-lg border ${getStatusColor(
                        progress.status
                      )} transition-all hover:shadow-md ${
                        isCurrentUser ? "ring-2 ring-primary/50" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-6 w-6 ring-2 ring-background">
                            <AvatarFallback className="text-xs bg-primary/10">
                              {friend.username.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-medium">
                            {isCurrentUser ? "You" : friend.username}
                          </span>
                          <div className="transition-transform hover:scale-110">
                            {getStatusIcon(progress.status)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            {progress.mastered_cards}/{progress.total_cards}
                          </Badge>
                          <span className="text-xs font-semibold">
                            {Math.round(progress.progress_percentage)}%
                          </span>
                        </div>
                      </div>
                      <Progress
                        value={progress.progress_percentage}
                        className="h-2"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Overall Statistics */}
        <div className="pt-4 border-t">
          <h3 className="font-semibold mb-3">Overall Statistics</h3>
          <div className="space-y-2">
            {sortedProgress.map((friend) => (
              <div
                key={friend.user_id}
                className="flex items-center justify-between p-2 rounded hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>
                      {friend.username.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">
                      {friend.user_id === currentUser?.id
                        ? "You"
                        : friend.username}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Level {friend.level} • {friend.total_xp} XP
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">
                    {Math.round(friend.overall_progress)}%
                  </p>
                  <p className="text-xs text-muted-foreground">Complete</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
