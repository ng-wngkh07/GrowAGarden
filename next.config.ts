import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: [
    "mammoth",
    "tesseract.js",
    "tesseract.js-core",
    "pdf-parse",
    "pdfjs-dist",
    "@napi-rs/canvas",
  ],
  transpilePackages: ["@dgreenheck/ez-tree"],
};

export default nextConfig;
