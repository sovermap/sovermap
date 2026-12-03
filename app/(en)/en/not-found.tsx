import type { Metadata } from "next";
import { PageIntrouvable } from "@/components/coque/PageIntrouvable";
import { en } from "@/lib/i18n/en";

// The layout's title template already adds « · Sovermap ». An English page that finds nothing (notFound(): a domain
// beyond the « État » perimeter, which has no English Radiographie) answers this page, in English.
export const metadata: Metadata = { title: en.notFound.title };

export default function NotFound() {
  return <PageIntrouvable langue="en" />;
}
