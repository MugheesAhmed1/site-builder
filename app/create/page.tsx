import type { Metadata } from "next";
import Maker from "@/components/engine/Maker";

export const metadata: Metadata = {
  title: "Make your site",
  description: "Say in one line what your website is for. AI writes every word, shoots real photographs and sets the motion, and you download a finished, animated website.",
};

// The new engine (engine/, docs/ENGINE.md): one line in, a finished site out.
export default function Page() {
  return <Maker />;
}
