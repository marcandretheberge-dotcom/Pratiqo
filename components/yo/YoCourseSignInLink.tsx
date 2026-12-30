"use client";

import { Suspense, type ComponentProps } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { productLoginHref } from "@/lib/auth/productReturn";

type LinkProps = Omit<ComponentProps<"a">, "href">;

function CurrentLessonLink(props: LinkProps) {
  const path = usePathname() ?? "/yo";
  const query = useSearchParams()?.toString();
  const href = productLoginHref(path + (query ? "?" + query : ""));
  return <a {...props} href={href} onClick={event => {
    const { pathname, search, hash } = window.location;
    event.currentTarget.href = productLoginHref(pathname + search + hash);
    props.onClick?.(event);
  }} />;
}

export function YoCourseSignInLink(props: LinkProps) {
  const path = usePathname() ?? "/yo";
  return <Suspense fallback={<a {...props} href={productLoginHref(path)} />}>
    <CurrentLessonLink {...props} />
  </Suspense>;
}
