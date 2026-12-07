"use client";

import { usePathname } from "next/navigation";
import { PAGE_COPY } from "@/components/shell/navigation";
import { PlaceholderPage } from "@/components/shell/placeholder-page";

export default function SectionPage() {
  const pathname = usePathname();
  const copy = PAGE_COPY[pathname] ?? {
    title: "Page",
    description: "This screen will be built in a later slice.",
  };
  return <PlaceholderPage title={copy.title} description={copy.description} />;
}
