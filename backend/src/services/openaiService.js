const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Generate embeddings using text-embedding-3-large
async function createEmbedding(text) {
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-3-large',
      input: text,
    });
    return response.data[0].embedding;
  } catch (error) {
    console.error('Embedding error:', error.message);
    throw error;
  }
}

// Generate embeddings for multiple texts in batch
async function createEmbeddings(texts) {
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-3-large',
      input: texts,
    });
    return response.data.map(d => d.embedding);
  } catch (error) {
    console.error('Batch embedding error:', error.message);
    throw error;
  }
}

// Describe an image using GPT-4o vision
async function describeImage(imageBase64, mimeType = 'image/png') {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Provide: 1) A short caption (one sentence). 2) A detailed description of what you see in this image. 3) Any visible text (OCR). Format as JSON with keys: caption, description, ocr_text'
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:${mimeType};base64,${imageBase64}`,
              },
            },
          ],
        },
      ],
      max_tokens: 1000,
    });

    const content = response.choices[0].message.content;
    try {
      // Try parsing as JSON
      const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      return JSON.parse(cleaned);
    } catch {
      // Fallback: return as a single description
      return {
        caption: content.substring(0, 100),
        description: content,
        ocr_text: ''
      };
    }
  } catch (error) {
    console.error('Image description error:', error.message);
    return {
      caption: 'Image could not be described',
      description: '',
      ocr_text: ''
    };
  }
}

// Generate answer from context using GPT-4o
async function generateAnswer(query, contextChunks, chatHistory = []) {
  try {
    const contextText = contextChunks.map((chunk, i) => {
      let text = `[Source ${i + 1}: ${chunk.source_file}`;
      if (chunk.page_number) text += `, Page ${chunk.page_number}`;
      text += `, Type: ${chunk.modality}]\n${chunk.content_text}`;
      if (chunk.image_url) text += `\n[Image: ${chunk.image_url}]`;
      return text;
    }).join('\n\n---\n\n');

    const systemPrompt = `You are a helpful assistant that answers questions based ONLY on the provided context. 
If the context doesn't contain enough information to answer, say so clearly.
When referencing images, mention them by their source.
Cite your sources using [Source N] notation.
Be accurate, concise, and helpful.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      ...chatHistory,
      {
        role: 'user',
        content: `Context:\n${contextText}\n\n---\n\nQuestion: ${query}`
      }
    ];

    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages,
      max_tokens: 2000,
      temperature: 0.3,
    });

    return response.choices[0].message.content;
  } catch (error) {
    console.error('Answer generation error:', error.message);
    throw error;
  }
}

// Rerank results using LLM
async function rerankResults(query, results) {
  if (results.length === 0) return results;

  // Take top 10 for reranking (to limit API calls)
  const toRerank = results.slice(0, Math.min(results.length, 10));

  try {
    const scoringPrompt = toRerank.map((r, i) =>
      `[${i}] ${r.content_text?.substring(0, 300) || 'No content'}`
    ).join('\n\n');

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are a relevance judge. Given a query and a list of text passages, rate each passage's relevance to the query on a scale of 0.0 to 1.0. Return ONLY a JSON array of numbers representing the scores in order. Example: [0.9, 0.3, 0.7]`
        },
        {
          role: 'user',
          content: `Query: "${query}"\n\nPassages:\n${scoringPrompt}`
        }
      ],
      max_tokens: 200,
      temperature: 0,
    });

    const content = response.choices[0].message.content.trim();
    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const scores = JSON.parse(cleaned);

    if (Array.isArray(scores) && scores.length === toRerank.length) {
      toRerank.forEach((r, i) => {
        r.rerank_score = scores[i];
      });
      toRerank.sort((a, b) => b.rerank_score - a.rerank_score);

      // Combine reranked results with remaining results
      const remaining = results.slice(10);
      return [...toRerank, ...remaining];
    }
  } catch (error) {
    console.error('Reranking error:', error.message);
  }

  // Fallback: return original order
  return results;
}

module.exports = {
  createEmbedding,
  createEmbeddings,
  describeImage,
  generateAnswer,
  rerankResults,
};
