import dotenv from "dotenv";
import fs from "fs/promises";
import path from "path";
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import { z } from "zod";
import { StateGraph, START, END } from "@langchain/langgraph";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { cosineSimilarity } from "./utils/cosineSimilarity.js";

dotenv.config();
console.log("Gemini API Key loaded");

// -------------------------------------------------------------------
// 1. SQLite Memory
// -------------------------------------------------------------------

const db = await open({
  filename: "./chat_memory.db",
  driver: sqlite3.Database,
});

await db.exec(`
  CREATE TABLE IF NOT EXISTS memory (
    sessionId TEXT,
    question TEXT,
    answer TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

async function getChatHistory(sessionId) {
  const rows = await db.all(
    `SELECT question, answer FROM memory WHERE sessionId = ? ORDER BY timestamp ASC`,
    sessionId
  );
  return rows;
}

async function saveToMemory(sessionId, question, answer) {
  await db.run(
    `INSERT INTO memory (sessionId, question, answer) VALUES (?, ?, ?)`,
    sessionId,
    question,
    answer
  );
}

// -------------------------------------------------------------------
// 2. LangGraph State Definition
// -------------------------------------------------------------------

const stateSchema = z.object({
  question: z.string().describe("The user's question"),
  sessionId: z.string().describe("Session ID for tracking conversation"),
  answer: z.string().optional().describe("The AI's answer"),
  followUp: z.string().optional().describe("Follow-up questions"),
  summary: z.string().optional().describe("Summary of the conversation"),
});

// -------------------------------------------------------------------
// 3. Gemini Text Model + Embedding Model
// -------------------------------------------------------------------

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
  model: "gemini-3.1-flash-lite-preview",
});

// Create a separate model instance for embeddings
const embedModel = genAI.getGenerativeModel({
  model: "gemini-3.1-flash-lite-preview",
});

async function invokeGemini(prompt, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      console.log(`🔄 Attempt ${attempt + 1}/${retries + 1} calling Gemini...`);
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (err) {
      console.error(`❌ Attempt ${attempt + 1} failed:`, err.message);
      
      // If it's a 503, wait before retrying
      if (attempt < retries && err.status === 503) {
        const waitTime = Math.min(1000 * Math.pow(2, attempt), 5000);
        console.log(`⏳ Waiting ${waitTime}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }
      
      // If last attempt or not a 503, rethrow
      if (attempt === retries) {
        throw err;
      }
    }
  }
}

// Simple text-based retrieval (no embeddings)
async function generateEmbedding(text) {
  // Return empty array as placeholder - we'll use keyword matching instead
  return [];
}

// -------------------------------------------------------------------
// 4. Load + Embed Documents
// -------------------------------------------------------------------

const docPath = path.resolve("./data/info.txt");
let embeddedStore = [];

async function loadAndEmbedDocuments() {
  try {
    const raw = await fs.readFile(docPath, "utf-8");
    const sentences = raw
      .split(/\r?\n+/)
      .map(s => s.trim())
      .filter(Boolean);

    // Store sentences as plain text (no embeddings)
    embeddedStore = sentences.map(text => ({ text, embedding: [] }));
    console.log(`✅ Loaded ${embeddedStore.length} sections.`);
  } catch (err) {
    console.error("⚠️ Failed to load documents:", err.message);
    embeddedStore = [];
  }
}

await loadAndEmbedDocuments();

async function retrieveRelevantContext(query, topK = 3) {
  // Simple keyword-based retrieval (no embeddings needed)
  const queryWords = query.toLowerCase().split(/\s+/);
  const ranked = embeddedStore
    .map(({ text }) => {
      const textLower = text.toLowerCase();
      // Count matching keywords
      const matches = queryWords.filter(word => textLower.includes(word)).length;
      return { text, score: matches };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(r => r.text);

  return ranked.length > 0 ? ranked : [embeddedStore[0]?.text || ""];
}

// -------------------------------------------------------------------
// 5. LangGraph Node: RAG + Memory + Follow-Ups
// -------------------------------------------------------------------

async function generate(state) {
  try {
    const { question, sessionId } = state;
    
    if (!question || !sessionId) {
      throw new Error("Missing required state: question and sessionId");
    }

    console.log("📝 Generating response for:", question);
    
    const context = await retrieveRelevantContext(question);
    const history = await getChatHistory(sessionId);
    const historyText = history
      .map(h => `User: ${h.question}\nBot: ${h.answer}`)
      .join("\n");
    
    const prompt = `
You are a helpful assistant.

Context:
${context.join("\n")}

Conversation so far:
${historyText}

Current question:
${question}

Answer clearly:
`;

    console.log("🔄 Calling Gemini API...");
    let answer;
    try {
      answer = await invokeGemini(prompt);
    } catch (err) {
      console.error("⚠️ Gemini API failed, using fallback:", err.message);
      // Fallback: create response from context
      answer = `Based on the available context, here's what I found:\n\n${context.join("\n")}\n\nI apologize, I'm currently experiencing technical difficulties generating a full response. The above information should help answer your question.`;
    }
    
    if (!answer) {
      answer = "I was unable to generate a response. Please try again.";
    }

    console.log("💾 Saving to memory...");
    await saveToMemory(sessionId, question, answer);

    // Follow-up generator
    const followUpPrompt = `
Based on the following conversation and your response, suggest 2 follow-up questions a user might ask next:

Conversation:
${historyText}

Current question:
${question}

Your answer:
${answer}

Only return the follow-up questions separated by new lines:
`;

    console.log("🔄 Generating follow-up questions...");
    let followUp = "";
    try {
      followUp = await invokeGemini(followUpPrompt, 1);
    } catch (err) {
      console.warn("⚠️ Follow-up generation failed:", err.message);
      followUp = "• What else would you like to know?\n• Can you clarify your previous question?";
    }

    const result = { 
      question, 
      sessionId, 
      answer: answer || "", 
      followUp: followUp || "" 
    };
    
    console.log("✅ Generate completed successfully");
    return result;
  } catch (err) {
    console.error("❌ Error in generate function:", err.message);
    throw err;
  }
}

async function summarizeText(state){
    console.log("📝 Summarizing conversation...");
    const {answer} = state;
    if(!answer){ 
        console.log("⚠️ No answer to summarize, skipping summary step.");
        return state;
    }

    try{
        console.log("🔄 Calling Gemini for summary...");
        const summary = await invokeGemini(`Summarize the following conversation in 2-3 sentences:\n\n${answer}\n\nSummary:`);
        console.log("✅ Summary generated successfully");
        return { ...state, summary };
    } catch(err){
        console.error("⚠️ Summary generation failed:", err.message);
        return { ...state, summary: ""};
    }
}

// -------------------------------------------------------------------
// 6. Build the Graph
// -------------------------------------------------------------------

let graph;
try {
  const builder = new StateGraph(stateSchema)
    .addNode("generate", generate)
    .addNode("summarize", summarizeText)
    .addEdge(START, "generate")
    .addEdge("generate", "summarize")
    .addEdge("summarize", END);
  graph = builder.compile();
  console.log("✅ Graph compiled successfully");
} catch (err) {
  console.error("⚠️ StateGraph failed, using fallback:", err.message);
  // Create a fallback that works without StateGraph
  graph = {
    invoke: async (state) => {
      try {
        console.log("⚠️ Using fallback graph implementation");
        const generated = await generate(state);        
        console.log("Step 2: Generate returned:", generated);
        const summarized = await summarizeText(generated);
        console.log("Step 3: Summarize returned:", summarized);
        console.log("✅ Fallback summarize successful");
        return summarized;
      } catch (error) {
        console.error("Graph execution error:", error.message);
        throw error;
      }
    },
  };
  console.log("✅ Fallback graph ready");
}

export { graph };
