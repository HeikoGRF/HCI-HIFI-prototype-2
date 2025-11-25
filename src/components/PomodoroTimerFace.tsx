import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { RotateCcw, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PomodoroTimerFaceProps {
    workMinutes?: number;
    breakMinutes?: number;
    autoStart?: boolean;
    compact?: boolean;
    className?: string;
}

const PomodoroTimerFace = ({
    workMinutes: initialWorkMinutes = 25,
    breakMinutes: initialBreakMinutes = 5,
    autoStart = true,
    compact = false,
    className
}: PomodoroTimerFaceProps) => {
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

    const resetTimer = (e: React.MouseEvent) => {
        e.stopPropagation(); // Prevent toggling when clicking reset
        setIsBreak(false);
        setTimeLeft(workMinutes * 60);
        setIsRunning(true);
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const totalTime = isBreak ? breakMinutes * 60 : workMinutes * 60;
    const progress = ((totalTime - timeLeft) / totalTime) * 100;
    const radius = 24;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    if (compact) {
        return (
            <div
                className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-full border shadow-sm cursor-pointer transition-colors",
                    isBreak ? "bg-accent/10 border-accent text-accent" : "bg-primary/5 border-primary text-primary",
                    className
                )}
                onClick={toggleTimer}
            >
                <Clock className="w-4 h-4" />
                <span className="font-mono font-medium text-sm tabular-nums">
                    {formatTime(timeLeft)}
                </span>
                <Button
                    onClick={resetTimer}
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5 ml-1 hover:bg-transparent hover:text-current opacity-70 hover:opacity-100"
                >
                    <RotateCcw className="w-3 h-3" />
                </Button>
            </div>
        );
    }

    return (
        <div className={cn("relative z-40", className)}>
            <Card
                className={cn(
                    "shadow-lg transition-all hover:shadow-xl cursor-pointer relative overflow-hidden",
                    isBreak ? "border-accent" : "border-primary"
                )}
                onClick={toggleTimer}
            >
                <CardContent className="p-3 flex items-center gap-3">
                    {/* Circular Progress Timer */}
                    <div className="relative w-14 h-14 flex items-center justify-center">
                        {/* Background Circle */}
                        <svg className="w-full h-full transform -rotate-90">
                            <circle
                                cx="28"
                                cy="28"
                                r={radius}
                                className="stroke-muted/20 fill-none"
                                strokeWidth="4"
                            />
                            {/* Progress Circle */}
                            <circle
                                cx="28"
                                cy="28"
                                r={radius}
                                className={cn(
                                    "fill-none transition-all duration-1000 ease-linear",
                                    isBreak ? "stroke-accent" : "stroke-primary"
                                )}
                                strokeWidth="4"
                                strokeDasharray={circumference}
                                strokeDashoffset={strokeDashoffset}
                                strokeLinecap="round"
                            />
                        </svg>

                        {/* Time Text */}
                        <div className="absolute inset-0 flex items-center justify-center">
                            <span className={cn(
                                "text-xs font-bold tabular-nums select-none",
                                isBreak ? "text-accent" : "text-primary"
                            )}>
                                {formatTime(timeLeft)}
                            </span>
                        </div>
                    </div>

                    {/* Controls & Info */}
                    <div className="flex flex-col gap-1">
                        <div className="text-xs font-medium text-muted-foreground select-none">
                            {isRunning ? "Click to Pause" : "Click to Start"}
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                onClick={resetTimer}
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                title="Reset Timer"
                            >
                                <RotateCcw className="w-3 h-3" />
                            </Button>

                            {sessionsCompleted > 0 && (
                                <span className="text-xs text-muted-foreground bg-secondary/20 px-1.5 py-0.5 rounded">
                                    {sessionsCompleted}
                                </span>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default PomodoroTimerFace;
