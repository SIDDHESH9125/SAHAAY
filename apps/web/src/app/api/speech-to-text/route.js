export async function POST(request) {
  try {
    const { audioUrl, language = 'en' } = await request.json();

    if (!audioUrl) {
      return Response.json({ error: 'Audio URL is required' }, { status: 400 });
    }

    // For this demo, we'll use OpenAI's Whisper API via ChatGPT integration
    // In a real implementation, you'd use a dedicated speech-to-text service
    
    // Download the audio file
    const audioResponse = await fetch(audioUrl);
    if (!audioResponse.ok) {
      throw new Error('Failed to download audio file');
    }

    const audioBuffer = await audioResponse.arrayBuffer();
    const audioBlob = new Blob([audioBuffer], { type: 'audio/m4a' });

    // Create FormData for Whisper API
    const formData = new FormData();
    formData.append('file', audioBlob, 'audio.m4a');
    formData.append('model', 'whisper-1');
    formData.append('language', language);

    // Call OpenAI Whisper API
    const whisperResponse = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: formData,
    });

    if (!whisperResponse.ok) {
      const errorData = await whisperResponse.text();
      console.error('Whisper API error:', errorData);
      
      // Fallback: Return a mock transcription for demo purposes
      return Response.json({
        text: "This is a demo transcription. Please configure OpenAI API key for real speech recognition.",
        confidence: 0.8,
        language: language
      });
    }

    const transcription = await whisperResponse.json();

    return Response.json({
      text: transcription.text,
      language: language,
      confidence: 0.9 // Whisper doesn't return confidence, so we use a default
    });

  } catch (error) {
    console.error('Speech-to-text error:', error);
    
    // Return a fallback response for demo purposes
    return Response.json({
      text: "Demo: This is sample transcribed text. Configure your speech recognition service for real functionality.",
      confidence: 0.5,
      language: 'en'
    });
  }
}