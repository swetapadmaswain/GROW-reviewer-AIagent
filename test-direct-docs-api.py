"""
Direct test of Google Docs API using the refreshed token.
Bypasses Railway MCP server entirely to verify credentials work.
"""
import json
import os
import sys
sys.stdout.reconfigure(encoding='utf-8')

from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from datetime import datetime

# Load token
token_path = os.path.join(os.path.dirname(__file__), "saksham-mcp-server", "token.json")
with open(token_path, "r") as f:
    token_data = json.load(f)

SCOPES = [
    "https://www.googleapis.com/auth/documents",
    "https://www.googleapis.com/auth/gmail.compose"
]

DOC_ID = "1BgTToAUO5wVxseigrpn9PB1H2ry0T5UjHEpnaQswEII"

print("=== Direct Google Docs API Test ===\n")

# Get credentials
creds = Credentials.from_authorized_user_info(token_data, SCOPES)
if not creds.valid:
    if creds.expired and creds.refresh_token:
        print("Token expired, refreshing...")
        creds.refresh(Request())
        with open(token_path, "w") as f:
            f.write(creds.to_json())
        print("Token refreshed and saved.")
    else:
        print("ERROR: Cannot refresh token!")
        exit(1)

print(f"Token valid: {creds.valid}")
print()

# Build docs service
service = build("docs", "v1", credentials=creds)

# Test 1: Read the document title
print("--- Test 1: Read document metadata ---")
try:
    doc = service.documents().get(documentId=DOC_ID).execute()
    print(f"  Document title: {doc.get('title', 'N/A')}")
    print(f"  Document ID: {doc.get('documentId', 'N/A')}")
    print("  Result: PASSED")
except Exception as e:
    print(f"  Result: FAILED - {e}")
print()

# Test 2: Append content
print("--- Test 2: Append content to document ---")
try:
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    content = f"\n\n[Phase 3 Direct API Test - {timestamp}]\nThis content was appended directly via Google Docs API to verify the integration works.\n"

    requests_body = [
        {
            "insertText": {
                "endOfSegmentLocation": {},
                "text": content
            }
        }
    ]

    result = service.documents().batchUpdate(
        documentId=DOC_ID,
        body={"requests": requests_body}
    ).execute()

    print(f"  Replies: {len(result.get('replies', []))}")
    print(f"  Document ID: {result.get('documentId', 'N/A')}")
    print("  Result: PASSED - Content appended!")
except Exception as e:
    print(f"  Result: FAILED - {e}")
print()

print("=== Direct API Test Complete ===")
