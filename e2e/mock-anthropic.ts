// A stand-in for the Anthropic Messages API, used by the Playwright suite. The
// app under test is started with ANTHROPIC_BASE_URL pointing here, so the real
// @ai-sdk/anthropic provider, streamText and the route's onFinish all run;
// only the network hop to Claude is replaced. It streams the same synthetic
// result the Vitest suite uses.
//
// Control: a job description containing E2E_MALFORMED gets non-JSON output,
// to exercise the client's parse-error path.
// GET /__last returns the last request body so a spec can assert what the app
// actually sent to the model.
import { createServer } from 'node:http';
import { sampleResult } from '../tests/fixtures/sample-cv';
import { MOCK_ANTHROPIC_PORT } from './env';

let lastRequest: unknown = null;

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function chunks(text: string, size = 60): string[] {
  return text.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g')) ?? [];
}

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/__last') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(lastRequest));
    return;
  }
  if (req.method === 'GET' && req.url === '/__health') {
    res.writeHead(200).end('ok');
    return;
  }
  if (req.method !== 'POST' || !req.url?.endsWith('/messages')) {
    res.writeHead(404).end();
    return;
  }

  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const parsed = JSON.parse(body);
    lastRequest = parsed;
    const prompt = JSON.stringify(parsed.messages ?? []);
    const text = prompt.includes('E2E_MALFORMED')
      ? 'Sorry, this is not JSON.'
      : JSON.stringify(sampleResult());

    res.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    });
    res.write(
      sse('message_start', {
        type: 'message_start',
        message: {
          id: 'msg_e2e',
          type: 'message',
          role: 'assistant',
          model: parsed.model,
          content: [],
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: 100, output_tokens: 1 },
        },
      }),
    );
    res.write(
      sse('content_block_start', {
        type: 'content_block_start',
        index: 0,
        content_block: { type: 'text', text: '' },
      }),
    );
    for (const piece of chunks(text)) {
      res.write(
        sse('content_block_delta', {
          type: 'content_block_delta',
          index: 0,
          delta: { type: 'text_delta', text: piece },
        }),
      );
    }
    res.write(sse('content_block_stop', { type: 'content_block_stop', index: 0 }));
    res.write(
      sse('message_delta', {
        type: 'message_delta',
        delta: { stop_reason: 'end_turn', stop_sequence: null },
        usage: { output_tokens: 500 },
      }),
    );
    res.write(sse('message_stop', { type: 'message_stop' }));
    res.end();
  });
});

server.listen(MOCK_ANTHROPIC_PORT, '127.0.0.1', () => {
  console.log(`mock anthropic listening on ${MOCK_ANTHROPIC_PORT}`);
});
