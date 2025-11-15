import { useMemo } from "react";

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: "trophy" | "star" | "flame" | "book" | "zap" | "award" | "target";
  color: string;
  unlocked: boolean;
  progress?: number;
  maxProgress?: number;
}

interface UserStats {
  current_streak: number;
  longest_streak: number;
  total_xp: number;
  level: number;
}

export const useAchievements = (stats: UserStats | null, totalDecks: number, totalCards: number): Achievement[] => {
  return useMemo(() => {
    if (!stats) return [];

    const achievements: Achievement[] = [
      {
        id: "first_steps",
        name: "First Steps",
        description: "Earn your first XP",
        icon: "star",
        color: "#3b82f6",
        unlocked: stats.total_xp >= 10,
        progress: Math.min(stats.total_xp, 10),
        maxProgress: 10,
      },
      {
        id: "dedicated_learner",
        name: "Dedicated Learner",
        description: "Reach level 5",
        icon: "trophy",
        color: "#f59e0b",
        unlocked: stats.level >= 5,
        progress: stats.level,
        maxProgress: 5,
      },
      {
        id: "knowledge_seeker",
        name: "Knowledge Seeker",
        description: "Reach level 10",
        icon: "trophy",
        color: "#8b5cf6",
        unlocked: stats.level >= 10,
        progress: Math.min(stats.level, 10),
        maxProgress: 10,
      },
      {
        id: "week_warrior",
        name: "Week Warrior",
        description: "Maintain a 7-day streak",
        icon: "flame",
        color: "#ef4444",
        unlocked: stats.longest_streak >= 7,
        progress: Math.min(stats.longest_streak, 7),
        maxProgress: 7,
      },
      {
        id: "consistency_king",
        name: "Consistency King",
        description: "Maintain a 30-day streak",
        icon: "flame",
        color: "#dc2626",
        unlocked: stats.longest_streak >= 30,
        progress: Math.min(stats.longest_streak, 30),
        maxProgress: 30,
      },
      {
        id: "deck_creator",
        name: "Deck Creator",
        description: "Create 5 decks",
        icon: "book",
        color: "#10b981",
        unlocked: totalDecks >= 5,
        progress: Math.min(totalDecks, 5),
        maxProgress: 5,
      },
      {
        id: "card_collector",
        name: "Card Collector",
        description: "Create 100 flashcards",
        icon: "target",
        color: "#06b6d4",
        unlocked: totalCards >= 100,
        progress: Math.min(totalCards, 100),
        maxProgress: 100,
      },
      {
        id: "xp_master",
        name: "XP Master",
        description: "Earn 1000 XP",
        icon: "zap",
        color: "#eab308",
        unlocked: stats.total_xp >= 1000,
        progress: Math.min(stats.total_xp, 1000),
        maxProgress: 1000,
      },
      {
        id: "legendary",
        name: "Legendary",
        description: "Reach level 25",
        icon: "award",
        color: "#a855f7",
        unlocked: stats.level >= 25,
        progress: Math.min(stats.level, 25),
        maxProgress: 25,
      },
    ];

    return achievements.sort((a, b) => {
      // Sort by unlocked status first, then by progress
      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
      if (a.progress && b.progress && a.maxProgress && b.maxProgress) {
        return (b.progress / b.maxProgress) - (a.progress / a.maxProgress);
      }
      return 0;
    });
  }, [stats, totalDecks, totalCards]);
};
