export const css = `
* { box-sizing: border-box; margin: 0; padding: 0; }
.bg { color: #2E2A28;
  background: radial-gradient(circle at 20% 10%, #FFF4DF 0, #FFE9C7 40%, #D9F2E3 100%); position: relative; }

/* captions */
.cap { position: absolute; left: 0; right: 0; top: 110px; text-align: center; }
.cap .s { font-size: 64px; font-weight: 500; }
.cap .b { font-size: 112px; font-weight: 800; line-height: 1.15; }
.hl { background: linear-gradient(transparent 58%, #F7C548 58%, #F7C548 92%, transparent 92%); padding: 0 10px; }

/* phone */
.phone { position: absolute; left: 150px; top: 470px; width: 780px; height: 1330px; border-radius: 90px; background: #19212A; padding: 22px;
  box-shadow: 0 40px 90px rgba(46,42,40,.28); }
.screen { position: relative; width: 100%; height: 100%; border-radius: 70px; overflow: hidden; background: #8CABD9; }
.bar { height: 150px; background: #25303B; color: #fff; display: flex; align-items: flex-end; padding: 0 36px 22px; gap: 20px; font-size: 38px; font-weight: 500; }
.bar img { width: 72px; height: 72px; border-radius: 50%; background: #FFFDF8; }
.chat { position: absolute; top: 150px; left: 0; right: 0; bottom: 0; padding: 34px 30px; display: flex; flex-direction: column; gap: 22px; zoom: 1.25; }
.row { display: flex; gap: 16px; align-items: flex-start; }
.row.me { justify-content: flex-end; }
.row > img { width: 64px; height: 64px; border-radius: 50%; background: #FFFDF8; flex: none; }
.msg { max-width: 470px; background: #fff; border-radius: 34px; padding: 20px 28px; font-size: 32px; line-height: 1.45; }
.me .msg { background: #A6E87F; }
.time { text-align: center; font-size: 24px; color: #fff; background: rgba(0,0,0,.18); align-self: center; padding: 4px 18px; border-radius: 20px; }

/* label photos */
.photo { width: 230px; height: 290px; border-radius: 28px; background: linear-gradient(160deg, #F6F1E7, #DCD3C2); position: relative; overflow: hidden; }
.carton { position: absolute; left: 55px; top: 50px; width: 120px; height: 200px; background: #fff; border: 4px solid #3B6FB6;
  clip-path: polygon(0 22%, 50% 0, 100% 22%, 100% 100%, 0 100%); }
.carton::after { content: "MILK"; position: absolute; top: 70px; left: 0; right: 0; text-align: center; font-weight: 800; color: #3B6FB6; font-size: 26px; }
.cup { position: absolute; left: 45px; top: 95px; width: 140px; height: 150px; background: #FFDDE3; border-radius: 12px 12px 40px 40px; border-top: 16px solid #E85D75; }
.cup::after { content: "YOGURT"; position: absolute; top: 40px; left: 0; right: 0; text-align: center; font-weight: 800; color: #C7405A; font-size: 22px; }
.exp { position: absolute; left: 22px; right: 22px; bottom: 18px; background: #fff; border-radius: 10px; font: 700 19px/1.6 monospace; text-align: center; }

/* flex cards */
.card { width: 470px; background: #fff; border-radius: 30px; overflow: hidden; font-size: 30px; }
.card .hero { height: 120px; background: linear-gradient(160deg, #F6F1E7, #DCD3C2); position: relative; }
.card .body { padding: 22px 28px 10px; }
.card h3 { font-size: 38px; font-weight: 700; }
.card .muted { color: #7A746E; font-size: 26px; }
.card .date { font-size: 34px; font-weight: 700; color: #E0662E; }
.btn { margin: 14px 28px; border-radius: 18px; padding: 14px; text-align: center; font-size: 30px; font-weight: 500; border: 2px solid #E4EAF0; position: relative; }
.btn.go { background: #06C755; color: #fff; border: none; }
.tap { position: absolute; left: 50%; top: 50%; width: 120px; height: 120px; margin: -60px 0 0 -60px; border-radius: 50%; background: rgba(46,42,40,.25); }
.dots { display: flex; gap: 12px; padding: 26px 30px; }
.dots i { width: 18px; height: 18px; border-radius: 50%; background: #A9A29A; display: block; }

/* outro */
.outro { inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  background: radial-gradient(circle at 50% 40%, #FFFDF8 0, #FFF4DF 45%, #D9F2E3 100%); }
.outro img { width: 620px; }
.outro .name { font-size: 150px; font-weight: 800; line-height: 1.1; }
.outro .tag { font-size: 54px; font-weight: 500; margin-top: 10px; }
.outro .cta { margin-top: 70px; background: #06C755; color: #fff; font-size: 52px; font-weight: 700; padding: 26px 70px; border-radius: 80px; }
`;
