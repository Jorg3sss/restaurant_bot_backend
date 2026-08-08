class SSEService {
  constructor() {
    this.clients = [];
  }

  addClient(req, res) {
    req.socket.setTimeout(0);
    req.socket.setNoDelay(true);
    req.socket.setKeepAlive(true);

    const headers = {
      'Content-Type': 'text/event-stream',
      'Connection': 'keep-alive',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no'
    };
    res.writeHead(200, headers);
    if (res.flushHeaders) res.flushHeaders();

    const clientId = Date.now();
    const newClient = {
      id: clientId,
      res
    };
    this.clients.push(newClient);

    console.log(`Cocina conectada para SSE. ID: ${clientId}`);

    // Ping para mantener la conexión viva
    const pingInterval = setInterval(() => {
      res.write(':\n\n');
    }, 15000);

    req.on('close', () => {
      console.log(`Conexión SSE cerrada. ID: ${clientId}`);
      clearInterval(pingInterval);
      this.clients = this.clients.filter(client => client.id !== clientId);
    });
  }

  broadcast(event, data) {
    console.log(`Enviando evento '${event}' a ${this.clients.length} clientes`);
    this.clients.forEach(client => {
      client.res.write(`event: ${event}\n`);
      client.res.write(`data: ${JSON.stringify(data)}\n\n`);
      if (typeof client.res.flush === 'function') client.res.flush();
    });
  }
}

const sseService = new SSEService();
module.exports = sseService;
