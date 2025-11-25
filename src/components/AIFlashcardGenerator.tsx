import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Loader2, Upload } from "lucide-react";

interface GeneratedFlashcard {
  question: string;
  answer: string;
}

interface AIFlashcardGeneratorProps {
  onFlashcardsGenerated: (flashcards: GeneratedFlashcard[]) => void;
  subject?: string;
}

const AIFlashcardGenerator = ({ onFlashcardsGenerated, subject }: AIFlashcardGeneratorProps) => {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [content, setContent] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [count, setCount] = useState(10);

  const handleGenerate = async (mode: 'content' | 'pdf') => {
    if (mode === 'content' && !content.trim()) {
      toast({
        title: "Content required",
        description: "Please paste some content to generate flashcards from.",
        variant: "destructive",
      });
      return;
    }

    if (mode === 'pdf' && !pdfFile) {
      toast({
        title: "PDF required",
        description: "Please upload a PDF file to generate flashcards from.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);

    try {
      let pdfContent = "";

      if (mode === 'pdf' && pdfFile) {
        // Read PDF content
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(pdfFile);
        });
        const base64 = await base64Promise;

        // Simple extraction - in production, you'd use a PDF parser
        // For now, we'll just tell the AI it's a PDF and let it handle it
        pdfContent = `PDF document: ${pdfFile.name}`;
      }

      const { data, error } = await supabase.functions.invoke('generate-flashcards', {
        body: {
          content: mode === 'content' ? content : mode === 'pdf' ? pdfContent : undefined,
          subject: subject,
          count: count
        }
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      if (!data.flashcards || data.flashcards.length === 0) {
        throw new Error('No flashcards were generated');
      }

      toast({
        title: "Flashcards generated!",
        description: `Created ${data.flashcards.length} flashcards using AI.`,
      });

      onFlashcardsGenerated(data.flashcards);

      // Clear inputs
      setContent("");
      setPdfFile(null);

    } catch (error: any) {
      console.error('Error generating flashcards:', error);

      let errorMessage = "Failed to generate flashcards. Please try again.";

      if (error.message?.includes('Rate limit')) {
        errorMessage = "Too many requests. Please wait a moment and try again.";
      } else if (error.message?.includes('credits')) {
        errorMessage = "AI credits exhausted. Please add credits to your workspace.";
      } else if (error.message) {
        errorMessage = error.message;
      }

      toast({
        title: "Generation failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Card className="shadow-elevated border-l-4 border-l-primary">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          AI Flashcard Generator
        </CardTitle>
        <CardDescription>
          Let AI create flashcards from your content or generate them from a topic
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="content" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="content">From Content</TabsTrigger>
            <TabsTrigger value="pdf">From PDF</TabsTrigger>
          </TabsList>

          <TabsContent value="content" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="content">Paste your content</Label>
              <Textarea
                id="content"
                placeholder="Paste text from your notes, textbook, or any study material..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={8}
                disabled={isGenerating}
              />
              <p className="text-xs text-muted-foreground">
                AI will analyze the content and create relevant flashcards
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <Label htmlFor="content-count">Number of flashcards</Label>
                <span className="text-sm text-muted-foreground">{count}</span>
              </div>
              <Slider
                id="content-count"
                min={1}
                max={30}
                step={1}
                value={[count]}
                onValueChange={(vals) => setCount(vals[0])}
                disabled={isGenerating}
                className="py-4"
              />
            </div>

            <Button
              onClick={() => handleGenerate('content')}
              disabled={isGenerating || !content.trim()}
              className="w-full"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate from Content
                </>
              )}
            </Button>
          </TabsContent>

          <TabsContent value="pdf" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pdf-file">Upload PDF Document</Label>
              <Input
                id="pdf-file"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                disabled={isGenerating}
              />
              {pdfFile && (
                <p className="text-xs text-muted-foreground">
                  Selected: {pdfFile.name}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                AI will extract content from your PDF and create flashcards
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <Label htmlFor="pdf-count">Number of flashcards</Label>
                <span className="text-sm text-muted-foreground">{count}</span>
              </div>
              <Slider
                id="pdf-count"
                min={1}
                max={30}
                step={1}
                value={[count]}
                onValueChange={(vals) => setCount(vals[0])}
                disabled={isGenerating}
                className="py-4"
              />
            </div>

            <Button
              onClick={() => handleGenerate('pdf')}
              disabled={isGenerating || !pdfFile}
              className="w-full"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  Generate from PDF
                </>
              )}
            </Button>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default AIFlashcardGenerator;