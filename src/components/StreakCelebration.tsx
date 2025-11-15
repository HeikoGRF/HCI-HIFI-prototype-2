import { useEffect, useState } from "react";
import { Flame } from "lucide-react";

interface StreakCelebrationProps {
  streak: number;
  milestone: number; // e.g., 7, 30, 100
  show: boolean;
  onComplete?: () => void;
}

export const StreakCelebration = ({ streak, milestone, show, onComplete }: StreakCelebrationProps) => {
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

  const messages: Record<number, string> = {
    7: "One week strong! 🔥",
    30: "A whole month! You're unstoppable! 🚀",
    100: "Century club! You're a legend! 👑",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm animate-in fade-in" />
      
      <div className="relative animate-in zoom-in-95 fade-in duration-500">
        <div className="bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 p-8 rounded-2xl shadow-2xl text-white text-center min-w-[300px]">
          <div className="relative inline-block mb-4">
            <Flame className="w-20 h-20 animate-bounce" />
            <div className="absolute -top-2 -right-2 bg-white text-red-500 rounded-full w-10 h-10 flex items-center justify-center font-bold text-lg shadow-lg">
              {streak}
            </div>
          </div>
          <h2 className="text-3xl font-bold mb-2">{milestone}-Day Streak!</h2>
          <p className="text-lg">{messages[milestone] || "Amazing dedication!"}</p>
        </div>
      </div>
    </div>
  );
};
