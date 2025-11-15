import { useEffect, useState } from "react";
import { Trophy, Star } from "lucide-react";

interface LevelUpCelebrationProps {
  level: number;
  show: boolean;
  onComplete?: () => void;
}

export const LevelUpCelebration = ({ level, show, onComplete }: LevelUpCelebrationProps) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (show) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        onComplete?.();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [show, onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm animate-in fade-in" />
      
      {/* Celebration Content */}
      <div className="relative animate-in zoom-in-95 fade-in duration-500">
        <div className="relative">
          {/* Sparkles effect */}
          {[...Array(8)].map((_, i) => (
            <Star
              key={i}
              className="absolute w-4 h-4 text-yellow-400 animate-ping"
              style={{
                top: `${Math.cos((i * Math.PI * 2) / 8) * 100 + 50}%`,
                left: `${Math.sin((i * Math.PI * 2) / 8) * 100 + 50}%`,
                animationDelay: `${i * 0.1}s`,
                animationDuration: '1s'
              }}
            />
          ))}
          
          {/* Main card */}
          <div className="bg-gradient-to-br from-primary via-secondary to-accent p-8 rounded-2xl shadow-2xl text-white text-center min-w-[300px]">
            <Trophy className="w-16 h-16 mx-auto mb-4 animate-bounce" />
            <h2 className="text-3xl font-bold mb-2">Level Up!</h2>
            <p className="text-lg">You've reached Level {level}</p>
            <div className="mt-4 text-sm opacity-90">Keep up the great work! 🎉</div>
          </div>
        </div>
      </div>
    </div>
  );
};
