import React, { type ReactNode } from "react";
import { AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Bot, Dots, Fade, fontFamily, Hl, mascot, Me, Photo, Pop, s, Tap } from "./Promo";
import { css } from "./styles";

// Hook-model short (Trigger, Action, Variable Reward, Investment), animated chat only: no real footage or brands.
export const HOOK_TOTAL = 30;
const LINE_ID = "@367mlgny"; // production OA; public/line-qr.svg encodes https://line.me/R/ti/p/@367mlgny

const hookCss = `
.cap { top: 170px; }
.cap .b { font-size: 100px; }
.phone { top: 560px; height: 1300px; }
.bottle { position: absolute; left: 70px; top: 30px; width: 90px; height: 210px; background: #6B3E26; border-radius: 26px 26px 14px 14px;
  clip-path: polygon(30% 0, 70% 0, 70% 18%, 100% 32%, 100% 100%, 0 100%, 0 32%, 30% 18%); }
.bottle::after { content: "SAUCE"; position: absolute; top: 95px; left: 6px; right: 6px; background: #FFF4DF; text-align: center; font-weight: 800; color: #6B3E26; font-size: 20px; }
.stamp { position: absolute; left: 8px; top: 112px; background: #E0462E; color: #fff; font-size: 30px; font-weight: 800; padding: 6px 14px; border-radius: 12px; rotate: -12deg; white-space: nowrap; }
.set { display: flex; gap: 10px; }
.set .photo { width: 150px; height: 200px; }
.set .photo > div:first-child { scale: .65; transform-origin: 30% 0; }
.set .exp { font-size: 13px; left: 10px; right: 10px; }
.outro img { width: 300px; }
.outro .name { font-size: 120px; }
.outro .qr { margin-top: 36px; background: #fff; padding: 24px; border-radius: 40px; box-shadow: 0 30px 70px rgba(46,42,40,.22); }
.outro .qr img { width: 500px; display: block; }
.outro .id { margin-top: 40px; background: #06C755; color: #fff; font-size: 72px; font-weight: 800; padding: 14px 64px; border-radius: 90px; }
.outro .link { margin-top: 28px; font-size: 48px; font-weight: 500; }
`;

const Item = ({ name, kind, date, first }: { name: string; kind: string; date: string; first?: boolean }) => (
  <div className="body" style={first ? undefined : { paddingTop: 6 }}>
    <h3>{name}</h3><div className="muted">{kind}</div><div className="date">{date}</div>
  </div>
);

const scenes: { sec: number; small: string; big: ReactNode; chat: ReactNode }[] = [
  // Trigger: on screen from frame 0
  { sec: 3, small: "ถามจริง", big: <>ซอสในตู้คุณ<br /><Hl>หมดอายุ</Hl>ไปกี่ขวดแล้ว?</>,
    chat: (
      <Me at={-1}>
        <div className="photo">
          <div className="bottle" />
          <div className="exp">BBF 12.08.2025</div>
          <Pop at={0.8} className="stamp">เลยวันมา 1 ปี</Pop>
        </div>
      </Me>
    ) },
  // Action
  { sec: 6, small: "ไม่ต้องจดเอง", big: <>แค่<Hl>ถ่ายฉลาก</Hl><br />ส่งเข้า LINE</>,
    chat: (
      <>
        <Me at={0.6}>
          <div className="set">
            <Photo kind="carton" label="EXP 03/11/26" />
            <Photo kind="cup" label="BBF 07.11.2026" />
            <Photo kind="bottle" label="BBF 14.07.2027" />
          </div>
        </Me>
        <Bot at={2.2}><Dots /></Bot>
      </>
    ) },
  // Variable reward
  { sec: 7, small: "รอแป๊บเดียว", big: <>ปุกปุย<Hl>อ่านวัน</Hl><br />ให้เอง</>,
    chat: (
      <>
        <Bot at={0.4}>
          <div className="card">
            <Item first name="นมจืด" kind="หมดอายุ" date="3 พ.ย. 2569" />
            <Item name="โยเกิร์ต" kind="ควรบริโภคก่อน" date="7 พ.ย. 2569" />
            <Item name="ซอสหอยนางรม" kind="ควรบริโภคก่อน" date="14 ก.ค. 2570" />
            <div className="btn go">บันทึกทั้งหมดเลย<Tap at={3.6} /></div>
          </div>
        </Bot>
        <Bot at={4.3}><div className="msg">บันทึกแล้ว 3 อย่าง ใกล้ถึงวันเมื่อไหร่ ปุกปุยจะมาสะกิดน้า</div></Bot>
      </>
    ) },
  { sec: 5, small: "อยากรู้ว่ามีอะไรใกล้หมด", big: <><Hl>พิมพ์ถาม</Hl><br />ได้เลย</>,
    chat: (
      <>
        <Me at={0.6}><div className="msg">มีอะไรใกล้หมดอายุไหม</div></Me>
        <Bot at={1.6}><div className="msg">ของที่ใกล้ถึงวันใน 7 วันนี้<br />• นมจืด (3 พ.ย.) อีก 2 วัน<br />• โยเกิร์ต (7 พ.ย.) อีก 6 วัน</div></Bot>
      </>
    ) },
  // Investment
  { sec: 5, small: "อยากให้เตือนเร็วขึ้น", big: <>ตั้ง<Hl>เตือนล่วงหน้า</Hl><br />กี่วันก็ได้</>,
    chat: (
      <>
        <Me at={0.5}><div className="msg">ตั้งแจ้งเตือนล่วงหน้าเป็น 14 วัน</div></Me>
        <Bot at={1.3}>
          <div className="card">
            <div className="body"><div className="muted">จะให้ปุกปุยเปลี่ยนแบบนี้ใช่ไหมน้า?</div><div className="date">เตือนล่วงหน้า 3 วัน → 14 วัน</div></div>
            <div className="btn go">ใช่เลย เปลี่ยนเลย<Tap at={2.6} /></div>
          </div>
        </Bot>
        <Bot at={3.3}><div className="msg">ปุกปุยเปลี่ยนให้แล้วน้า เตือนล่วงหน้า 14 วัน</div></Bot>
      </>
    ) },
];

const starts = scenes.map((_, i) => s(scenes.slice(0, i).reduce((a, x) => a + x.sec, 0)));
const phoneEnd = starts.at(-1)! + s(scenes.at(-1)!.sec);

const Cta = () => {
  const bob = -14 * Math.sin((useCurrentFrame() / 30) * 4);
  return (
    <AbsoluteFill className="outro">
      <Pop at={0.1} style={{ translate: `0 ${bob}px` }}><Img src={mascot} /></Pop>
      <Pop at={0.4} className="name">ปุกปุย</Pop>
      <Pop at={0.6} className="tag">สแกนเพิ่มเพื่อนใน LINE</Pop>
      <Pop at={0.8} className="qr"><Img src={staticFile("line-qr.svg")} /></Pop>
      <Pop at={1.1} className="id">{LINE_ID}</Pop>
      <Pop at={1.4} className="link">ลิงก์ในโปรไฟล์</Pop>
    </AbsoluteFill>
  );
};

// Hard cuts between scenes: captions and chat pop in, nothing fades to an empty frame.
export const Hook = () => (
  <AbsoluteFill className="bg" style={{ fontFamily }}>
    <style>{css + hookCss}</style>
    <Sequence durationInFrames={phoneEnd}>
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
    </Sequence>
    {scenes.map((sc, i) => (
      <Sequence key={i} from={starts[i]} durationInFrames={s(sc.sec)}>
        <div className="cap">
          <Pop at={i ? 0 : -1} className="s">{sc.small}</Pop>
          <Pop at={i ? 0.15 : -1} className="b">{sc.big}</Pop>
        </div>
      </Sequence>
    ))}
    <Sequence from={phoneEnd} durationInFrames={s(HOOK_TOTAL) - phoneEnd}>
      <Fade><Cta /></Fade>
    </Sequence>
  </AbsoluteFill>
);
