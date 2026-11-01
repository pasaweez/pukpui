import React, { type CSSProperties, type ReactNode } from "react";
import { loadFont } from "@remotion/google-fonts/Kanit";
import { AbsoluteFill, interpolate, Img, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { css } from "./styles";

export const { fontFamily } = loadFont("normal", { weights: ["400", "500", "700", "800"], subsets: ["thai", "latin"] });

export const FPS = 30;
export const TOTAL = 28;
export const mascot = staticFile("pukpui.svg");
export const s = (sec: number) => Math.round(sec * FPS);

// Pops in at `at` seconds (relative to the enclosing Sequence).
export const Pop = ({ at, className, style, children }: { at: number; className?: string; style?: CSSProperties; children?: ReactNode }) => {
  const frame = useCurrentFrame();
  const p = spring({ frame: frame - s(at), fps: FPS, config: { damping: 11, mass: 0.6 } });
  const opacity = interpolate(frame - s(at), [0, 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div className={className} style={{ ...style, opacity, transform: `translateY(${40 * (1 - p)}px) scale(${0.85 + 0.15 * p})` }}>
      {children}
    </div>
  );
};

// Fades its children in and out over the enclosing Sequence's duration.
export const Fade = ({ children, fadeIn = true }: { children: ReactNode; fadeIn?: boolean }) => {
  const frame = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const opacity = interpolate(frame, [0, 8, d - 8, d], [fadeIn ? 0 : 1, 1, 1, 0], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

// Finger tap ripple on a button at `at` seconds.
export const Tap = ({ at }: { at: number }) => {
  const p = (useCurrentFrame() - s(at)) / s(0.6);
  if (p < 0 || p > 1) return null;
  return <div className="tap" style={{ opacity: 1 - p, transform: `scale(${0.4 + p})` }} />;
};

export const Dots = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <div className="msg dots">
      {[0, 1, 2].map((i) => (
        <i key={i} style={{ transform: `translateY(${-10 * Math.max(0, Math.sin(t * 8 - i))}px)` }} />
      ))}
    </div>
  );
};

const Caption = ({ small, children }: { small: string; children: ReactNode }) => (
  <div className="cap">
    <Pop at={0.1} className="s">{small}</Pop>
    <Pop at={0.4} className="b">{children}</Pop>
  </div>
);

export const Bot = ({ at, children }: { at: number; children: ReactNode }) => (
  <Pop at={at} className="row">
    <Img src={mascot} />
    {children}
  </Pop>
);

export const Me = ({ at, children }: { at: number; children: ReactNode }) => (
  <Pop at={at} className="row me">{children}</Pop>
);

export const Photo = ({ kind, label }: { kind: "carton" | "cup" | "bottle"; label: string }) => (
  <div className="photo">
    <div className={kind} />
    <div className="exp">{label}</div>
  </div>
);

export const Hl = ({ children }: { children: ReactNode }) => <span className="hl">{children}</span>;

// One entry per phone scene: caption above, chat inside the phone.
const scenes: { sec: number; caption: ReactNode; chat: ReactNode }[] = [
  {
    sec: 3.6,
    caption: <Caption small="ซื้อของเข้าครัวทีไร">ลืม<Hl>วันหมดอายุ</Hl>ทุกที</Caption>,
    chat: (
      <Bot at={0.8}>
        <div className="msg">สวัสดีจ้า ปุกปุยเองน้า<br />ซื้ออะไรเข้าครัวมา ถ่ายรูปฉลากส่งมาได้เลย ปุกปุยจะจำวันหมดอายุไว้ แล้วมาสะกิดก่อนของเสียน้า</div>
      </Bot>
    ),
  },
  {
    sec: 5,
    caption: <Caption small="ไม่ต้องจดเอง">แค่<Hl>ถ่ายฉลาก</Hl>ส่งมา</Caption>,
    chat: (
      <>
        <Me at={1.0}><Photo kind="carton" label="EXP 03/11/26" /></Me>
        <Me at={1.7}><Photo kind="cup" label="BBF 09.11.2026" /></Me>
        <Bot at={2.8}><Dots /></Bot>
      </>
    ),
  },
  {
    sec: 5.6,
    caption: <Caption small="ปุกปุยอ่านให้หมด">ทีละ<Hl>หลายอย่าง</Hl></Caption>,
    chat: (
      <>
        <Bot at={0.8}>
          <div className="card">
            <div className="hero"><div className="carton" style={{ top: -30, left: 165, transform: "scale(.65)" }} /></div>
            <div className="body"><h3>นมจืด</h3><div className="muted">หมดอายุ</div><div className="date">3 พ.ย. 2569</div></div>
            <div className="body" style={{ paddingTop: 6 }}><h3>โยเกิร์ต</h3><div className="muted">ควรบริโภคก่อน</div><div className="date">9 พ.ย. 2569</div></div>
            <div className="btn go">บันทึกทั้งหมดเลย<Tap at={3.0} /></div>
          </div>
        </Bot>
        <Bot at={3.7}><div className="msg">บันทึกแล้ว 2 อย่าง ใกล้หมดอายุเมื่อไหร่ ปุกปุยจะมาสะกิดน้า</div></Bot>
      </>
    ),
  },
  {
    sec: 5.6,
    caption: <Caption small="ใกล้ถึงวันเมื่อไหร่">ปุกปุย<Hl>มาสะกิด</Hl></Caption>,
    chat: (
      <>
        <Pop at={0.3} className="time">วันนี้ 08:00</Pop>
        <Bot at={0.8}>
          <div className="card">
            <div className="body"><div className="muted">ปุกปุยมาสะกิดแล้วน้า</div><h3>นมจืด</h3><div className="date">อีก 3 วันจะถึงวันที่บนฉลาก</div></div>
            <div style={{ display: "flex" }}>
              <div className="btn" style={{ flex: 1, marginRight: 8 }}>หมดแล้ว<Tap at={3.0} /></div>
              <div className="btn" style={{ flex: 1, marginLeft: 8 }}>เตือนพรุ่งนี้</div>
            </div>
          </div>
        </Bot>
        <Bot at={3.7}><div className="msg">เก็บ นมจืด ออกจากรายการแล้วน้า ใช้ทันเวลาเก่งมาก!</div></Bot>
      </>
    ),
  },
  {
    sec: 4.8,
    caption: <Caption small="อยากรู้ว่ามีอะไรบ้าง"><Hl>พิมพ์ถาม</Hl>ได้เลย</Caption>,
    chat: (
      <>
        <Me at={1.0}><div className="msg">มีอะไรใกล้หมดอายุบ้าง</div></Me>
        <Bot at={2.0}>
          <div className="msg">ของที่ใกล้ถึงวันใน 7 วันนี้<br />• ขนมปัง (2 พ.ย.) อีก 2 วัน<br />• ไข่ไก่ (5 พ.ย.) อีก 5 วัน<br />• ซอสมะเขือเทศ (6 พ.ย.) อีก 6 วัน</div>
        </Bot>
      </>
    ),
  },
];

const starts = scenes.map((_, i) => s(scenes.slice(0, i).reduce((a, x) => a + x.sec, 0)));
const phoneEnd = starts.at(-1)! + s(scenes.at(-1)!.sec);

const Outro = () => {
  const bob = -14 * Math.sin((useCurrentFrame() / FPS) * 4);
  return (
    <AbsoluteFill className="outro">
      <Pop at={0.2} style={{ translate: `0 ${bob}px` }}><Img src={mascot} /></Pop>
      <Pop at={0.7} className="name">ปุกปุย</Pop>
      <Pop at={1.0} className="tag">เพื่อนขนฟู ช่วยจำวันหมดอายุในครัว</Pop>
      <Pop at={1.6} className="cta">เพิ่มเพื่อนใน LINE ได้เลย</Pop>
    </AbsoluteFill>
  );
};

export const Promo = () => (
  <AbsoluteFill className="bg" style={{ fontFamily }}>
    <style>{css}</style>
    {scenes.map((sc, i) => (
      <Sequence key={i} from={starts[i]} durationInFrames={s(sc.sec)}>
        <Fade fadeIn={i > 0}>{sc.caption}</Fade>
      </Sequence>
    ))}
    <Sequence durationInFrames={phoneEnd}>
      <Fade fadeIn={false}>
        <div className="phone">
          <div className="screen">
            <div className="bar"><Img src={mascot} />ปุกปุย</div>
            {scenes.map((sc, i) => (
              <Sequence key={i} from={starts[i]} durationInFrames={s(sc.sec)} layout="none">
                <Fade fadeIn={i > 0}><div className="chat">{sc.chat}</div></Fade>
              </Sequence>
            ))}
          </div>
        </div>
      </Fade>
    </Sequence>
    <Sequence from={phoneEnd} durationInFrames={TOTAL * FPS - phoneEnd}>
      <Fade><Outro /></Fade>
    </Sequence>
  </AbsoluteFill>
);
