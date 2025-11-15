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
    const reviewsChannel = supabase
      .channel('deck-progress-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'flashcard_reviews'
        },
        () => {
          // Reload roadmap data when any review is created or updated
          loadRoadmapData();
        }
      )
      .subscribe();

    // Also subscribe to user_stats changes for XP/level updates
    const statsChannel = supabase
      .channel('deck-stats-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_stats'
        },
        () => {
          // Reload when user stats change
          loadRoadmapData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(reviewsChannel);
      supabase.removeChannel(statsChannel);
    };
  }, [deckId]);

  const loadRoadmapData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUser(user);

      // Get accepted friends
      const { data: friendships } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id")
        .eq("status", "accepted")
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

      if (!friendships || friendships.length === 0) {
        setLoading(false);
        return;
      }

      // Get friend IDs
      const friendIds = friendships.map(f => 
        f.requester_id === user.id ? f.addressee_id : f.requester_id
      );

      // Add current user to the list
      const allUserIds = [user.id, ...friendIds];

      // Load progress for all users
      const progressData = await Promise.all(
        allUserIds.map(userId => loadUserProgress(userId))
      );

      setFriendsProgress(progressData.filter(p => p !== null) as FriendProgress[]);
    } catch (error: any) {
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
      // Get user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("username, avatar_url")
        .eq("id", userId)
        .single();

      // Get user stats
      const { data: stats } = await supabase
        .from("user_stats")
        .select("total_xp, level")
        .eq("user_id", userId)
        .single();

      if (!profile) return null;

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
    // Handle unassigned cards (subtopic_id is null)
    const isUnassigned = subtopicId === 'unassigned';
    
    // Get all flashcards for this subtopic
    let query = supabase
      .from("flashcards")
      .select("id")
      .eq("deck_id", deckId);
    
    if (isUnassigned) {
      query = query.is("subtopic_id", null);
    } else {
      query = query.eq("subtopic_id", subtopicId);
    }
    
    const { data: flashcards } = await query;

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
      <CardHeader className="px-4 sm:px-6 py-4 sm:py-6">
        <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
          <Users className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
          Progress Roadmap
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 sm:space-y-6 px-3 sm:px-6">
        {/* Leaderboard Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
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
                className={`${color.border} ${color.bg} transition-all hover:scale-105 ${index === 2 ? 'col-span-2 sm:col-span-1' : ''}`}
              >
                <CardContent className="pt-3 sm:pt-4 pb-3 sm:pb-4 px-2 sm:px-4 text-center">
                  <div className="flex justify-center mb-1 sm:mb-2">
                    <Trophy className={`h-5 w-5 sm:h-6 sm:w-6 ${color.icon} animate-pulse`} />
                  </div>
                  <p className="font-semibold text-xs sm:text-sm truncate px-1">
                    {friend.user_id === currentUser?.id ? "You" : friend.username}
                  </p>
                  <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                    {Math.round(friend.overall_progress)}%
                  </p>
                  <p className="text-[10px] sm:text-xs text-muted-foreground">
                    Complete
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Chapter Roadmap */}
        <div className="space-y-4 sm:space-y-6">
          {subtopics.map((subtopic, index) => (
            <div key={subtopic.id} className="space-y-2 sm:space-y-3">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs sm:text-sm font-semibold text-primary">
                  {index + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm sm:text-base truncate">{subtopic.name}</h3>
                </div>
              </div>

              {/* Progress for each user */}
              <div className="ml-9 sm:ml-11 space-y-2 sm:space-y-3">
                {sortedProgress.map((friend) => {
                  const progress = friend.subtopics.get(subtopic.id);
                  if (!progress) return null;

                  const isCurrentUser = friend.user_id === currentUser?.id;

                  return (
                    <div
                      key={friend.user_id}
                      className={`p-2 sm:p-3 rounded-lg border ${getStatusColor(
                        progress.status
                      )} transition-all hover:shadow-md ${
                        isCurrentUser ? "ring-2 ring-primary/50" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                          <Avatar className="h-5 w-5 sm:h-6 sm:w-6 ring-2 ring-background flex-shrink-0">
                            <AvatarFallback className="text-[10px] sm:text-xs bg-primary/10">
                              {friend.username.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs sm:text-sm font-medium truncate">
                            {isCurrentUser ? "You" : friend.username}
                          </span>
                          <div className="transition-transform hover:scale-110 flex-shrink-0">
                            {getStatusIcon(progress.status)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                          <Badge variant="outline" className="text-[10px] sm:text-xs px-1.5 sm:px-2">
                            {progress.mastered_cards}/{progress.total_cards}
                          </Badge>
                          <span className="text-xs sm:text-sm font-semibold min-w-[35px] sm:min-w-[40px] text-right">
                            {Math.round(progress.progress_percentage)}%
                          </span>
                        </div>
                      </div>
                      <Progress
                        value={progress.progress_percentage}
                        className="h-1.5 sm:h-2"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Overall Statistics */}
        <div className="pt-3 sm:pt-4 border-t">
          <h3 className="font-semibold mb-2 sm:mb-3 text-sm sm:text-base">Overall Statistics</h3>
          <div className="space-y-1.5 sm:space-y-2">
            {sortedProgress.map((friend) => (
              <div
                key={friend.user_id}
                className="flex items-center justify-between p-2 sm:p-3 rounded hover:bg-muted/50 transition-colors gap-2"
              >
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                  <Avatar className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0">
                    <AvatarFallback className="text-xs sm:text-sm">
                      {friend.username.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-medium truncate">
                      {friend.user_id === currentUser?.id
                        ? "You"
                        : friend.username}
                    </p>
                    <p className="text-[10px] sm:text-xs text-muted-foreground">
                      Level {friend.level} • {friend.total_xp} XP
                    </p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs sm:text-sm font-semibold">
                    {Math.round(friend.overall_progress)}%
                  </p>
                  <p className="text-[10px] sm:text-xs text-muted-foreground">Complete</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
