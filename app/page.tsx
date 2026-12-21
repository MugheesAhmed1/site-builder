import type { Metadata } from "next";
import Prompts from "@/components/prompts/Prompts";

export const metadata: Metadata = {
  title: "Site Builder: a few lines in, a moving website out",
  description: "Describe your website in a few lines. We write a complete scroll-film build prompt, build it free into a site you can edit and download, or hand it to Claude.",
};

// The one flow: idea -> build prompt -> Build it free -> the editable site at /create.
export default function Page() {
  return <Prompts />;
}
