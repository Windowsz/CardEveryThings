// หูของเกมคำห้ามพูด: จับคำในข้อความ และฟังไมค์ต่อเนื่องด้วยตัวแปลงเสียงเป็นข้อความของเบราว์เซอร์
// ไม่แตะหน้าเว็บ รับตัวแปลงเสียงกับนาฬิกาเข้ามา จะได้เทสต์ได้โดยไม่ต้องมีไมค์

/** สระอำพิมพ์ได้สองแบบที่หน้าตาเหมือนกัน ให้เหลือแบบเดียว */
export const clean = (text) => String(text ?? '').normalize('NFC').replace(/\u0e4d([\u0e48-\u0e4b]?)\u0e32/g, '$1\u0e33');

const SKIP = /[\s\p{P}\p{S}\p{Cf}]/u;

/** ตำแหน่งที่เจอคำใน clean(text) ไม่สนช่องว่างและเครื่องหมาย คืน [[เริ่ม, จบ], ...] */
export function find(text, word) {
  const squash = (s) => {
    let out = '';
    const at = [];
    for (let i = 0; i < s.length; i++) {
      if (SKIP.test(s[i])) continue;
      out += s[i].toLowerCase();
      at.push(i);
    }
    return { out, at };
  };
  const { out, at } = squash(clean(text));
  const want = squash(clean(word)).out;
  const hits = [];
  if (!want) return hits;
  for (let i = out.indexOf(want); i >= 0; i = out.indexOf(want, i + want.length)) {
    hits.push([at[i], at[i + want.length - 1] + 1]);
  }
  return hits;
}

/**
 * ผลของการฟังหนึ่งช่วง -> ประโยค
 * แอนดรอยด์ส่งประโยคเดิมที่ยาวขึ้นเรื่อยๆ มาเป็นผลใหม่ทุกครั้ง (ความมั่นใจเป็น 0) ต้องยุบรวม ไม่งั้นนับซ้ำ
 */
export function sentences(results) {
  const lines = [];
  let prev = null;
  for (const r of results) {
    const text = clean(r[0]?.transcript).trim();
    if (!text) continue;
    const grows = prev?.final && r.isFinal && !prev.sure && text.startsWith(prev.text);
    const tail = prev && !prev.final && !r.isFinal; // คำที่ยังเดาอยู่มาเป็นท่อนๆ ต่อกันเป็นประโยคเดียว
    if (grows) prev.text = text;
    else if (tail) prev.text += text;
    else lines.push((prev = { text, final: r.isFinal }));
    prev.sure = r[0].confidence > 0;
  }
  return lines.map(({ text, final }) => ({ text, final }));
}

const SAY = {
  'not-allowed': 'ยังไม่ได้อนุญาตให้ใช้ไมค์ กดอนุญาตแล้วเริ่มใหม่',
  'service-not-allowed': 'เครื่องนี้ไม่เปิดให้เว็บแปลงเสียงเป็นข้อความ',
  'audio-capture': 'ใช้ไมค์ไม่ได้ อาจมีแอปอื่นใช้อยู่',
  'language-not-supported': 'เบราว์เซอร์นี้ฟังภาษาไทยไม่ได้',
  network: 'ต่อระบบแปลงเสียงไม่ได้ เช็กเน็ต หรือลองเบราว์เซอร์อื่น',
};
const QUICK = 1000; // ฟังได้ไม่ถึงเท่านี้แล้วจบ นับว่าหลุดทันที
const GIVE_UP = 6;

export class Ear {
  constructor({ Recognizer, word, onChange = () => {}, now = () => performance.now(), later = (fn, ms) => setTimeout(fn, ms), drop = (t) => clearTimeout(t) }) {
    Object.assign(this, { Recognizer, word, onChange, now, later, drop });
    this.on = false;
    this.hearing = false;
    this.lines = []; // ประโยคของช่วงที่จบไปแล้ว
    this.live = []; // ประโยคของช่วงนี้
    this.heard = 0; // มิลลิวินาทีที่ฟังอยู่จริง
    this.restarts = 0;
    this.deaf = { total: 0, longest: 0 }; // ช่วงที่หลุดไป ไม่ได้ฟัง
    this.errors = {};
    this.problem = '';
    this.quick = 0;
  }

  get all() {
    return [...this.lines, ...this.live];
  }
  get hits() {
    return this.all.reduce((n, l) => n + l.hits, 0);
  }
  /** จับได้ตอนยังพูดไม่จบ แต่พอจบประโยคแล้วเครื่องเปลี่ยนใจเป็นคำอื่น */
  get lost() {
    return this.all.reduce((n, l) => n + (l.final ? l.peak - l.hits : 0), 0);
  }
  get time() {
    return this.heard + (this.hearing ? this.now() - this.since : 0);
  }

  start() {
    this.on = true;
    this.listen();
  }

  stop(problem = '') {
    this.on = false;
    this.problem = problem;
    this.drop(this.timer);
    this.close();
    this.rec?.abort();
    this.onChange();
  }

  /** หน้าจอถูกพับหรือเปิดกลับมา ช่วงที่พับอยู่ไม่นับว่าหลุด */
  hide(away) {
    this.away = away;
    if (!this.on) return;
    this.left = null;
    this.drop(this.timer);
    if (away) this.rec?.abort();
    else if (!this.hearing) this.listen();
  }

  listen() {
    const rec = new this.Recognizer();
    this.rec = rec;
    Object.assign(rec, { lang: 'th-TH', continuous: true, interimResults: true });
    const mine = (fn) => (e) => rec === this.rec && fn(e); // เหตุการณ์จากตัวเก่าที่เพิ่งมาถึง ไม่นับ
    rec.onstart = mine(() => {
      if (!this.on) return rec.abort();
      this.hearing = true;
      this.since = this.now();
      if (this.left != null) {
        const gap = this.since - this.left;
        this.restarts++;
        this.deaf.total += gap;
        this.deaf.longest = Math.max(this.deaf.longest, gap);
        this.left = null;
      }
      this.started = true;
      this.onChange();
    });
    rec.onresult = mine((e) => {
      if (!this.on) return;
      const before = this.hits;
      this.live = sentences(e.results).map((l, i) => {
        const hits = find(l.text, this.word).length;
        return { ...l, hits, peak: Math.max(hits, this.live[i]?.peak ?? 0) };
      });
      this.quick = 0;
      this.onChange(this.hits > before);
    });
    rec.onerror = mine(({ error }) => {
      if (!this.on || error === 'no-speech' || error === 'aborted') return;
      this.errors[error] = (this.errors[error] ?? 0) + 1;
      if (error === 'not-allowed' && this.started) this.stop('เครื่องนี้ไม่ยอมให้เว็บเริ่มฟังต่อเอง ต้องกดเริ่มใหม่ทุกครั้งที่หลุด');
      else if (SAY[error] && !(error === 'network' && this.started)) this.stop(SAY[error]);
    });
    rec.onend = mine(() => {
      const short = !this.hearing || this.now() - this.since < QUICK;
      const quiet = !this.live.length;
      this.close();
      if (!this.on) return;
      this.quick = short && quiet ? this.quick + 1 : 0;
      if (this.quick >= GIVE_UP) return this.stop('เริ่มฟังแล้วหลุดทันทีทุกครั้ง อาจมีแอปอื่นใช้ไมค์อยู่');
      if (!this.away) this.timer = this.later(() => this.listen(), Math.min(100 * 2 ** this.quick, 3000));
      this.onChange();
    });
    try {
      rec.start();
    } catch {
      this.stop('เริ่มฟังไม่ได้ ลองเปิดหน้านี้ใหม่');
    }
  }

  /** จบการฟังหนึ่งช่วง เก็บประโยคไว้ และเริ่มจับเวลาว่าหลุดไปนานแค่ไหน */
  close() {
    if (this.hearing) {
      this.heard += this.now() - this.since;
      if (this.on && !this.away) this.left = this.now();
    }
    this.hearing = false;
    this.lines.push(...this.live.map((l) => ({ ...l, final: true })));
    this.live = [];
  }
}
