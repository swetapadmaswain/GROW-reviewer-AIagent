Pick the same product you selected in Milestone 1.
Turn recent App Store + Play Store reviews into a one-page weekly pulse containing:
Top themes
Real user quotes
Three action ideas
Finally send yourself a draft email containing this weekly note.

� Technical Implementation Context
This solution will be built using MCP (Model Context Protocol) servers for integration:
- **Google Docs MCP Server**: For creating and managing the weekly pulse documents
- **Email MCP Server**: For drafting and sending the weekly summary emails
- **Review Data MCP Server**: For accessing App Store and Play Store review data

The MCP approach provides secure, standardized access to external services without direct API keys or complex authentication flows.

� Who This Helps
Product / Growth Teams → understand what to fix next
Support Teams → know what users are saying & acknowledging
Leadership → quick weekly health pulse

🛠️ What You Must Build
Import reviews from the last 8–12 weeks (rating, title, text, date)
Group reviews into 5 themes max (e.g., onboarding, KYC, payments, statements, withdrawals)
Generate a weekly one-page note:
Top 3 themes
3 user quotes
3 action ideas
Draft an email with the note (send to yourself/alias)
Do NOT include PII

⚠️ Key Constraints
Use public review exports only — no scraping behind logins
Max 5 themes
Keep notes scannable, ≤250 words
No usernames/emails/IDs in any artifacts
All external integrations must use MCP servers (Google Docs, Email, Review Data)
No direct API calls or authentication handling required
