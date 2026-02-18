import logging
import os
from typing import List, Optional, Dict, Any, Set
from dotenv import load_dotenv
from functools import lru_cache

import ssl
import httpx
import truststore
from fastapi import FastAPI, Query, Depends, HTTPException, status
from fastapi_mcp import FastApiMCP
import uvicorn
import xml.etree.ElementTree as ET

import jwt
from jwt import PyJWKClient

from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from lightweight_rag_engine import LightweightRAGEngine, load_text, normalize_whitespace

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="OData V2 MCP Server")

@lru_cache(maxsize=1)

@app.get("/sa")
def shell_abap_artifacts(
    question: str = Query(..., description="Question for fetching the abap artifacts"),
):
    try:
        rag_engine = LightweightRAGEngine(chunk_size=1200, overlap=200)
        data_text = normalize_whitespace(load_text("artifacts_data.json"))
        rag_engine.build_index(data_text)
        prompt = rag_engine.generate_rag_prompt(question, top_k=5)
        logger.info(prompt)
        return prompt

    except Exception as e:
        return {"error": str(e)}


# MCP mount
mcp = FastApiMCP(app)
mcp.mount()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    logger.info("Launching Odata based MCP Server")
    uvicorn.run(
        app,
        host="localhost",
        port=port,
        log_level="info"
    )