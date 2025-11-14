import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";

interface AITutorProps {
  question: string;
  answer: string;
}

const AITutor = ({ question, answer }: AITutorProps) => {
  const { toast } = useToast();
  const [userQuery, setUserQuery] = useState("");
  const [tutorResponse, setTutorResponse] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleAskTutor = async () => {
    if (!userQuery.trim()) {
      toast({
        title: "Enter a question",
        description: "Ask the AI tutor anything about this concept.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-tutor', {
        body: {
          question,
          answer,
          userQuery
        }
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      setTutorResponse(data.response);
      setUserQuery("");
    } catch (error: any) {
      console.error('Error asking tutor:', error);
      toast({
        title: "Tutor unavailable",
        description: error.message || "Failed to get response from AI tutor.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExplainAnswer = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-tutor', {
        body: {
          question,
          answer,
          userQuery: "Can you explain this answer in simple terms?"
        }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setTutorResponse(data.response);
    } catch (error: any) {
      console.error('Error explaining:', error);
      toast({
        title: "Explanation unavailable",
        description: error.message || "Failed to get explanation.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-l-4 border-l-accent">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="w-5 h-5 text-accent" />
          AI Tutor
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button
            onClick={handleExplainAnswer}
            disabled={isLoading}
            variant="outline"
            size="sm"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Explain Answer"}
          </Button>
        </div>

        <div className="space-y-2">
          <Textarea
            placeholder="Ask the AI tutor anything about this concept..."
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            className="min-h-[80px]"
          />
          <Button
            onClick={handleAskTutor}
            disabled={isLoading || !userQuery.trim()}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Thinking...
              </>
            ) : (
              "Ask Tutor"
            )}
          </Button>
        </div>

        {tutorResponse && (
          <div className="p-4 rounded-lg bg-muted prose prose-sm max-w-none dark:prose-invert">
            <ReactMarkdown>{tutorResponse}</ReactMarkdown>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AITutor;
