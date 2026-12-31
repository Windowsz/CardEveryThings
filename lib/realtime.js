import { WebSocketServer } from 'ws';

const BURST = 20; // ส่งรัวได้สูงสุดกี่ข้อความ
const PER_SEC = 8;
const MAX_MISSES = 10; // เดาเลขห้องผิดได้กี่ครั้งต่อการเชื่อมต่อ
const ALIVE_MS = 25_000;

/** ผูก WebSocket เข้ากับ http server  hub = null แปลว่ายังไม่ได้ตั้งค่า Redis */
export function attachRealtime(server, hub) {
  const wss = new WebSocketServer({ server, maxPayload: 4096 });

  wss.on('connection', (ws) => {
    const conn = {
      send(obj) {
        if (ws.readyState !== ws.OPEN) return;
        if (obj.type === 'error' && obj.code === 'no-room') misses++;
        ws.send(JSON.stringify(obj));
        if (misses >= MAX_MISSES) ws.close(1008);
      },
      close: () => ws.close(1000),
    };
    let misses = 0;
    let tokens = BURST;
    let last = Date.now();
    let alive = true;

    if (!hub) {
      conn.send({ type: 'error', code: 'setup', msg: 'เว็บนี้ยังไม่ได้ต่อ Redis' });
      ws.close(1000);
      return;
    }

    const beat = setInterval(() => {
      if (!alive) return ws.terminate();
      alive = false;
      ws.ping();
    }, ALIVE_MS);
    ws.on('pong', () => {
      alive = true;
    });

    ws.on('message', (raw) => {
      alive = true;
      const now = Date.now();
      tokens = Math.min(BURST, tokens + ((now - last) / 1000) * PER_SEC) - 1;
      last = now;
      if (tokens < 0) return ws.close(1008);
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return ws.close(1003);
      }
      if (msg && typeof msg === 'object') hub.handle(conn, msg);
    });
    ws.on('error', () => {});
    ws.on('close', () => {
      clearInterval(beat);
      hub.leave(conn);
    });
  });
  return wss;
}
