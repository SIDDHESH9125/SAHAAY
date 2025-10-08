export async function POST(request) {
  try {
    const body = await request.json();
    const inputText = body.text;
    const targetLanguage = body.targetLanguage || 'hi';

    if (!inputText) {
      return Response.json({ error: 'Text is required' }, { status: 400 });
    }

    const languageNames = {
      'hi': 'Hindi',
      'bn': 'Bengali',
      'te': 'Telugu',
      'mr': 'Marathi',
      'ta': 'Tamil',
      'gu': 'Gujarati',
      'kn': 'Kannada',
      'ml': 'Malayalam',
      'pa': 'Punjabi',
      'or': 'Odia'
    };

    const targetLanguageName = languageNames[targetLanguage] || 'Hindi';

    // Use ChatGPT to translate the text
    const response = await fetch('/integrations/chat-gpt/conversationgpt4', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          {
            role: 'system',
            content: `You are a professional translator. Translate the given English text to ${targetLanguageName}. Provide only the translation, nothing else.`
          },
          {
            role: 'user',
            content: `Translate this English text to ${targetLanguageName}: "${inputText}"`
          }
        ]
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to translate text');
    }

    const data = await response.json();
    const translated = data.choices[0]?.message?.content || inputText;

    return Response.json({
      original: inputText,
      translated: translated.trim(),
      targetLanguage: targetLanguage,
      targetLanguageName: targetLanguageName
    });

  } catch (error) {
    console.error('Translation error:', error);
    
    const body2 = await request.json();
    const fallbackText = body2.text;
    const fallbackLang = body2.targetLanguage || 'hi';
    
    return Response.json({
      original: fallbackText,
      translated: `[Translation unavailable] ${fallbackText}`,
      targetLanguage: fallbackLang,
      error: 'Translation service unavailable'
    });
  }
}