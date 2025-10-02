import { Hono } from 'hono';
import { cors } from 'hono/cors';

// Types
interface Env {
  AI: any;
  CHAT_MEMORY: DurableObjectNamespace;
}

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// Durable Object for Chat Memory
export class ChatMemory {
  private state: DurableObjectState;
  private messages: Message[] = [];

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Get conversation history
    if (request.method === 'GET' && url.pathname === '/history') {
      this.messages = (await this.state.storage.get('messages')) || [];
      return new Response(JSON.stringify({ messages: this.messages }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Add message to history - FIXED
    if (request.method === 'POST' && url.pathname === '/add') {
      const body = await request.json() as { message: Message };
      this.messages = (await this.state.storage.get('messages')) || [];
      this.messages.push(body.message); // Push the full message object
      
      // Keep only last 20 messages to avoid memory bloat
      if (this.messages.length > 20) {
        this.messages = this.messages.slice(-20);
      }
      
      await this.state.storage.put('messages', this.messages);
      return new Response(JSON.stringify({ success: true }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Clear conversation history
    if (request.method === 'POST' && url.pathname === '/clear') {
      this.messages = [];
      await this.state.storage.put('messages', this.messages);
      return new Response(JSON.stringify({ success: true }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response('Not found', { status: 404 });
  }
}

// Main Worker
const app = new Hono<{ Bindings: Env }>();

// Enable CORS
app.use('/*', cors());

// Serve static files
app.get('/', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>CF AI Chat Assistant</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          height: 100vh;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 20px;
        }
        .container {
          background: white;
          border-radius: 20px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
          width: 100%;
          max-width: 800px;
          height: 90vh;
          max-height: 700px;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 20px;
          text-align: center;
          font-size: 24px;
          font-weight: bold;
        }
        .chat-box {
          flex: 1;
          overflow-y: auto;
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 15px;
        }
        .message {
          max-width: 70%;
          padding: 12px 16px;
          border-radius: 18px;
          word-wrap: break-word;
          animation: fadeIn 0.3s;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .user-message {
          background: #667eea;
          color: white;
          align-self: flex-end;
          border-bottom-right-radius: 4px;
        }
        .assistant-message {
          background: #f0f0f0;
          color: #333;
          align-self: flex-start;
          border-bottom-left-radius: 4px;
        }
        .input-area {
          padding: 20px;
          border-top: 1px solid #e0e0e0;
          display: flex;
          gap: 10px;
        }
        input {
          flex: 1;
          padding: 12px 16px;
          border: 2px solid #e0e0e0;
          border-radius: 25px;
          font-size: 16px;
          outline: none;
          transition: border-color 0.3s;
        }
        input:focus {
          border-color: #667eea;
        }
        button {
          padding: 12px 24px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 25px;
          cursor: pointer;
          font-size: 16px;
          font-weight: bold;
          transition: transform 0.2s;
        }
        button:hover {
          transform: scale(1.05);
        }
        button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          transform: scale(1);
        }
        .clear-btn {
          padding: 8px 16px;
          background: #e74c3c;
          font-size: 14px;
        }
        .loading {
          display: inline-block;
          width: 20px;
          height: 20px;
          border: 3px solid #f3f3f3;
          border-top: 3px solid #667eea;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          🤖 CF AI Chat Assistant
          <button class="clear-btn" onclick="clearChat()">Clear Chat</button>
        </div>
        <div class="chat-box" id="chatBox"></div>
        <div class="input-area">
          <input 
            type="text" 
            id="messageInput" 
            placeholder="Type your message..." 
            onkeypress="if(event.key==='Enter') sendMessage()"
          />
          <button onclick="sendMessage()" id="sendBtn">Send</button>
        </div>
      </div>

      <script>
        const chatBox = document.getElementById('chatBox');
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        
        // Generate session ID
        let sessionId = sessionStorage.getItem('sessionId');
        if (!sessionId) {
          sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
          sessionStorage.setItem('sessionId', sessionId);
        }

        // Load conversation history on page load
        loadHistory();

        async function loadHistory() {
          try {
            const response = await fetch('/api/history?session=' + sessionId);
            const data = await response.json();
            
            if (data.messages && data.messages.length > 0) {
              chatBox.innerHTML = '';
              data.messages.forEach(msg => {
                if (msg.role !== 'system') {
                  addMessage(msg.content, msg.role === 'user' ? 'user' : 'assistant', false);
                }
              });
            }
          } catch (error) {
            console.error('Error loading history:', error);
          }
        }

        async function sendMessage() {
          const message = messageInput.value.trim();
          if (!message || sendBtn.disabled) return;

          addMessage(message, 'user');
          messageInput.value = '';
          sendBtn.disabled = true;

          // Show loading indicator
          const loadingDiv = document.createElement('div');
          loadingDiv.className = 'message assistant-message';
          loadingDiv.innerHTML = '<div class="loading"></div>';
          chatBox.appendChild(loadingDiv);
          chatBox.scrollTop = chatBox.scrollHeight;

          try {
            const response = await fetch('/api/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ message, session: sessionId })
            });

            const data = await response.json();
            
            // Remove loading indicator
            loadingDiv.remove();
            
            if (data.response) {
              addMessage(data.response, 'assistant');
            } else {
              addMessage('Sorry, I encountered an error. Please try again.', 'assistant');
            }
          } catch (error) {
            loadingDiv.remove();
            addMessage('Sorry, I encountered an error. Please try again.', 'assistant');
            console.error('Error:', error);
          } finally {
            sendBtn.disabled = false;
            messageInput.focus();
          }
        }

        function addMessage(text, sender, scroll = true) {
          const messageDiv = document.createElement('div');
          messageDiv.className = \`message \${sender}-message\`;
          messageDiv.textContent = text;
          chatBox.appendChild(messageDiv);
          
          if (scroll) {
            chatBox.scrollTop = chatBox.scrollHeight;
          }
        }

        async function clearChat() {
          if (!confirm('Are you sure you want to clear the chat history?')) return;
          
          try {
            await fetch('/api/clear?session=' + sessionId, { method: 'POST' });
            chatBox.innerHTML = '';
            sessionStorage.removeItem('sessionId');
            sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            sessionStorage.setItem('sessionId', sessionId);
          } catch (error) {
            console.error('Error clearing chat:', error);
          }
        }
      </script>
    </body>
    </html>
  `);
});

// Chat endpoint
app.post('/api/chat', async (c) => {
  try {
    const { message, session } = await c.req.json();
    
    if (!message || !session) {
      return c.json({ error: 'Message and session are required' }, 400);
    }

    // Get Durable Object instance for this session
    const id = c.env.CHAT_MEMORY.idFromName(session);
    const stub = c.env.CHAT_MEMORY.get(id);

    // Get conversation history
    const historyResponse = await stub.fetch('http://fake-host/history');
    const { messages } = await historyResponse.json() as { messages: Message[] };

    // Add user message to history
    await stub.fetch('http://fake-host/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: { role: 'user', content: message }
      })
    });

    // Prepare messages for AI with system prompt
    const systemPrompt: Message = {
      role: 'system',
      content: 'You are a helpful AI assistant powered by Cloudflare Workers AI. Be concise, friendly, and informative. Keep responses under 3 paragraphs unless more detail is specifically requested.'
    };

    const aiMessages = [
      systemPrompt,
      ...messages,
      { role: 'user', content: message }
    ];

    // Call Workers AI
    const response = await c.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
      messages: aiMessages,
      max_tokens: 512,
      temperature: 0.7,
    });

    const assistantMessage = response.response || 'I apologize, but I could not generate a response.';

    // Add assistant message to history
    await stub.fetch('http://fake-host/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: { role: 'assistant', content: assistantMessage }
      })
    });

    return c.json({ response: assistantMessage });
  } catch (error) {
    console.error('Error in chat endpoint:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Get history endpoint
app.get('/api/history', async (c) => {
  try {
    const session = c.req.query('session');
    
    if (!session) {
      return c.json({ error: 'Session is required' }, 400);
    }

    const id = c.env.CHAT_MEMORY.idFromName(session);
    const stub = c.env.CHAT_MEMORY.get(id);

    const response = await stub.fetch('http://fake-host/history');
    const data = await response.json();

    return c.json(data);
  } catch (error) {
    console.error('Error getting history:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Clear history endpoint
app.post('/api/clear', async (c) => {
  try {
    const session = c.req.query('session');
    
    if (!session) {
      return c.json({ error: 'Session is required' }, 400);
    }

    const id = c.env.CHAT_MEMORY.idFromName(session);
    const stub = c.env.CHAT_MEMORY.get(id);

    await stub.fetch('http://fake-host/clear', { method: 'POST' });

    return c.json({ success: true });
  } catch (error) {
    console.error('Error clearing history:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export default app;