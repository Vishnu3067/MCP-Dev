// src/ragEngine.js
import natural from 'natural';
import fs from 'node:fs/promises';
import path from 'node:path';

const { TfIdf } = natural;

/**
 * Lightweight RAG Engine using TF-IDF and cosine similarity
 */
export class RAGEngine {
  constructor(options = {}) {
    this.chunkSize = options.chunkSize || 1200;
    this.overlap = options.overlap || 200;
    this.topK = options.topK || 5;
    this.chunks = [];
    this.tfidf = new TfIdf();
    this.isIndexed = false;
  }

  /**
   * Normalize whitespace in text
   */
  normalizeWhitespace(text) {
    return text
      .replace(/\s+/g, ' ')
      .replace(/\n\s*\n/g, '\n')
      .trim();
  }

  /**
   * Split text into overlapping chunks
   */
  chunkText(text) {
    const normalized = this.normalizeWhitespace(text);
    const chunks = [];
    let start = 0;

    while (start < normalized.length) {
      const end = Math.min(start + this.chunkSize, normalized.length);
      const chunk = normalized.substring(start, end);
      
      if (chunk.trim().length > 0) {
        chunks.push(chunk.trim());
      }

      if (end >= normalized.length) break;
      start += this.chunkSize - this.overlap;
    }

    return chunks;
  }

  /**
   * Load and parse JSON data
   */
  async loadData(filePath) {
    const data = await fs.readFile(filePath, 'utf-8');
    const jsonData = JSON.parse(data);
    
    // Convert JSON to readable text format
    let text = '';
    
    if (Array.isArray(jsonData)) {
      for (const artifact of jsonData) {
        text += `\n\nArtifact: ${artifact.artefactName}\n`;
        text += `Purpose: ${artifact.purpose}\n`;
        
        if (artifact.methods && Array.isArray(artifact.methods)) {
          for (const method of artifact.methods) {
            text += `\nMethod: ${method.name}\n`;
            text += `Purpose: ${method.purpose}\n`;
            
            if (method.importingParameters) {
              text += 'Importing Parameters:\n';
              for (const param of method.importingParameters) {
                text += `  - ${param.name} (${param.type}): ${param.description}\n`;
                if (param.allowedValues) {
                  text += `    Allowed values: ${param.allowedValues.join(', ')}\n`;
                }
              }
            }
            
            if (method.exportingParameters) {
              text += 'Exporting Parameters:\n';
              for (const param of method.exportingParameters) {
                text += `  - ${param.name} (${param.type}): ${param.description}\n`;
              }
            }
            
            if (method.exampleUsage) {
              text += `Example:\n${method.exampleUsage}\n`;
            }
          }
        }
      }
    }
    
    return text;
  }

  /**
   * Build the search index
   */
  async buildIndex(dataPath) {
    console.log('[RAG] Loading data...');
    const text = await this.loadData(dataPath);
    
    console.log('[RAG] Chunking text...');
    this.chunks = this.chunkText(text);
    console.log(`[RAG] Created ${this.chunks.length} chunks`);
    
    console.log('[RAG] Building TF-IDF index...');
    this.chunks.forEach(chunk => {
      this.tfidf.addDocument(chunk);
    });
    
    this.isIndexed = true;
    console.log('[RAG] Index built successfully');
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  cosineSimilarity(vec1, vec2) {
    return natural.JaroWinklerDistance(vec1.join(' '), vec2.join(' '), { ignoreCase: true });
  }

  /**
   * Get TF-IDF vector for a text
   */
  getTfIdfVector(text, docIndex) {
    const terms = {};
    
    if (docIndex !== undefined) {
      // Get vector for existing document
      this.tfidf.listTerms(docIndex).forEach(item => {
        terms[item.term] = item.tfidf;
      });
    } else {
      // Get vector for query
      const tokenizer = new natural.WordTokenizer();
      const tokens = tokenizer.tokenize(text.toLowerCase());
      
      tokens.forEach(token => {
        const tfidf = this.tfidf.tfidf(token, 0);
        if (tfidf > 0) {
          terms[token] = tfidf;
        }
      });
    }
    
    return terms;
  }

  /**
   * Search for relevant chunks
   */
  search(query) {
    if (!this.isIndexed) {
      throw new Error('Index not built. Call buildIndex() first.');
    }

    console.log(`[RAG] Searching for: "${query.substring(0, 50)}..."`);
    
    // Score each chunk
    const scores = [];
    
    this.tfidf.tfidfs(query, (i, measure) => {
      scores.push({ index: i, score: measure, chunk: this.chunks[i] });
    });
    
    // Sort by score descending
    scores.sort((a, b) => b.score - a.score);
    
    // Get top K results
    const topResults = scores.slice(0, this.topK);
    
    console.log(`[RAG] Found ${topResults.length} relevant chunks`);
    topResults.forEach((result, idx) => {
      console.log(`  ${idx + 1}. Score: ${result.score.toFixed(4)} - ${result.chunk.substring(0, 60)}...`);
    });
    
    return topResults;
  }

  /**
   * Generate RAG prompt with context
   */
  generatePrompt(question) {
    const results = this.search(question);
    
    if (results.length === 0) {
      return `Question: ${question}\n\nNo relevant context found in the knowledge base.`;
    }
    
    let prompt = 'Based on the following ABAP artifacts documentation, answer the question:\n\n';
    prompt += '=== RAG CONTEXT ===\n';
    
    results.forEach((result, idx) => {
      prompt += `\n[Context ${idx + 1}]:\n${result.chunk}\n`;
    });
    
    prompt += '\n=== QUESTION ===\n';
    prompt += question;
    prompt += '\n\n=== INSTRUCTIONS ===\n';
    prompt += 'You are a helpful assistant. Please provide a detailed response based on the context below.';
    prompt += 'Respond only with the single best example abap object details and a sample code snippet to use it.';
    prompt += 'Please provide the sample code snippet in ABAP 7.5 version. And please respond back in the chat itself.';
    
    return prompt;
  }
}
