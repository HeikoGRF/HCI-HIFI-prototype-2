import { Trophy, Star, Flame, BookOpen, Zap, Award, Target } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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

interface AchievementBadgeProps {
  achievement: Achievement;
  size?: "sm" | "md" | "lg";
}

const iconMap = {
  trophy: Trophy,
  star: Star,
  flame: Flame,
  book: BookOpen,
  zap: Zap,
  award: Award,
  target: Target,
};

export const AchievementBadge = ({ achievement, size = "md" }: AchievementBadgeProps) => {
  const Icon = iconMap[achievement.icon];
  const sizeClasses = {
    sm: "w-12 h-12",
    md: "w-16 h-16",
    lg: "w-20 h-20",
  };

  return (
    <Card 
      className={`${achievement.unlocked ? 'border-2 hover:scale-105' : 'opacity-50'} transition-all cursor-pointer group relative overflow-hidden`}
      style={{ borderColor: achievement.unlocked ? achievement.color : undefined }}
    >
      {achievement.unlocked && (
        <div 
          className="absolute inset-0 opacity-10"
          style={{ background: `linear-gradient(135deg, ${achievement.color}20, ${achievement.color}05)` }}
        />
      )}
      <CardContent className="p-3 sm:p-4 flex flex-col items-center gap-2 relative">
        <div 
          className={`${sizeClasses[size]} rounded-full flex items-center justify-center ${achievement.unlocked ? 'animate-pulse' : ''}`}
          style={{ backgroundColor: achievement.unlocked ? `${achievement.color}20` : '#e5e7eb' }}
        >
          <Icon 
            className={`${size === 'sm' ? 'w-6 h-6' : size === 'md' ? 'w-8 h-8' : 'w-10 h-10'}`}
            style={{ color: achievement.unlocked ? achievement.color : '#9ca3af' }}
          />
        </div>
        <div className="text-center">
          <p className="text-xs sm:text-sm font-semibold">{achievement.name}</p>
          <p className="text-[10px] sm:text-xs text-muted-foreground">{achievement.description}</p>
        </div>
        {achievement.progress !== undefined && achievement.maxProgress !== undefined && !achievement.unlocked && (
          <div className="w-full">
            <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
              <span>{achievement.progress}</span>
              <span>{achievement.maxProgress}</span>
            </div>
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
              <div 
                className="h-full transition-all duration-500"
                style={{ 
                  width: `${(achievement.progress / achievement.maxProgress) * 100}%`,
                  backgroundColor: achievement.color 
                }}
              />
            </div>
          </div>
        )}
        {achievement.unlocked && (
          <Badge className="absolute top-2 right-2 text-[10px]" style={{ backgroundColor: achievement.color }}>
            Unlocked!
          </Badge>
        )}
      </CardContent>
    </Card>
  );
};
