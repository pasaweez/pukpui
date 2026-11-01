import React, { type ReactNode } from "react";
import { AbsoluteFill, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Fade, fontFamily, Hl, mascot, Pop, s } from "./Promo";
import { css } from "./styles";

// Hook-model short (Trigger, Action, Variable Reward, Investment) cut from a real phone recording.
// public/demo.mp4 is the 1180x2556 screen recording re-encoded at 30fps; it is gitignored (private chats).
export const HOOK_TOTAL = 30;
const LINE_ID = "@pukpui"; // ponytail: placeholder until the production OA ID is known
const demo = staticFile("demo.mp4");
const SRC_W = 1180;
const WIN_W = 960;

const hookCss = `
.cap { top: 170px; }
.cap .b { font-size: 100px; }
.win { position: absolute; left: 60px; top: 560px; width: ${WIN_W}px; height: 1080px; border-radius: 48px; overflow: hidden;
  background: #8CABD9; box-shadow: 0 40px 90px rgba(46,42,40,.28); }
.outro .id { margin-top: 60px; background: #06C755; color: #fff; font-size: 96px; font-weight: 800; padding: 20px 80px; border-radius: 90px; }
.outro .link { margin-top: 28px; font-size: 48px; font-weight: 500; }
`;

// One stretch of the recording, `from`..`to` in source seconds, framed from source pixel (x, y) at `zoom`.
type Clip = { from: number; to: number; rate: number; y: number; x?: number; zoom?: number; zoomTo?: number };
const clipSec = (c: Clip) => (c.to - c.from) / c.rate;

const Footage = ({ c }: { c: Clip }) => {
  const frame = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const zoom = interpolate(frame, [0, d], [c.zoom ?? 1, c.zoomTo ?? c.zoom ?? 1]);
  const k = (WIN_W / SRC_W) * zoom;
  return (
    <OffthreadVideo
      src={demo}
      muted
      trimBefore={s(c.from)}
      trimAfter={s(c.to)}
      playbackRate={c.rate}
      style={{ position: "absolute", width: SRC_W * k, maxWidth: "none", left: -(c.x ?? 0) * k, top: -c.y * k }}
    />
  );
};

const scenes: { small: string; big: ReactNode; clips: Clip[] }[] = [
  // Trigger
  { small: "ถามจริง", big: <>ซอสในตู้คุณ<br /><Hl>หมดอายุ</Hl>ไปกี่ขวดแล้ว?</>,
    clips: [{ from: 26, to: 29, rate: 1, y: 800, zoom: 1.6, zoomTo: 1.8 }] },
  // Action
  { small: "ไม่ต้องจดเอง", big: <>แค่<Hl>ถ่ายฉลาก</Hl><br />ส่งเข้า LINE</>,
    clips: [{ from: 22.5, to: 27.5, rate: 1.25, y: 800 }, { from: 49, to: 57, rate: 1.6, y: 800 }] },
  // Variable reward
  { small: "รอแป๊บเดียว", big: <>ปุกปุย<Hl>อ่านวัน</Hl><br />ให้เอง</>,
    clips: [{ from: 57, to: 66, rate: 1.5, y: 1100, zoom: 1.3 }] },
  { small: "อยากรู้ว่ามีอะไรใกล้หมด", big: <><Hl>พิมพ์ถาม</Hl><br />ได้เลย</>,
    clips: [{ from: 97.5, to: 103.5, rate: 1.5, y: 400, zoom: 1.2 }] },
  // Investment
  { small: "อยากให้เตือนเร็วขึ้น", big: <>ตั้ง<Hl>เตือนล่วงหน้า</Hl><br />กี่วันก็ได้</>,
    clips: [{ from: 117, to: 121.8, rate: 1.2, y: 1150, zoom: 1.15 }] },
];

const sceneSec = scenes.map((sc) => sc.clips.reduce((a, c) => a + clipSec(c), 0));
const starts = sceneSec.map((_, i) => s(sceneSec.slice(0, i).reduce((a, x) => a + x, 0)));
const footageEnd = s(sceneSec.reduce((a, x) => a + x, 0));

const Cta = () => {
  const bob = -14 * Math.sin((useCurrentFrame() / 30) * 4);
  return (
    <AbsoluteFill className="outro">
      <Pop at={0.1} style={{ translate: `0 ${bob}px` }}><Img src={mascot} style={{ width: 520 }} /></Pop>
      <Pop at={0.4} className="name">ปุกปุย</Pop>
      <Pop at={0.7} className="tag">เพิ่มเพื่อนใน LINE</Pop>
      <Pop at={1.0} className="id">{LINE_ID}</Pop>
      <Pop at={1.4} className="link">ลิงก์ในโปรไฟล์</Pop>
    </AbsoluteFill>
  );
};

export const Hook = () => (
  <AbsoluteFill className="bg" style={{ fontFamily }}>
    <style>{css + hookCss}</style>
    {scenes.map((sc, i) => (
      <Sequence key={i} from={starts[i]} durationInFrames={s(sceneSec[i])}>
        {/* hard cuts between scenes; the hook text is up on frame 0 */}
        <AbsoluteFill>
          <div className="cap">
            <Pop at={i ? 0 : -1} className="s">{sc.small}</Pop>
            <Pop at={i ? 0.15 : -1} className="b">{sc.big}</Pop>
          </div>
          <div className="win">
            {sc.clips.map((c, j) => (
              <Sequence key={j} from={s(sc.clips.slice(0, j).reduce((a, x) => a + clipSec(x), 0))} durationInFrames={s(clipSec(c))}>
                <Footage c={c} />
              </Sequence>
            ))}
          </div>
        </AbsoluteFill>
      </Sequence>
    ))}
    <Sequence from={footageEnd} durationInFrames={s(HOOK_TOTAL) - footageEnd}>
      <Fade><Cta /></Fade>
    </Sequence>
  </AbsoluteFill>
);
