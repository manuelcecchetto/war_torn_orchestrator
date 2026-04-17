import type { FastifyReply } from 'fastify';

interface SseClient {
  id: number;
  reply: FastifyReply;
}

export class SseManager {
  private clients = new Map<number, SseClient>();
  private counter = 0;

  addClient(reply: FastifyReply) {
    const id = ++this.counter;
    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');
    reply.raw.setHeader('Access-Control-Allow-Origin', '*');
    reply.raw.flushHeaders();
    reply.hijack();
    reply.raw.write(':\n\n');

    const closeListener = () => {
      this.clients.delete(id);
    };

    reply.raw.on('close', closeListener);

    this.clients.set(id, { id, reply });
    return () => {
      reply.raw.off('close', closeListener);
      this.clients.delete(id);
      reply.raw.destroy();
    };
  }

  broadcast<T>(event: string, data: T) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of this.clients.values()) {
      client.reply.raw.write(payload);
    }
  }

  clientCount() {
    return this.clients.size;
  }
}
