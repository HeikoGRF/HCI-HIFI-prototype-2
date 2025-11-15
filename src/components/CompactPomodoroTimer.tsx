import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Play, Pause, Square, RotateCcw, Clock, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface CompactPomodoroTimerProps {
  workMinutes?: number;
  breakMinutes?: number;
  autoStart?: boolean;
}

const CompactPomodoroTimer = ({ 
  workMinutes: initialWorkMinutes = 25, 
  breakMinutes: initialBreakMinutes = 5,
  autoStart = true 
}: CompactPomodoroTimerProps) => {
  const { toast } = useToast();
  const [workMinutes, setWorkMinutes] = useState(initialWorkMinutes);
  const [breakMinutes, setBreakMinutes] = useState(initialBreakMinutes);
  const [timeLeft, setTimeLeft] = useState(initialWorkMinutes * 60);
  const [isRunning, setIsRunning] = useState(autoStart);
  const [isBreak, setIsBreak] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);

  // Update timer when work minutes change
  useEffect(() => {
    if (!isBreak && !isRunning) {
      setTimeLeft(workMinutes * 60);
    }
  }, [workMinutes, isBreak, isRunning]);

  // Auto-start on mount
  useEffect(() => {
    if (autoStart) {
      setIsRunning(true);
    }
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      handleTimerComplete();
    }

    return () => clearInterval(interval);
  }, [isRunning, timeLeft]);

  const handleTimerComplete = () => {
    setIsRunning(false);
    
    if (!isBreak) {
      setSessionsCompleted(prev => prev + 1);
      toast({
        title: "Focus session complete!",
        description: "Time for a short break. Great work!",
      });
      
      setIsBreak(true);
      setTimeLeft(breakMinutes * 60);
      setIsRunning(true); // Auto-start break
    } else {
      toast({
        title: "Break over!",
        description: "Ready for another session?",
      });
      
      setIsBreak(false);
      setTimeLeft(workMinutes * 60);
    }
  };

  const toggleTimer = () => {
    setIsRunning(!isRunning);
  };

  const stopTimer = () => {
    setIsRunning(false);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setIsBreak(false);
    setTimeLeft(workMinutes * 60);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed top-20 right-4 z-40">
      <Card className={`shadow-lg ${isBreak ? 'border-accent' : 'border-primary'} transition-all hover:shadow-xl`}>
        <CardContent className="p-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Clock className={`w-4 h-4 ${isBreak ? 'text-accent' : 'text-primary'}`} />
              <div className={`text-lg font-bold tabular-nums ${isBreak ? 'text-accent' : 'text-primary'}`}>
                {formatTime(timeLeft)}
              </div>
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                onClick={toggleTimer}
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title={isRunning ? "Pause" : "Play"}
              >
                {isRunning ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </Button>
              
              <Button
                onClick={stopTimer}
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title="Stop Timer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </Button>
              
              <Button
                onClick={resetTimer}
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title="Reset Timer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </Button>
            </div>
            
            {sessionsCompleted > 0 && (
              <div className="text-xs text-muted-foreground px-2 py-1 rounded bg-secondary/20">
                {sessionsCompleted}
              </div>
            )}
          </div>
          
          {isBreak && (
            <div className="text-xs text-center text-accent mt-1">
              Break time ☕
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CompactPomodoroTimer;