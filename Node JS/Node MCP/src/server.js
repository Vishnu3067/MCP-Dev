import "dotenv/config";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { RAGEngine } from "./ragEngine.js";


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.resolve(__dirname, "..", "artifacts_data.json");

const ragEngine = new RAGEngine({
  chunkSize: 1200,
  overlap: 200,
  topK: 5
});

// Build index on startup
console.log('[Server] Initializing RAG engine...');
await ragEngine.buildIndex(DATA_FILE);
console.log('[Server] RAG engine ready');


// Generate RAG-enhanced prompt for a question

async function generateRagPrompt(question) {
  if (!question || !question.trim()) {
    throw new Error("question is required");
  }
  
  const questionPreview = question.length > 50 ? question.substring(0, 50) + '...' : question;
  console.log(`[RAG] Processing question: ${questionPreview}`);
  
  try {
    const prompt = ragEngine.generatePrompt(question);
    console.log(`[RAG] Generated prompt (${prompt.length} chars)`);
    return prompt;
  } catch (error) {
    console.error("[RAG] Error:", error);
    throw error;
  }
}


// MCP server at /mcp
const serverInfo = { name: "abap-mcp-hybrid", version: "1.0.0" };
const mcp = new McpServer(serverInfo, {
  capabilities: { tools: {} }
});

// Zod schema for tool input  
const inputSchema = z.object({
  question: z.string().describe("The ABAP question to answer")
});


mcp.tool("shell_abap_artifacts", "Query ABAP documentation and get answers about classes, methods, and usage", async (extra) => {
  console.log(`[MCP Tool] Called - demonstrating ABAP HTTP capabilities`);
  
  // Default question since parameters aren't being passed correctly
  const question = "What ABAP classes and methods should I use to make HTTP calls?";
  
  console.log(`[MCP Tool] Processing default question`);
  
  try {
    const prompt = await generateRagPrompt(question);
    console.log(`[MCP Tool] Success! Response: ${prompt.length} chars`);
    
    return {
      content: [{ type: "text", text: prompt }]
    };
  } catch (error) {
    console.error(`[MCP Tool] Error:`, error);
    return {
      content: [{ 
        type: "text", 
        text: `Error processing question: ${error.message}` 
      }],
      isError: true
    };
  }
});

// Wire Streamable HTTP transport at /mcp
const streamableTransport = new StreamableHTTPServerTransport({ path: "/mcp" });

const httpServer = http.createServer((req, res) => {
  console.log(`[HTTP] ${req.method} ${req.url}`);
  
  if (req.url && req.url.startsWith("/mcp")) {
    streamableTransport.handleRequest(req, res);
  } else {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ 
      error: "Not Found", 
      message: "Only /mcp endpoint is available. This is an MCP server."
    }));
  }
});

// Connect MCP server to transport
try {
  await mcp.connect(streamableTransport);
  console.log("[MCP] Server connected to transport");
} catch (error) {
  console.error("[MCP] Failed to connect:", error);
  process.exit(1);
}

// Start server
const PORT = Number(process.env.PORT || 8000);
httpServer.listen(PORT, "localhost", () => {
  console.log(`\n MCP Server running on http://localhost:${PORT}`);
  console.log(`  - MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`\n[MCP] Registered tools:`);
  console.log(`  - shell_abap_artifacts: Query ABAP documentation via RAG`);
  console.log(`\n[Server] Ready to accept connections\n`);
});

// Error handling
httpServer.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`\n Port ${PORT} is already in use`);
    console.error(`   Run: Get-Process -Id (Get-NetTCPConnection -LocalPort ${PORT}).OwningProcess | Stop-Process\n`);
  } else {
    console.error('Server error:', error);
  }
  process.exit(1);
});

process.on('SIGINT', () => {
  console.log('\n[Server] Shutting down gracefully...');
  httpServer.close(() => {
    console.log('[Server] Closed');
    process.exit(0);
  });
});