import type { Metadata, Viewport } from "next";
import "./style.css";
export const metadata: Metadata = {
  title: "诗人 · 诗歌创作与鉴赏",
  description: "在诗库里遇见一首诗，将喜欢的句子带进自己的创作。",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
