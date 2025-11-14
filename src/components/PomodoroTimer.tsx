import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Play, Pause, RotateCcw, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface PomodoroTimerProps {
  onSessionComplete?: () => void;
}

const PomodoroTimer = ({ onSessionComplete }: PomodoroTimerProps) => {
  const { toast } = useToast();
  const [workMinutes, setWorkMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [timeLeft, setTimeLeft] = useState(workMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);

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
      // Work session completed
      setSessionsCompleted(prev => prev + 1);
      toast({
        title: "Work session complete!",
        description: "Time for a break. Great job!",
      });
      onSessionComplete?.();
      
      // Start break
      setIsBreak(true);
      setTimeLeft(breakMinutes * 60);
    } else {
      // Break completed
      toast({
        title: "Break over!",
        description: "Ready for another session?",
      });
      
      // Start work session
      setIsBreak(false);
      setTimeLeft(workMinutes * 60);
    }
  };

  const toggleTimer = () => {
    setIsRunning(!isRunning);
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

  const totalTime = isBreak ? breakMinutes * 60 : workMinutes * 60;
  const progress = ((totalTime - timeLeft) / totalTime) * 100;

  return (
    <Card className={`shadow-card ${isBreak ? 'border-l-4 border-l-accent' : 'border-l-4 border-l-primary'}`}>
      <CardContent className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Clock className={`w-5 h-5 ${isBreak ? 'text-accent' : 'text-primary'}`} />
          <h3 className="font-semibold">
            {isBreak ? 'Break Time' : 'Focus Session'}
          </h3>
          <span className="ml-auto text-sm text-muted-foreground">
            {sessionsCompleted} completed
          </span>
        </div>

        <div className="text-center mb-4">
          <div className={`text-5xl font-bold mb-2 ${isBreak ? 'text-accent' : 'text-primary'}`}>
            {formatTime(timeLeft)}
          </div>
          <Progress 
            value={progress} 
            className="h-2" 
          />
        </div>

        <div className="flex gap-2 justify-center">
          <Button
            onClick={toggleTimer}
            variant={isRunning ? "secondary" : "default"}
            size="sm"
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4 mr-2" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Start
              </>
            )}
          </Button>
          <Button
            onClick={resetTimer}
            variant="outline"
            size="sm"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset
          </Button>
        </div>

        {!isRunning && !isBreak && (
          <div className="mt-4 text-center text-sm text-muted-foreground">
            Press start to begin a {workMinutes} minute focus session
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default PomodoroTimer;