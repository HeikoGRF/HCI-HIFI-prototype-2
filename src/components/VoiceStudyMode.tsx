import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { AudioRecorder, encodeAudioForAPI, playAudioData } from "@/utils/RealtimeAudio";

interface VoiceStudyModeProps {
  deckTitle: string;
  flashcards: Array<{ question: string; answer: string }>;
}

const VoiceStudyMode = ({ deckTitle, flashcards }: VoiceStudyModeProps) => {
  const { toast } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcript, setTranscript] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentResponseIdRef = useRef<string | null>(null);

  const startVoiceSession = async () => {
    setIsConnecting(true);
    try {
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Create audio context
      audioContextRef.current = new AudioContext({ sampleRate: 24000 });

      // Build instructions for AI
      const instructions = `You are an AI tutor for "${deckTitle}". Start by asking the first question immediately.

Flashcards (${flashcards.length} total):
${flashcards.map((card, i) => `${i + 1}. Q: ${card.question}\n   A: ${card.answer}`).join('\n\n')}

RULES:
1. START: Ask the first flashcard question immediately
2. Check answers against the provided answer for each question
3. If correct, say "Correct!" and briefly explain why, then ask next question
4. If wrong, explain the right answer using the provided answer text, then move to next question
5. If interrupted, respond to the latest question only`;

      // Connect to voice endpoint with basic instructions
      const wsUrl = `wss://igrpkbrhnqtnsqadozek.functions.supabase.co/realtime-voice?instructions=You are an AI tutor. Wait for flashcard data.`;
      
      console.log('Connecting to voice endpoint');
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = async () => {
        console.log('Connected to voice AI');
        
        // Send full instructions with flashcards via WebSocket
        setTimeout(() => {
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            console.log('Sending flashcard data to AI');
            wsRef.current.send(JSON.stringify({
              type: 'session.update',
              session: {
                instructions: instructions
              }
            }));
          }
        }, 500);
        
        setIsConnected(true);
        setIsConnecting(false);

        // Start recording
        recorderRef.current = new AudioRecorder((audioData) => {
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
              type: 'input_audio_buffer.append',
              audio: encodeAudioForAPI(audioData)
            }));
          }
        });
        await recorderRef.current.start();

        toast({
          title: "Voice session started",
          description: "Start speaking to interact with the AI tutor!",
        });
      };

      wsRef.current.onmessage = async (event) => {
        try {
          const data = JSON.parse(event.data);
          
          // Track response IDs to enable cancellation
          if (data.type === 'response.created') {
            currentResponseIdRef.current = data.response?.id;
          } else if (data.type === 'response.done') {
            currentResponseIdRef.current = null;
          }
          
          // Cancel ongoing response when user starts speaking
          if (data.type === 'input_audio_buffer.speech_started' && currentResponseIdRef.current) {
            console.log('User interrupted, cancelling current response');
            wsRef.current?.send(JSON.stringify({
              type: 'response.cancel'
            }));
            currentResponseIdRef.current = null;
          }
          
          if (data.type === 'response.audio.delta' && audioContextRef.current) {
            const binaryString = atob(data.delta);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            await playAudioData(audioContextRef.current, bytes);
          } else if (data.type === 'conversation.item.input_audio_transcription.completed') {
            setTranscript(prev => [...prev, `You: ${data.transcript}`]);
          } else if (data.type === 'response.audio_transcript.delta') {
            setTranscript(prev => {
              const newTranscript = [...prev];
              if (newTranscript.length > 0 && newTranscript[newTranscript.length - 1].startsWith('AI: ')) {
                newTranscript[newTranscript.length - 1] += data.delta;
              } else {
                newTranscript.push(`AI: ${data.delta}`);
              }
              return newTranscript;
            });
          }
        } catch (error) {
          console.error('Error processing message:', error);
        }
      };

      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        toast({
          title: "Connection error",
          description: "Failed to connect to voice AI.",
          variant: "destructive",
        });
        endVoiceSession();
      };

      wsRef.current.onclose = () => {
        console.log('WebSocket closed');
        endVoiceSession();
      };

    } catch (error: any) {
      console.error('Error starting voice session:', error);
      toast({
        title: "Failed to start",
        description: error.message || "Could not start voice session.",
        variant: "destructive",
      });
      setIsConnecting(false);
    }
  };

  const endVoiceSession = () => {
    recorderRef.current?.stop();
    wsRef.current?.close();
    audioContextRef.current?.close();
    
    recorderRef.current = null;
    wsRef.current = null;
    audioContextRef.current = null;
    
    setIsConnected(false);
    setIsConnecting(false);
  };

  useEffect(() => {
    return () => {
      endVoiceSession();
    };
  }, []);

  return (
    <Card className="border-l-4 border-l-primary">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mic className="w-5 h-5" />
          Voice Study Mode
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col items-center gap-4">
          {!isConnected ? (
            <Button
              onClick={startVoiceSession}
              disabled={isConnecting}
              className="w-full"
              size="lg"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5 mr-2" />
                  Start Voice Session
                </>
              )}
            </Button>
          ) : (
            <Button
              onClick={endVoiceSession}
              variant="destructive"
              className="w-full"
              size="lg"
            >
              <MicOff className="w-5 h-5 mr-2" />
              End Session
            </Button>
          )}
        </div>

        {transcript.length > 0 && (
          <div className="space-y-2 max-h-[400px] overflow-y-auto p-4 rounded-lg bg-muted">
            {transcript.map((line, index) => (
              <div key={index} className={`text-sm ${line.startsWith('You:') ? 'text-primary font-medium' : 'text-foreground'}`}>
                {line}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default VoiceStudyMode;
