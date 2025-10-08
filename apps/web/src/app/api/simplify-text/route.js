export async function POST(request) {
  try {
    const body = await request.json();
    const inputText = body.text;

    if (!inputText) {
      return Response.json({ error: 'Text is required' }, { status: 400 });
    }

    // Use ChatGPT to simplify the text
    const response = await fetch('/integrations/chat-gpt/conversationgpt4', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          {
            role: 'system',
            content: 'You are a text simplification expert. Rewrite text to make it easier to understand while keeping the same meaning. Use simple words, shorter sentences, and remove jargon. Return only the simplified text.'
          },
          {
            role: 'user',
            content: `Simplify this text: "${inputText}"`
          }
        ]
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to simplify text');
    }

    const data = await response.json();
    const simplified = data.choices[0]?.message?.content || inputText;

    return Response.json({
      original: inputText,
      simplified: simplified.trim()
    });

  } catch (error) {
    console.error('Text simplification error:', error);
    
    // Fallback: Basic word replacement
    const body = await request.json();
    const inputText = body.text;
    
    const simplifyDict = {
      'commence': 'start',
      'purchase': 'buy',
      'individuals': 'people',
      'assistance': 'help',
      'utilize': 'use',
      'demonstrate': 'show'
    };

    let simplified = inputText;
    Object.entries(simplifyDict).forEach(([complex, simple]) => {
      const regex = new RegExp(`\\b${complex}\\b`, 'gi');
      simplified = simplified.replace(regex, simple);
    });

    return Response.json({
      original: inputText,
      simplified: simplified
    });
  }
}