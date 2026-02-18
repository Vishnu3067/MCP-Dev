# ABAP MCP Server with Node.js RAG

A Model Context Protocol (MCP) server that provides intelligent access to ABAP documentation using Retrieval-Augmented Generation (RAG).

## Features

✅ **Pure Node.js RAG Engine** - No Python dependencies
✅ **TF-IDF Vectorization** - Using the `natural` library
✅ **Cosine Similarity Search** - Fast semantic search
✅ **MCP Protocol Integration** - Works with GitHub Copilot
✅ **55 Document Chunks** - Indexed ABAP artifacts
✅ **Real-time Query Processing** - Sub-second response times

## Architecture

```
┌─────────────────────┐
│  GitHub Copilot     │
│  (VS Code)          │
└──────────┬──────────┘
           │ MCP/HTTP
           ▼
┌─────────────────────┐
│   MCP Server        │
│   (Node.js)         │
├─────────────────────┤
│ • HTTP Server       │
│ • MCP Transport     │
│ • Tool Registry     │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│   RAG Engine        │
│   (ragEngine.js)    │
├─────────────────────┤
│ • TF-IDF Index      │
│ • Text Chunking     │
│ • Similarity Search │
│ • Prompt Generation │
└─────────────────────┘
           │
           ▼
┌─────────────────────┐
│  artifacts_data.json│
│  (ABAP Documentation)│
└─────────────────────┘
```

## Installation

```powershell
# Install dependencies
npm install

# Start the server
npm run start
```

## Dependencies

- **@modelcontextprotocol/sdk** v1.25.3 - MCP protocol implementation
- **natural** v8.1.0 - NLP and TF-IDF vectorization
- **zod** v3.23.8 - Schema validation
- **dotenv** v16.4.5 - Environment configuration

## Project Structure

```
.
├── src/
│   ├── server.js          # MCP server and HTTP transport
│   └── ragEngine.js       # RAG implementation with TF-IDF
├── artifacts_data.json    # ABAP documentation (5927 lines)
├── package.json
└── README.md
```

## How It Works

### 1. RAG Engine Initialization
```javascript
const ragEngine = new RAGEngine({
  chunkSize: 1200,    // Characters per chunk
  overlap: 200,       // Overlap between chunks
  topK: 5             // Top results to return
});

await ragEngine.buildIndex(DATA_FILE);
```

### 2. Document Processing
- Loads JSON documentation
- Converts to readable text format
- Splits into overlapping chunks (55 chunks)
- Builds TF-IDF index using `natural.TfIdf`

### 3. Query Processing
- Receives question from GitHub Copilot
- Computes TF-IDF scores for all chunks
- Returns top 5 most relevant chunks
- Generates contextualized prompt

### 4. MCP Tool
- **Tool Name**: `shell_abap_artifacts`
- **Description**: Query ABAP documentation
- **Returns**: RAG-enhanced context with relevant code examples

## Usage

### From GitHub Copilot

The tool is automatically available in GitHub Copilot after configuration:

```json
{
  "github.copilot.chat.mcp.servers": {
    "abap-mcp-hybrid": {
      "url": "http://localhost:8000/mcp"
    }
  }
}
```

### Example Query

**Question**: "What ABAP classes and methods should I use to make HTTP calls?"

**Response**: Returns relevant context from `/SHL/CL_API_UTILITY`, `/SHL/CL_MOA`, and other classes with:
- Class names and purposes
- Method names and descriptions
- Parameter details (importing/exporting)
- Example usage patterns

## Performance

- **Index Build Time**: ~2 seconds
- **Query Time**: <100ms
- **Memory Usage**: ~100MB (vs 6GB for sentence-transformers)
- **Chunks Indexed**: 55
- **Average Chunk Size**: 800-1200 characters

## RAG Engine API

```javascript
import { RAGEngine } from './ragEngine.js';

const engine = new RAGEngine({
  chunkSize: 1200,
  overlap: 200,
  topK: 5
});

// Build index
await engine.buildIndex('path/to/data.json');

// Search
const results = engine.search('your question');

// Generate prompt
const prompt = engine.generatePrompt('your question');
```

## Server Logs

```
[Server] Initializing RAG engine...
[RAG] Loading data...
[RAG] Chunking text...
[RAG] Created 55 chunks
[RAG] Building TF-IDF index...
[RAG] Index built successfully
[Server] RAG engine ready
[MCP] Server connected to transport
✓ MCP Server running on http://localhost:8000
  - MCP endpoint: http://localhost:8000/mcp
[MCP] Registered tools:
  - shell_abap_artifacts: Query ABAP documentation via RAG
[Server] Ready to accept connections
```

## Configuration

### Environment Variables (.env)

```env
PORT=8000
LOG_LEVEL=info
```

### RAG Parameters

Adjust in `server.js`:

```javascript
const ragEngine = new RAGEngine({
  chunkSize: 1200,  // Increase for longer contexts
  overlap: 200,      // Increase for better continuity
  topK: 5           // Increase for more context
});
```

## Development

```powershell
# Watch mode with auto-restart
npm run dev

# Stop all node processes
Stop-Process -Name node -Force
```

## Troubleshooting

### Port Already in Use

```powershell
# Find process using port 8000
Get-NetTCPConnection -LocalPort 8000

# Stop the process
Get-Process -Id (Get-NetTCPConnection -LocalPort 8000).OwningProcess | Stop-Process
```

### MCP Tool Not Responding

Check server logs for:
- `[MCP Tool] Called` - Tool invoked
- `[RAG] Searching` - Query processed
- `[MCP Tool] Success` - Response sent

## License

Private / Proprietary

## Author

Shell Internal Development Team
