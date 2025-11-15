import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');

serve(async (req) => {
  const url = new URL(req.url);
  
  if (req.headers.get("upgrade") !== "websocket") {
    return new Response("Expected websocket connection", { status: 400 });
  }

  const { socket, response } = Deno.upgradeWebSocket(req);
  
  let openAIWs: WebSocket | null = null;

  socket.onopen = async () => {
    console.log("Client connected");
    
    const instructions = url.searchParams.get("instructions") || "You are a helpful AI tutor helping a student study flashcards. Ask them questions from the flashcard deck and evaluate their answers. Be encouraging and provide hints if they struggle.";
    
    // Connect to OpenAI Realtime API
    // Note: WebSocket in Deno doesn't support custom headers, so we pass auth via URL
    const openAIUrl = `wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-10-01`;
    
    console.log("Connecting to OpenAI Realtime API...");
    
    // Create WebSocket with protocols array for authentication
    openAIWs = new WebSocket(openAIUrl, [
      "realtime",
      `openai-insecure-api-key.${OPENAI_API_KEY}`,
      "openai-beta.realtime-v1"
    ]);

    openAIWs.onopen = () => {
      console.log("Connected to OpenAI");
    };

    openAIWs.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        // Send session.update after receiving session.created
        if (data.type === "session.created") {
          console.log("Session created, sending configuration");
          openAIWs?.send(JSON.stringify({
            type: "session.update",
            session: {
              modalities: ["text", "audio"],
              instructions: instructions,
              voice: "alloy",
              input_audio_format: "pcm16",
              output_audio_format: "pcm16",
              input_audio_transcription: {
                model: "whisper-1"
              },
              turn_detection: {
                type: "server_vad",
                threshold: 0.5,
                prefix_padding_ms: 300,
                silence_duration_ms: 800
              },
              temperature: 0.7,
              max_response_output_tokens: 150
            }
          }));
        }
        
        // Forward all messages to client
        socket.send(event.data);
      } catch (error) {
        console.error("Error processing OpenAI message:", error);
      }
    };

    openAIWs.onerror = (error) => {
      console.error("OpenAI WebSocket error:", error);
      socket.send(JSON.stringify({ 
        type: "error", 
        error: "Connection to AI failed" 
      }));
    };

    openAIWs.onclose = () => {
      console.log("OpenAI connection closed");
      socket.close();
    };
  };

  socket.onmessage = (event) => {
    // Forward client messages to OpenAI
    if (openAIWs && openAIWs.readyState === WebSocket.OPEN) {
      openAIWs.send(event.data);
    }
  };

  socket.onclose = () => {
    console.log("Client disconnected");
    if (openAIWs) {
      openAIWs.close();
    }
  };

  socket.onerror = (error) => {
    console.error("Client socket error:", error);
    if (openAIWs) {
      openAIWs.close();
    }
  };

  return response;
});
