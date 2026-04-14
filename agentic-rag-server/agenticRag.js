// to run this: node agenticRag.js
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
dotenv.config();

// === UPDATED IMPORTS for November 2025 LangChain.js/Google GenAI ===
import { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';

import { cosineSimilarity } from './utils/cosineSimilarity.js';
// *******************************************************************
import { TextLoader } from "@langchain/classic/document_loaders/fs/text"
// *******************************************************************

const app = express();
app.use(cors());
app.use(express.json());

// The model instance for RAG generation (ChatGoogleGenerativeAI is still correct)
const model = new ChatGoogleGenerativeAI({
  model: 'gemini-3.1-flash-lite-preview', // Updated to the latest stable model
  maxOutputTokens: 2048,
});

// === UPDATED EMBEDDING INITIALIZATION NOV 2025 ===
// Initialize the dedicated Embeddings class from LangChain
// It automatically uses the GEMINI_API_KEY environment variable.
const embeddingModel = new GoogleGenerativeAIEmbeddings({
  model: 'text-embedding-004', 
});

// === EMBEDDING FUNCTION — UPDATED FOR NOV 2025 ===
const generateEmbedding = async (text) => {
  try {
    // Call the dedicated LangChain method for embedding a document
    const [embedding] = await embeddingModel.embedDocuments([text]);
    return embedding; // numeric embedding vector
  } catch (error) {
    console.error("Embedding error:", error.message);
    return null;
  }
};

// ---

// === SEMANTIC RETRIEVAL ===
// NOTE: The rest of the semantic retrieval logic remains syntactically correct, 
// but is now using the updated `generateEmbedding` function.
const retrieveData = async (query, documents, topK = 3, minSimThreshold = 0.6) => {
  const queryEmbedding = await generateEmbedding(query);
  if (!queryEmbedding) throw new Error("Failed to generate query embedding.");

  const allSentences = documents
    .flatMap(doc => doc.pageContent.split(/[\r\n]+/).map(s => s.trim()).filter(Boolean));

  // Parallelize embedding for efficiency
  const embeddings = await embeddingModel.embedDocuments(allSentences);

  const ranked = allSentences.map((sentence, index) => {
    const emb = embeddings[index];
    return { sentence, similarity: cosineSimilarity(queryEmbedding, emb) };
  });

  return ranked
    .filter(({ similarity }) => similarity >= minSimThreshold)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK)
    .map(({ sentence }) => sentence);
};

// === DOCUMENT LOADER ===
const loadDocuments = async () => {
  const loader = new TextLoader('./data/info.txt');
  return await loader.load();
};

// === INITIAL QUERY ===
app.post('/agentic-rag', async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'Query is required.' });

    const documents = await loadDocuments();
    const facts = await retrieveData(query, documents, 3);
    const augmented = `${query}\n\nConsider the following facts:\n${facts.join("\n")}`;

    const response = await model.invoke([["human", augmented]]);
    res.json({
      facts,
      initialResponse: response.content,
    });
  } catch (error) {
    console.error("Agentic RAG error:", error.message);
    res.status(500).json({ error: 'Failed to generate response.' });
  }
});

// === FOLLOW-UP QUERY ===
app.post('/agentic-rag/followup', async (req, res) => {
  try {
    const { followUpQuery = "Can you provide a step-by-step practical example?" } = req.body;

    const documents = await loadDocuments();
    const facts = await retrieveData(followUpQuery, documents, 3);
    const augmented = `${followUpQuery}\n\nBased on this:\n${facts.join("\n")}`;

    const response = await model.invoke([["human", augmented]]);
    res.json({
      followUpQuery,
      facts,
      followUpResponse: response.content,
    });
  } catch (error) {
    console.error("Follow-up error:", error.message);
    res.status(500).json({ error: 'Failed to generate follow-up response.' });
  }
});

// === SERVER START ===
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Agentic RAG backend running at http://localhost:${PORT}`);
});