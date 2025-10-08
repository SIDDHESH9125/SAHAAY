export async function POST(request) {
  try {
    const { audioUrl, language = 'en' } = await request.json();

    if (!audioUrl) {
      return Response.json({ error: 'Audio URL is required' }, { status: 400 });
    }

    // Check if OpenAI API key is configured
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'your-openai-api-key-here') {
      console.error('OpenAI API key not configured');
      return Response.json({
        error: 'OpenAI API key not configured. Please add your OPENAI_API_KEY to the .env file.'
      }, { status: 500 });
    }

    // Download the audio file
    const audioResponse = await fetch(audioUrl);
    if (!audioResponse.ok) {
      throw new Error('Failed to download audio file');
    }

    const audioBuffer = await audioResponse.arrayBuffer();

    // Check if audio file has content
    if (audioBuffer.byteLength === 0) {
      throw new Error('Audio file is empty');
    }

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

      return Response.json({
        error: `Whisper API error: ${errorData}`
      }, { status: whisperResponse.status });
    }

    const transcription = await whisperResponse.json();

    // Check if transcription has text
    if (!transcription.text || transcription.text.trim() === '') {
      return Response.json({
        error: 'No speech detected in audio'
      }, { status: 400 });
    }

    return Response.json({
      text: transcription.text,
      language: language,
      confidence: 0.9 // Whisper doesn't return confidence, so we use a default
    });

  } catch (error) {
    console.error('Speech-to-text error:', error);

    return Response.json({
      error: error.message || 'Failed to process audio'
    }, { status: 500 });
  }
}