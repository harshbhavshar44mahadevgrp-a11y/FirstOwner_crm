import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  return {
    typescript: {
      ignoreBuildErrors: true,
    },
    // Local dev only: the repo has two package-lock.json files, so Next took the
    // repo root as its root and watched everything (frontend packages, build
    // copies) — requests took 30–50 s. Pinning it to this folder keeps dev fast.
    // Not for `next build`: on Vercel only the root packages are installed, so
    // the build must still see ../node_modules.
    ...(phase === PHASE_DEVELOPMENT_SERVER
      ? { turbopack: { root: dirname(fileURLToPath(import.meta.url)) } }
      : {}),
  };
}
