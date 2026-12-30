import React from "react";
import { Composition } from "remotion";
import { Hook, HOOK_TOTAL } from "./Hook";
import { FPS, Promo, TOTAL } from "./Promo";
import { Showcase, SHOWCASE_TOTAL } from "./Showcase";

export const Root = () => (
  <>
    <Composition id="Promo" component={Promo} width={1080} height={1920} fps={FPS} durationInFrames={TOTAL * FPS} />
    <Composition id="Hook" component={Hook} width={1080} height={1920} fps={FPS} durationInFrames={HOOK_TOTAL * FPS} />
    <Composition id="Showcase" component={Showcase} width={1080} height={1560} fps={FPS} durationInFrames={SHOWCASE_TOTAL * FPS} />
  </>
);
