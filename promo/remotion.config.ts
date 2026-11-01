import { Config } from "@remotion/cli/config";

// Remotion's own downloaded headless shell aborts on this Mac (icudtl.dat not found); point CHROME at a working one.
if (process.env.CHROME) Config.setBrowserExecutable(process.env.CHROME);
