import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@electric-sql/pglite",
    "@react-pdf/renderer",
    "@huggingface/transformers",
    "onnxruntime-node",
  ],
};

export default nextConfig;
