# scripts/rag_cli.py
import sys
import json
import pathlib
from lightweight_rag_engine import LightweightRAGEngine, load_text, normalize_whitespace

def main():
    if len(sys.argv) < 2:
        print("ERROR: missing question argument", file=sys.stderr)
        sys.exit(2)

    question = sys.argv[1]
    # Load and normalize text (same approach as your Python server)
    data_path = pathlib.Path(__file__).resolve().parent.parent / "artifacts_data.json"
    text = normalize_whitespace(load_text(str(data_path)))
    # Build the RAG index with your original params
    rag = LightweightRAGEngine(chunk_size=1200, overlap=200, max_features=5000)
    rag.build_index(text)
    prompt = rag.generate_rag_prompt(question, top_k=5)
    # Print to stdout; Node will capture this
    print(prompt, end="")

if __name__ == "__main__":
    main()