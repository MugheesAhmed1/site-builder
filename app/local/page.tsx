import type { Metadata } from "next";
import LocalSetup from "@/components/local/LocalSetup";

export const metadata: Metadata = {
  title: "Build with your computer: setup",
  description: "Run the site builder's AI on your own computer, free and private: a local model writes every word, ComfyUI paints each scene and films the moves between them.",
};

export default function Page() {
  return <LocalSetup />;
}
