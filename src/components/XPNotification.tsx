import { useEffect, useState } from "react";
import { Zap } from "lucide-react";

interface XPNotificationProps {
  xp: number;
  show: boolean;
  onComplete?: () => void;
}

export const XPNotification = ({ xp, show, onComplete }: XPNotificationProps) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (show) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        onComplete?.();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [show, onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed top-24 right-4 z-50 animate-in slide-in-from-right-5 fade-in duration-300">
      <div className="bg-gradient-to-r from-primary to-secondary text-white px-4 py-2 rounded-lg shadow-glow flex items-center gap-2 animate-bounce">
        <Zap className="w-5 h-5" />
        <span className="font-bold">+{xp} XP</span>
      </div>
    </div>
  );
};
