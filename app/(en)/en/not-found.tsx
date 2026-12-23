import { PageIntrouvable } from "@/components/coque/PageIntrouvable";

// An English page that finds nothing (notFound(): a domain beyond the « État » perimeter, which has no English
// Radiographie) answers this page, in English.
export default function NotFound() {
  return <PageIntrouvable langue="en" />;
}
