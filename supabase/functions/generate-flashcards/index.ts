import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { content, topic, subject, count = 10 } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Construct the prompt based on input type
    let prompt = '';
    if (content) {
      prompt = `Based on the following content, generate ${count} educational flashcards with clear, concise questions and accurate answers. Each flashcard should test understanding of key concepts.

Content:
${content}

Generate exactly ${count} flashcards in JSON format as an array of objects with "question" and "answer" fields. Make questions specific and answers comprehensive but concise.`;
    } else if (topic) {
      prompt = `Generate ${count} educational flashcards about "${topic}"${subject ? ` in the context of ${subject}` : ''}. Cover the most important concepts, definitions, and facts that a student should know.

Generate exactly ${count} flashcards in JSON format as an array of objects with "question" and "answer" fields. Make questions test real understanding, not just memorization.`;
    } else {
      throw new Error('Either content or topic must be provided');
    }

    console.log('Generating flashcards with prompt:', prompt.substring(0, 200) + '...');

    // Call Lovable AI API
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: 'You are an expert educational content creator specializing in creating effective flashcards. Always respond with valid JSON arrays containing question-answer pairs.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        response_format: { type: "json_object" }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again in a moment.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'AI credits exhausted. Please add credits to your workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI API request failed: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    console.log('AI response received:', JSON.stringify(data).substring(0, 200) + '...');
    
    let flashcards;
    try {
      let content = data.choices[0].message.content;
      
      // Strip markdown code blocks if present
      content = content.trim();
      if (content.startsWith('```json')) {
        content = content.slice(7); // Remove ```json
      } else if (content.startsWith('```')) {
        content = content.slice(3); // Remove ```
      }
      if (content.endsWith('```')) {
        content = content.slice(0, -3); // Remove trailing ```
      }
      content = content.trim();
      
      const parsed = JSON.parse(content);
      
      // Handle different response formats
      if (Array.isArray(parsed)) {
        flashcards = parsed;
      } else if (parsed.flashcards && Array.isArray(parsed.flashcards)) {
        flashcards = parsed.flashcards;
      } else if (parsed.cards && Array.isArray(parsed.cards)) {
        flashcards = parsed.cards;
      } else {
        throw new Error('Unexpected response format');
      }

      // Validate flashcard structure
      flashcards = flashcards
        .filter((card: any) => card.question && card.answer)
        .map((card: any) => ({
          question: String(card.question).trim(),
          answer: String(card.answer).trim()
        }));

      if (flashcards.length === 0) {
        throw new Error('No valid flashcards generated');
      }

      console.log(`Successfully generated ${flashcards.length} flashcards`);

    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      throw new Error('Failed to parse AI response into flashcards');
    }

    return new Response(
      JSON.stringify({ flashcards }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-flashcards function:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Failed to generate flashcards',
        details: error instanceof Error ? error.stack : undefined
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});