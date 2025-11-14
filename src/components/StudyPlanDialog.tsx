import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar, Target } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface StudyPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deckId: string;
  existingPlan?: {
    id: string;
    goal_date: string;
    target_mastery_percentage: number;
  } | null;
  onPlanSaved: () => void;
}

export function StudyPlanDialog({
  open,
  onOpenChange,
  deckId,
  existingPlan,
  onPlanSaved,
}: StudyPlanDialogProps) {
  const [goalDate, setGoalDate] = useState(
    existingPlan?.goal_date || new Date().toISOString().split('T')[0]
  );
  const [targetMastery, setTargetMastery] = useState(
    existingPlan?.target_mastery_percentage || 80
  );
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      if (existingPlan) {
        const { error } = await supabase
          .from("study_plans")
          .update({
            goal_date: goalDate,
            target_mastery_percentage: targetMastery,
          })
          .eq("id", existingPlan.id);

        if (error) throw error;
        toast.success("Study plan updated!");
      } else {
        const { error } = await supabase
          .from("study_plans")
          .insert({
            user_id: user.id,
            deck_id: deckId,
            goal_date: goalDate,
            target_mastery_percentage: targetMastery,
          });

        if (error) throw error;
        toast.success("Study plan created!");
      }

      onPlanSaved();
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving study plan:", error);
      toast.error("Failed to save study plan");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {existingPlan ? "Edit Study Plan" : "Create Study Plan"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="goal-date" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Goal Date (e.g., Exam Date)
            </Label>
            <Input
              id="goal-date"
              type="date"
              value={goalDate}
              onChange={(e) => setGoalDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="target-mastery" className="flex items-center gap-2">
              <Target className="h-4 w-4" />
              Target Mastery (%)
            </Label>
            <Input
              id="target-mastery"
              type="number"
              min="1"
              max="100"
              value={targetMastery}
              onChange={(e) => setTargetMastery(Number(e.target.value))}
            />
            <p className="text-sm text-muted-foreground">
              Percentage of cards you want to master by the goal date
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading ? "Saving..." : "Save Plan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
