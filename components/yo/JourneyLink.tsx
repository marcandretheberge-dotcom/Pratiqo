import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"a"> & { href: string };

// These two French entry routes redirect to standalone HTML. Let the browser
// follow the redirect as a document, never as a Next.js server component.
export function JourneyLink({ href, ...props }: Props) {
  if (/^\/yo\/langues\/(?:italien\/parcours|espagnol\/cours\/uruguay)(?:\?lang=fr)?$/.test(href)) {
    return <a href={href} {...props} />;
  }
  return <Link href={href} {...props} />;
}
