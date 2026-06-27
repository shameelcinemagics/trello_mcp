import express from 'express';
import type { Request, Response } from 'express';
import cors from 'cors';
import { randomUUID } from 'node:crypto';

// Load variables from a local .env file if present (does not override vars
// already set in the environment). No-op when the file is missing.
try {
  process.loadEnvFile();
} catch {
  // .env not found — rely on real environment variables.
}

import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';

import { createTrelloServer } from './createServer.js';

// --- Configuration from environment --------------------------------------
const TRELLO_API_KEY = process.env.TRELLO_API_KEY;
const TRELLO_TOKEN = process.env.TRELLO_TOKEN;
const PORT = parseInt(process.env.PORT ?? '3000', 10);
const HOST = process.env.HOST ?? '0.0.0.0';
// Optional shared secret. When set, clients must send `Authorization: Bearer <token>`.
const AUTH_TOKEN = process.env.MCP_AUTH_TOKEN;

if (!TRELLO_API_KEY || !TRELLO_TOKEN) {
  // Safe to log here — this is an HTTP server, not the stdio MCP transport.
  console.error('Missing TRELLO_API_KEY and/or TRELLO_TOKEN environment variables.');
  process.exit(1);
}

const app = express();

// CORS — required for browser-based MCP clients (e.g. claude.ai web). The
// Mcp-Session-Id header must be exposed so the client can read it after
// initialize, and allowed so it can be sent on follow-up requests.
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'mcp-session-id', 'mcp-protocol-version', 'accept'],
    exposedHeaders: ['Mcp-Session-Id'],
  })
);

app.use(express.json());

// Active Streamable HTTP sessions, keyed by Mcp-Session-Id.
const transports: Record<string, StreamableHTTPServerTransport> = {};

// --- Optional shared-secret auth -----------------------------------------
// Accepts the secret two ways so it works with any client:
//   1. Authorization: Bearer <token>   (Claude Code, MCP Inspector, curl)
//   2. ?key=<token> in the URL          (claude.ai, which can't add headers)
function authorize(req: Request, res: Response): boolean {
  if (!AUTH_TOKEN) return true; // auth disabled
  const header = req.headers['authorization'];
  const queryKey = typeof req.query['key'] === 'string' ? req.query['key'] : undefined;
  if (header === `Bearer ${AUTH_TOKEN}` || queryKey === AUTH_TOKEN) return true;
  res.status(401).json({
    jsonrpc: '2.0',
    error: { code: -32001, message: 'Unauthorized' },
    id: null,
  });
  return false;
}

// --- Health check ---------------------------------------------------------
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', sessions: Object.keys(transports).length });
});

// --- MCP endpoint: client -> server (requests & notifications) -----------
app.post('/mcp', async (req: Request, res: Response) => {
  if (!authorize(req, res)) return;

  const sessionId = req.headers['mcp-session-id'] as string | undefined;
  let transport: StreamableHTTPServerTransport;

  if (sessionId && transports[sessionId]) {
    // Reuse the transport for an existing session.
    transport = transports[sessionId];
  } else if (!sessionId && isInitializeRequest(req.body)) {
    // New initialization request — create a session-bound transport + server.
    transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
      onsessioninitialized: (sid: string) => {
        transports[sid] = transport;
      },
    });

    transport.onclose = () => {
      if (transport.sessionId) {
        delete transports[transport.sessionId];
      }
    };

    const server = createTrelloServer(TRELLO_API_KEY!, TRELLO_TOKEN!);
    // Cast works around an exactOptionalPropertyTypes mismatch between the
    // concrete transport's optional `onclose` and the Transport interface.
    await server.connect(transport as Transport);
  } else {
    res.status(400).json({
      jsonrpc: '2.0',
      error: { code: -32000, message: 'Bad Request: no valid session ID provided' },
      id: null,
    });
    return;
  }

  await transport.handleRequest(req, res, req.body);
});

// --- MCP endpoint: server -> client stream (SSE) & session teardown ------
async function handleSessionRequest(req: Request, res: Response): Promise<void> {
  if (!authorize(req, res)) return;

  const sessionId = req.headers['mcp-session-id'] as string | undefined;
  if (!sessionId || !transports[sessionId]) {
    res.status(400).send('Invalid or missing session ID');
    return;
  }
  await transports[sessionId].handleRequest(req, res);
}

app.get('/mcp', handleSessionRequest);
app.delete('/mcp', handleSessionRequest);

app.listen(PORT, HOST, () => {
  console.error(`Trello MCP HTTP server listening on http://${HOST}:${PORT}/mcp`);
  if (!AUTH_TOKEN) {
    console.error('WARNING: MCP_AUTH_TOKEN is not set — the endpoint is unauthenticated.');
  }
});
