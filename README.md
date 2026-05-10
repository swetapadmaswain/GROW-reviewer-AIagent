# AI Review Agent

An AI-powered agent that processes app store reviews and generates weekly pulse reports using MCP (Model Context Protocol) servers for external integrations.

## Features

- **Review Ingestion**: Fetch reviews from App Store and Play Store
- **PII Filtering**: Automatically remove personally identifiable information
- **Theme Classification**: AI-powered grouping of reviews into themes
- **Weekly Pulse Generation**: Create one-page summary reports
- **MCP Integration**: Secure, standardized access to external services
- **Data Validation**: Comprehensive data quality checks

## Architecture

### Core Components

- **Review Data MCP Server**: Handles app store review fetching and processing
- **Google Docs MCP Server**: Creates and manages weekly pulse documents
- **Email MCP Server**: Drafts and sends summary emails
- **AI Processing**: Theme classification and content generation

### Data Flow

```
App Store/Play Store → Review Data MCP → AI Processing → Google Docs MCP → Email MCP
```

## Project Structure

```
src/
├── models/                 # Data models (Review, Theme, WeeklyPulse)
├── services/              # Business logic services
│   ├── review-fetching/   # Review fetching service
│   ├── theme-classification/ # Theme classification (Phase 2)
│   └── content-generation/   # Content generation (Phase 2)
├── mcp/                   # MCP server implementations
│   ├── review-server/     # Review Data MCP server
│   ├── docs-server/       # Google Docs MCP server (Phase 3)
│   └── email-server/      # Email MCP server (Phase 4)
├── utils/                 # Utility functions
│   ├── database.ts        # Database management
│   ├── logger.ts          # Logging utilities
│   ├── pii-filter.ts      # PII filtering
│   └── data-validator.ts  # Data validation
├── types/                 # TypeScript type definitions
└── test/                  # Test files
```

## Phase 1 Implementation (Current)

### Completed Features

✅ **Project Structure**: Organized folder structure with proper separation of concerns  
✅ **Data Models**: Review, Theme, WeeklyPulse, and ActionItem models with validation  
✅ **Database Layer**: SQLite database with proper schema and migrations  
✅ **PII Filtering**: Comprehensive PII detection and redaction  
✅ **Data Validation**: Joi-based validation with business rules  
✅ **Review Fetching**: Mock App Store and Play Store review fetching  
✅ **MCP Server**: Review Data MCP server with tool handlers  
✅ **Logging**: Winston-based logging with structured output  
✅ **Testing**: Unit tests for core components  

### MCP Tools Available

- `get_reviews`: Fetch reviews with filtering options
- `filter_reviews`: Filter existing reviews by criteria
- `validate_data_quality`: Validate review data quality
- `get_review_statistics`: Get comprehensive review statistics

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- SQLite3 (for development)

### Installation

1. Clone the repository
2. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies:
   ```bash
   npm install
   ```

### Running the Application

1. Start the Review Data MCP server:
   ```bash
   npm run mcp:review-server
   ```

2. Run tests:
   ```bash
   npm test
   ```

3. Development mode:
   ```bash
   npm run dev
   ```

## Configuration

### Environment Variables

```env
# Database
DATABASE_URL=sqlite:./data/reviews.db

# AI Configuration
OPENAI_API_KEY=your_openai_api_key

# MCP Server Ports
MCP_REVIEW_SERVER_PORT=3001
MCP_DOCS_SERVER_PORT=3002
MCP_EMAIL_SERVER_PORT=3003

# App Store Configuration
APP_STORE_APP_ID=your_app_store_app_id
PLAY_STORE_APP_ID=your_play_store_app_id
```

## Development

### Code Style

- TypeScript with strict mode
- ESLint for linting
- Jest for testing
- Winston for logging

### Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

### Database

The application uses SQLite for development and PostgreSQL for production. Database schema is automatically created on first run.

## Implementation Phases

### Phase 1: Foundation & Data Ingestion ✅
- [x] Project setup and structure
- [x] Review Data MCP server
- [x] Data models and validation
- [x] PII filtering
- [x] Basic review ingestion

### Phase 2: Theme Classification & Analysis (Next)
- [ ] AI model integration
- [ ] Theme clustering
- [ ] Content extraction
- [ ] Quality assurance

### Phase 3: Google Docs Integration
- [ ] Google Docs MCP server
- [ ] Document templates
- [ ] Document generation

### Phase 4: Email Integration
- [ ] Email MCP server
- [ ] Email templates
- [ ] Email automation

### Phase 5: Workflow Orchestration
- [ ] Main orchestrator
- [ ] Scheduling system
- [ ] Monitoring

### Phase 6: Testing & Deployment
- [ ] Comprehensive testing
- [ ] Production deployment
- [ ] Documentation

## API Documentation

### Review Data MCP Server

#### Tools

##### get_reviews
Fetch reviews from app stores with specified criteria.

**Parameters:**
- `startDate` (string, required): Start date in ISO format
- `endDate` (string, required): End date in ISO format
- `source` (string, optional): 'app_store', 'play_store', or 'both'
- `minRating` (number, optional): Minimum rating filter (1-5)
- `maxRating` (number, optional): Maximum rating filter (1-5)
- `limit` (number, optional): Maximum number of reviews

**Returns:**
```json
{
  "success": true,
  "data": [...],
  "count": 42,
  "fetchedAt": "2026-05-10T11:14:00.000Z"
}
```

##### filter_reviews
Filter existing reviews based on criteria.

**Parameters:**
- `reviews` (array, required): Array of reviews to filter
- `criteria` (object, required): Filter criteria

##### validate_data_quality
Validate the quality of review data.

**Parameters:**
- `reviews` (array, required): Array of reviews to validate

##### get_review_statistics
Get statistics about review data.

**Parameters:**
- `reviews` (array, optional): Array of reviews to analyze

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For questions and support, please refer to the project documentation or create an issue in the repository.
