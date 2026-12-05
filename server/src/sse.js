const clients = new Set();

export function addSseClient(req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const client = { res };
  clients.add(client);
  res.write(`retry: 3000\n\n`);
  res.write(`event: hello\ndata: {"ok":true}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      /* closed */
    }
  }, 25000);
  heartbeat.unref?.();

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}

export function broadcast(type = 'change', payload = {}) {
  const data = JSON.stringify({ type, ...payload, at: Date.now() });
  for (const client of clients) {
    try {
      client.res.write(`event: message\ndata: ${data}\n\n`);
    } catch {
      clients.delete(client);
    }
  }
}

export function sseCount() {
  return clients.size;
}
