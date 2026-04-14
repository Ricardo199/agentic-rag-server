// server.js

import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import { graph } from "./basicGraph.js";

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(bodyParser.json());

app.post("/api/query", async (req, res) => {
  const { question, sessionId } = req.body;
  console.log("📨 Received query:", question, "Session:", sessionId);

  if (!question || !question.trim()) {
    return res.status(400).json({
      error: "Missing question. Please provide a question in the request body.",
    });
  }

  if (!sessionId) {
    return res.status(400).json({
      error: "Missing sessionId. Please pass sessionId in the request body.",
    });
  }

  try {
    console.log("🔄 Invoking graph...");
    const result = await graph.invoke({ question, sessionId });
    console.log("✅ Graph result:", result);
    
    // Ensure response has required fields
    const response = {
      success: true,
      question: result.question || question,
      sessionId: result.sessionId || sessionId,
      answer: result.answer || "No response generated",
      followUp: result.followUp || "",
      summary: result.summary || "",
    };
    
    res.json(response);
  } catch (err) {
    console.error("❌ Graph execution failed:", err.message);
    console.error("Stack trace:", err.stack);
    res.status(500).json({ 
      success: false,
      error: err.message || "Something went wrong processing your query.",
    });
  }
});

app.listen(port, () => {
  console.log(`🚀 Server ready at http://localhost:${port}`);
});