import React from "react";
import { Composition } from "remotion";
import { FPS, Promo, TOTAL } from "./Promo";

export const Root = () => (
  <Composition id="Promo" component={Promo} width={1080} height={1920} fps={FPS} durationInFrames={TOTAL * FPS} />
);
