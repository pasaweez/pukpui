import React, { type ReactNode } from "react";
import { AbsoluteFill, Img, Sequence } from "remotion";
import { Bot, Dots, fontFamily, mascot, Me, Photo, Pop, s, Tap } from "./Promo";
import { css } from "./styles";

// The clip at the top of README.md. The bot's words and cards follow apps/server/src/copy.ts, line/card.ts and
// reminders/tick.ts: change this file when they change.
export const SHOWCASE_TOTAL = 15;

const showcaseCss = `
.cap { top: 120px; }
.cap .b { font-size: 84px; }
.phone { top: 400px; height: 1420px; }
.cards { display: flex; gap: 14px; }
.cards .card { width: 400px; flex: none; }
.saved { color: #1E7B45; font-size: 24px; font-weight: 700; }
.left { color: #A14A06; font-size: 25px; margin-top: 6px; }
.two { display: flex; gap: 10px; padding: 8px 20px 18px; }
.two .btn { flex: 1; margin: 0; padding: 12px 4px; font-size: 25px; border: none; background: #DCDFE5; }
.two .btn.go { background: #17C950; }
`;

const Saved = ({ n, name, date }: { n: number; name: string; date: string }) => (
  <div className="card">
    <div className="body">
      <div className="saved">ปุกปุยจำไว้แล้ว</div>
      <div className="muted">อย่างที่ {n} จาก 2</div>
      <h3>{name}</h3>
      <div>{date}</div>
    </div>
    <div className="two"><div className="btn">แก้วันที่</div><div className="btn">ไม่เอาอันนี้</div></div>
  </div>
);

const scenes: { sec: number; big: ReactNode; chat: ReactNode }[] = [
  { sec: 3.2, big: <>Send photos of<br />the labels</>,
    chat: (
      <>
        <Me at={-1}><Photo kind="carton" label="EXP 03/11/26" /></Me>
        <Me at={0.7}><Photo kind="cup" label="BBF 09.11.2026" /></Me>
        <Bot at={1.5}><Dots /></Bot>
      </>
    ) },
  { sec: 3.2, big: <>Pukpui reads and<br />saves the dates</>,
    chat: (
      <Bot at={0.2}>
        <div className="cards">
          <Saved n={1} name="นมจืด" date="หมดอายุ 3 พ.ย. 69" />
          <Saved n={2} name="โยเกิร์ต" date="ควรบริโภคก่อน 9 พ.ย. 69" />
        </div>
      </Bot>
    ) },
  { sec: 4.8, big: <>It reminds you<br />before the date</>,
    chat: (
      <>
        <Pop at={0} className="time">31 ต.ค. 08:00</Pop>
        <Bot at={0.3}>
          <div className="card" style={{ width: 400 }}>
            <div className="body">
              <h3>นมจืด</h3>
              <div>หมดอายุ 3 พ.ย. 69</div>
              <div className="left">อีก 3 วัน จะถึงวันที่บนฉลาก</div>
            </div>
            <div className="two"><div className="btn go">หมดแล้ว<Tap at={1.9} /></div><div className="btn">เตือนพรุ่งนี้</div></div>
          </div>
        </Bot>
        <Me at={2.3}><div className="msg">นมจืด หมดแล้ว</div></Me>
        <Bot at={2.9}><div className="msg">โอเคจ้า ปุกปุยเอา นมจืด ออกให้แล้วน้า</div></Bot>
      </>
    ) },
  { sec: 3.8, big: <>Ask what<br />expires soon</>,
    chat: (
      <>
        <Me at={0.2}><div className="msg">มีอะไรใกล้หมดอายุบ้าง</div></Me>
        <Bot at={1}><div className="msg">ของที่ใกล้ถึงวันใน 7 วันนี้จ้า<br />• โยเกิร์ต (9 พ.ย. 69) อีก 6 วัน</div></Bot>
      </>
    ) },
];

const starts = scenes.map((_, i) => s(scenes.slice(0, i).reduce((a, x) => a + x.sec, 0)));

export const Showcase = () => (
  <AbsoluteFill className="bg" style={{ fontFamily }}>
    <style>{css + showcaseCss}</style>
    <div className="phone">
      <div className="screen">
        <div className="bar"><Img src={mascot} />ปุกปุย</div>
        {scenes.map((sc, i) => (
          <Sequence key={i} from={starts[i]} durationInFrames={s(sc.sec)} layout="none">
            <div className="chat">{sc.chat}</div>
          </Sequence>
        ))}
      </div>
    </div>
    {scenes.map((sc, i) => (
      <Sequence key={i} from={starts[i]} durationInFrames={s(sc.sec)}>
        <div className="cap"><Pop at={-1} className="b">{sc.big}</Pop></div>
      </Sequence>
    ))}
  </AbsoluteFill>
);
