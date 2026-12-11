import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false }, title: "Pengelolaan Knowledge Base" };
export default function AdminLayout({ children }: { children: React.ReactNode }) { return children; }
