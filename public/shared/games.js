// รายชื่อเกมทั้งหมดในเว็บ เรียงตามที่โชว์ในห้องรอ
// เพิ่มเกมใหม่: สร้าง public/games/<id>/ ที่มี rules.js กับ table.js แล้วเพิ่มบรรทัดที่นี่ ใน js/app.js และใน vercel.json (ทางลัด /<id>)
//
// rules.js ของแต่ละเกมต้องมี
//  id, name, tagline, min, max   ชื่อ คำโปรย จำนวนคนเล่น
//  settings                      { ชื่อ: { start, ok(v) } } ชื่อที่หลายเกมใช้ร่วมกัน (เช่น length) ต้องรับค่าแบบเดียวกัน
//  create(ids, settings)         เริ่มเกมใหม่ ได้ออบเจกต์เกม
//  restore(data)                 ปลุกเกมจาก JSON
//  act(room, id, msg, now)       คำสั่งของผู้เล่น ผิดกติกาให้ throw RuleError
//  phaseMs(game)                 ช่วงนี้มีเวลากี่มิลลิวินาที (undefined = เท่าเวลาต่อเทิร์น)
//  note(room, ev, now)           ดูเหตุการณ์ที่เพิ่งเกิด
//  plan(room, wait), runBot(room, due, now)   บอทจะทำอะไรเมื่อไหร่ และลงมือทำ
//
// ออบเจกต์เกมต้องมี phase ('over' = จบ), stamp, actor(), tick(), forfeit(id), view(id, now), drainEvents()
import dog from '../games/dog/rules.js';
import maew from '../games/maew/rules.js';

export const GAMES = { maew, dog };
export const FIRST = 'maew'; // เกมที่เลือกไว้ให้ตอนสร้างห้อง และเกมของห้องที่สร้างไว้ก่อนจะมีหลายเกม

export const isGame = (id) => typeof id === 'string' && Object.hasOwn(GAMES, id);
