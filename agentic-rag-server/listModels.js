import dotenv from "dotenv";
dotenv.config();

import { GoogleGenerativeAI } from "@google/generative-ai";

async function main() {
  const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  const response = await client.listModels();

  for (const m of response.models) {
    console.log(m.name);
    console.log("  supports:", m.supportedGenerationMethods);
    console.log();
  }
}

main().catch(console.error);
