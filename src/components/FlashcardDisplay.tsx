import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RotateCw } from "lucide-react";

interface FlashcardDisplayProps {
  question: string;
  answer: string;
  isFlipped?: boolean;
  onFlip?: (isShowingAnswer: boolean) => void;
  showFlipButton?: boolean;
}

const FlashcardDisplay = ({
  question,
  answer,
  isFlipped: controlledFlipped,
  onFlip,
  showFlipButton = true
}: FlashcardDisplayProps) => {
  const [internalFlipped, setInternalFlipped] = useState(false);
  const isFlipped = controlledFlipped !== undefined ? controlledFlipped : internalFlipped;

  useEffect(() => {
    if (controlledFlipped !== undefined) {
      setInternalFlipped(controlledFlipped);
    }
  }, [controlledFlipped]);

  const handleFlip = () => {
    const newState = !isFlipped;
    if (controlledFlipped === undefined) {
      setInternalFlipped(newState);
    }
    onFlip?.(newState);
  };

  return (
    <div className="perspective-1000">
      <Card
        className={`
          relative w-full h-80 cursor-pointer transition-all duration-500 shadow-elevated rounded-2xl
          ${isFlipped ? 'rotate-y-180' : ''}
        `}
        onClick={handleFlip}
        style={{
          transformStyle: 'preserve-3d',
          transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)'
        }}
      >
        {/* Front - Question */}
        <CardContent
          className="absolute inset-0 flex flex-col items-center justify-center p-8 backface-hidden rounded-2xl"
          style={{ backfaceVisibility: 'hidden' }}
        >
          <div className="text-sm text-muted-foreground mb-4 flex items-center gap-2">
            <RotateCw className="w-4 h-4" />
            Click to reveal answer
          </div>
          <div className="text-2xl font-medium text-center">
            {question}
          </div>
          <div className="absolute bottom-6 text-sm text-muted-foreground">
            Question
          </div>
        </CardContent>

        {/* Back - Answer */}
        <CardContent
          className="absolute inset-0 flex flex-col items-center justify-center p-8 backface-hidden gradient-primary text-white rounded-2xl"
          style={{
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)'
          }}
        >
          <div className="text-sm opacity-90 mb-4 flex items-center gap-2">
            <RotateCw className="w-4 h-4" />
            Click to see question
          </div>
          <div className="text-2xl font-medium text-center">
            {answer}
          </div>
          <div className="absolute bottom-6 text-sm opacity-90">
            Answer
          </div>
        </CardContent>
      </Card>

      {showFlipButton && (
        <div className="text-center mt-4">
          <Button
            onClick={handleFlip}
            variant="outline"
            size="sm"
            className="gap-2"
          >
            <RotateCw className="w-4 h-4" />
            {isFlipped ? 'Show Question' : 'Show Answer'}
          </Button>
        </div>
      )}
    </div>
  );
};

export default FlashcardDisplay;