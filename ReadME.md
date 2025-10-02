# CF AI Chat Assistant

An AI-powered chat assistant built on Cloudflare's infrastructure, featuring conversational memory and powered by Llama 3.3.

## 🌟 Features

- **LLM Integration**: Uses Llama 3.3 70B on Cloudflare Workers AI
- **Persistent Memory**: Conversation history stored in Durable Objects
- **Real-time Chat**: Interactive web interface for seamless communication
- **Session Management**: Each user gets a unique session with preserved context
- **Scalable Architecture**: Built on Cloudflare Workers for global edge deployment

## 🏗️ Architecture

### Components

1. **Cloudflare Workers**: Serverless compute handling HTTP requests
2. **Workers AI**: Running Llama 3.3 70B model for natural language processing
3. **Durable Objects**: Providing stateful storage for conversation history
4. **Hono Framework**: Lightweight web framework for routing and middleware

### Data Flow

```
User Input → Worker → Durable Object (Memory) → Workers AI → Response → User
```

## 📋 Prerequisites

- Node.js 16.x or higher
- npm or yarn
- Cloudflare account (free tier works)
- Wrangler CLI

## 🚀 Installation

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd cf_ai_chat_assistant
```

### 2. Install dependencies

```bash
npm install
```

### 3. Login to Cloudflare

```bash
wrangler login
```

## 💻 Local Development

### Run the development server

```bash
npm run dev
```

The application will be available at `http://localhost:8787`

### Test locally

1. Open your browser to `http://localhost:8787`
2. Type a message in the chat input
3. Press Enter or click Send
4. The AI will respond with context from previous messages

## 🌐 Deployment

### Deploy to Cloudflare

```bash
npm run deploy
```

After deployment, Wrangler will provide a URL like:
```
https://cf-ai-chat-assistant.<your-subdomain>.workers.dev
```

### View deployment

```bash
wrangler tail
```

## 📁 Project Structure

```
cf_ai_chat_assistant/
├── src/
│   └── index.ts          # Main worker with Durable Object
├── wrangler.toml         # Cloudflare configuration
├── package.json          # Dependencies
├── README.md             # This file
├── PROMPTS.md           # AI prompts used in development
└── tsconfig.json        # TypeScript configuration
```

## 🔧 Configuration

### wrangler.toml

- **AI Binding**: Connects to Workers AI service
- **Durable Objects**: Configures ChatMemory for state persistence
- **Compatibility Date**: Sets runtime features

### Environment Variables

No environment variables required - all configuration is in `wrangler.toml`

## 🎯 API Endpoints

### POST `/api/chat`

Send a message to the AI assistant.

**Request:**
```json
{
  "message": "Hello, how are you?",
  "session": "session_12345"
}
```

**Response:**
```json
{
  "response": "I'm doing well, thank you! How can I help you today?"
}
```

### GET `/api/history?session=<session_id>`

Retrieve conversation history for a session.

**Response:**
```json
{
  "messages": [
    { "role": "user", "content": "Hello" },
    { "role": "assistant", "content": "Hi there!" }
  ]
}
```

### POST `/api/clear?session=<session_id>`

Clear conversation history for a session.

**Response:**
```json
{
  "success": true
}
```

## 🧪 Testing

### Manual Testing

1. Start the dev server: `npm run dev`
2. Open browser to `http://localhost:8787`
3. Test scenarios:
   - Send a message and verify response
   - Send follow-up questions to test memory
   - Clear chat and verify history is reset
   - Open in new tab to test session isolation

### Testing Memory

1. Ask: "My name is John"
2. Ask: "What's my name?" 
3. Should respond with "John"

## 🔐 Security Considerations

- Session IDs are client-generated (improve with server-side generation for production)
- No authentication implemented (add for production use)
- CORS enabled for all origins (restrict in production)
- Rate limiting not implemented (add via Cloudflare rules)

## 📊 Performance

- **Cold Start**: ~50-100ms (Cloudflare Workers)
- **AI Response**: ~2-5 seconds (depends on prompt complexity)
- **Memory Operations**: ~10-20ms (Durable Objects)

## 🛠️ Troubleshooting

### Error: "AI binding not found"

Ensure `wrangler.toml` has the AI binding:
```toml
[ai]
binding = "AI"
```

### Error: "Durable Object not found"

Run migrations:
```bash
wrangler deployments
```

### Local development not working

Clear Wrangler cache:
```bash
rm -rf .wrangler
npm run dev
```

## 📝 Future Enhancements

- [ ] Add authentication (OAuth, API keys)
- [ ] Implement rate limiting
- [ ] Add conversation export (JSON, Markdown)
- [ ] Support for file uploads
- [ ] Voice input/output
- [ ] Multi-language support
- [ ] Conversation branching
- [ ] Admin dashboard

## 📄 License

MIT

## 👤 Author

Created for Cloudflare AI Engineer position assignment

## 🙏 Acknowledgments

- Cloudflare Workers AI team
- Llama 3.3 by Meta
- Hono framework contributors