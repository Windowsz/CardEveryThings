// การเชื่อมต่อ มี 2 แบบที่หน้าตาเหมือนกัน: ออนไลน์ผ่าน WebSocket และเล่นกับบอทในเครื่องตัวเอง
import { Hub, MemoryStore } from '../shared/hub.js';

const PING = 20_000;
const SILENT_LIMIT = 50_000;
// Vercel แพ็กฟรีตัดสายทุก 5 นาที เลยต่อสายใหม่ก่อนถึงเวลา แล้วค่อยวางสายเก่า ผู้เล่นจะไม่รู้สึกเลย
const ROTATE_AFTER = 225_000;
const ROTATE_SPREAD = 45_000;

/** listeners: onMessage(msg), onStatus('online' | 'retrying'), onFail(text) */
export class OnlineNet {
  constructor(listeners) {
    Object.assign(this, listeners);
    this.tries = 0;
    this.wake = () => {
      if (document.visibilityState !== 'visible' || this.done || this.resting) return;
      if (!this.ws && this.hello) this.dial();
      else if (Date.now() - this.heard > SILENT_LIMIT) this.lost(this.ws);
    };
    document.addEventListener('visibilitychange', this.wake);
    addEventListener('online', this.wake);
    this.pinger = setInterval(() => {
      if (!this.ws) return;
      if (Date.now() - this.heard > SILENT_LIMIT) this.lost(this.ws);
      else this.raw(this.ws, { type: 'ping' });
    }, PING);
  }

  open(hello) {
    this.hello = hello;
    this.dial();
  }

  dial() {
    clearTimeout(this.retry);
    const ws = this.socket();
    this.ws = ws;
    this.heard = Date.now();
  }

  socket() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`);
    ws.onopen = () => this.raw(ws, this.hello);
    ws.onmessage = (e) => this.receive(ws, JSON.parse(e.data));
    ws.onclose = () => this.lost(ws);
    return ws;
  }

  receive(ws, msg) {
    if (this.done) return;
    if (ws === this.next) {
      if (msg.type === 'error') return this.drop(ws);
      if (msg.type !== 'state') return;
      const old = this.ws;
      this.ws = ws;
      this.next = null;
      if (old) this.drop(old);
      this.planRotate();
    }
    if (ws !== this.ws) return;
    this.heard = Date.now();
    switch (msg.type) {
      case 'pong':
        return;
      case 'rest':
        this.rest();
        break;
      case 'replaced':
        if (this.next) return; // สายใหม่ของเราเองเข้าแทน
        break;
      case 'joined':
        this.joined = true;
        this.hello = { ...this.hello, type: 'join', code: msg.code, token: msg.token, resume: true };
        this.planRotate();
        break;
      case 'state':
        this.tries = 0;
        this.onStatus('online');
        break;
    }
    this.onMessage(msg);
  }

  planRotate() {
    clearTimeout(this.rotate);
    this.rotate = setTimeout(() => {
      if (this.ws?.readyState === WebSocket.OPEN) this.next = this.socket();
    }, ROTATE_AFTER + Math.random() * ROTATE_SPREAD);
  }

  drop(ws) {
    ws.onclose = ws.onmessage = ws.onopen = null;
    ws.close();
    if (ws === this.next) this.next = null;
  }

  lost(ws) {
    if (this.done) return;
    if (ws === this.next) {
      this.next = null;
      return this.planRotate();
    }
    if (ws !== this.ws) return;
    if (ws) this.drop(ws);
    this.ws = null;
    this.tries++;
    if (!this.joined && this.tries >= 3) {
      this.close();
      return this.onFail('ต่อเซิร์ฟเวอร์ไม่ได้ เช็กเน็ตแล้วลองใหม่');
    }
    if (this.joined) this.onStatus('retrying');
    this.retry = setTimeout(() => this.dial(), Math.min(400 * 2 ** (this.tries - 1), 8000));
  }

  /** ห้องพักแล้ว: วางสายและไม่ต่อใหม่เอง จนกว่าจะเรียก back() */
  rest() {
    this.resting = true;
    clearTimeout(this.retry);
    clearTimeout(this.rotate);
    for (const ws of [this.ws, this.next]) if (ws) this.drop(ws);
    this.ws = null;
  }

  back() {
    if (!this.resting || this.done) return;
    this.resting = false;
    this.dial();
  }

  raw(ws, msg) {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }

  send(msg) {
    this.raw(this.ws, msg);
  }

  close() {
    this.done = true;
    clearTimeout(this.retry);
    clearTimeout(this.rotate);
    clearInterval(this.pinger);
    document.removeEventListener('visibilitychange', this.wake);
    removeEventListener('online', this.wake);
    for (const ws of [this.ws, this.next]) if (ws) this.drop(ws);
  }
}

/** ห้องฝึกเล่นกับบอท ทำงานในเบราว์เซอร์ทั้งหมด ไม่ใช้เน็ต */
export class LocalNet {
  constructor({ onMessage }) {
    this.hub = new Hub(new MemoryStore());
    this.conn = {
      send: (msg) => queueMicrotask(() => !this.done && onMessage(structuredClone(msg))),
      close() {},
    };
  }

  async open({ game, name, avatar, bots }) {
    await this.hub.handle(this.conn, { type: 'create', game, name, avatar });
    for (let i = 0; i < bots; i++) await this.hub.handle(this.conn, { type: 'bot' });
  }

  send(msg) {
    this.hub.handle(this.conn, msg);
  }

  close() {
    this.done = true;
    this.hub.leave(this.conn);
  }
}
