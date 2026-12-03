"use client";

import { useEffect, useState } from "react";

// Banner and menu copied from alex.goldhoorn.net (navigation.js NAV_ITEMS and
// style/style.css header/nav), so the chat reads as a page of the site. Keep
// the list in step with the site's navigation.js when that menu changes.
export const SITE_URL = "https://alex.goldhoorn.net";

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "CV", href: "/CV/" },
  { label: "Articles", href: "/articles/" },
  { label: "Publications", href: "/publications/" },
  { label: "Thesis", href: "/thesis/" },
  { label: "Projects", href: "/projects/" },
  { label: "About", href: "/about/" },
];

// The site's pages put their own name under the banner title; this one is the
// chat, named as in the page heading.
export const PAGE_NAME = "Chat with my Research";

// `compact` drops the banner once the conversation starts, as on the site,
// where scrolling leaves only the sticky menu in view.
export function SiteBanner({ compact }: { compact: boolean }) {
  if (compact) return null;
  return (
    <header className="shrink-0 bg-gradient-to-br from-primary to-primary-dark text-white text-center shadow-[0_4px_6px_rgba(0,0,0,0.1)] pt-8 pb-6 md:pt-16 md:pb-12 [&_:focus-visible]:outline-white">
      <div className="mx-auto max-w-[1000px] px-5">
        <p className="text-[2rem] md:text-5xl font-bold tracking-[-1px] leading-tight mb-2">
          <a href={SITE_URL} className="text-white no-underline">
            Alex Goldhoorn
          </a>
        </p>
        <p className="text-base md:text-xl font-light text-white">{PAGE_NAME}</p>
      </div>
    </header>
  );
}

// Below md the links fold behind a hamburger; folded, they are `inert`, so
// Tab and screen readers skip them instead of landing on invisible links.
export function SiteNav() {
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <nav aria-label="Site" className="relative z-10 shrink-0 bg-white shadow-[0_2px_4px_rgba(0,0,0,0.1)]">
      <div className="mx-auto flex max-w-[1000px] items-center justify-between md:justify-center px-2 md:px-5">
        <button
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={open}
          aria-controls="site-links"
          onClick={() => setOpen((o) => !o)}
          className="flex md:hidden h-11 w-11 flex-col items-center justify-center gap-1 cursor-pointer"
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`block h-[3px] w-[25px] rounded-sm bg-text-dark transition-all duration-300 motion-reduce:transition-none ${
                open && i === 0 ? "translate-y-[7px] rotate-45" : ""
              } ${open && i === 1 ? "opacity-0" : ""} ${
                open && i === 2 ? "-translate-y-[7px] -rotate-45" : ""
              }`}
            />
          ))}
        </button>
        <div
          id="site-links"
          inert={!wide && !open}
          className={`absolute md:static top-full inset-x-0 flex flex-col md:flex-row bg-white overflow-hidden md:overflow-visible shadow-[0_4px_6px_rgba(0,0,0,0.1)] md:shadow-none transition-[max-height] duration-300 motion-reduce:transition-none ${
            open ? "max-h-[400px]" : "max-h-0 md:max-h-none"
          }`}
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={SITE_URL + item.href}
              className="block px-4 py-3 md:px-6 md:py-4 text-[0.9rem] md:text-base font-medium text-text-dark no-underline border-b border-page-bg last:border-b-0 md:border-b-[3px] md:border-transparent md:last:border-b-[3px] hover:text-primary md:hover:border-primary hover:bg-[#F8F9FA] transition-colors"
            >
              {item.label}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}
