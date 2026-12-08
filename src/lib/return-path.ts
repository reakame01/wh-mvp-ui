export function readReturnPath(search = window.location.search): string {
  const next = new URLSearchParams(search).get("next");
  if (!next || next === "/" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/sign-in")) {
    return "/";
  }
  return next;
}
