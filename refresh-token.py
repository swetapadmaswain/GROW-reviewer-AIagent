"""
Refresh the Google OAuth token locally and print the new token JSON.
"""
import json
import os
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request

# Load from token.json in saksham-mcp-server
token_path = os.path.join(os.path.dirname(__file__), "saksham-mcp-server", "token.json")

with open(token_path, "r") as f:
    token_data = json.load(f)

print("=== Current Token Info ===")
print(f"  Token (first 20 chars): {token_data['token'][:20]}...")
print(f"  Expiry: {token_data.get('expiry', 'N/A')}")
print(f"  Refresh token: {'present' if token_data.get('refresh_token') else 'MISSING'}")
print()

SCOPES = [
    "https://www.googleapis.com/auth/documents",
    "https://www.googleapis.com/auth/gmail.compose"
]

creds = Credentials.from_authorized_user_info(token_data, SCOPES)

print(f"  creds.valid: {creds.valid}")
print(f"  creds.expired: {creds.expired}")
print(f"  Has refresh_token: {bool(creds.refresh_token)}")
print()

if not creds.valid:
    if creds.expired and creds.refresh_token:
        print("Refreshing token...")
        creds.refresh(Request())
        print("Token refreshed successfully!")
        print()
        
        # Save refreshed token
        new_token_data = json.loads(creds.to_json())
        print("=== New Token Info ===")
        print(f"  Token (first 20 chars): {new_token_data['token'][:20]}...")
        print(f"  Expiry: {new_token_data.get('expiry', 'N/A')}")
        print()
        
        # Save back to token.json
        with open(token_path, "w") as f:
            json.dump(new_token_data, f)
        print(f"Saved refreshed token to {token_path}")
        
        # Also print the JSON for updating Railway env var
        print()
        print("=== Copy this for GOOGLE_TOKEN_JSON env var ===")
        print(json.dumps(new_token_data))
    else:
        print("ERROR: Token is invalid and cannot be refreshed.")
        print("You need to re-authenticate locally.")
else:
    print("Token is still valid, no refresh needed.")
