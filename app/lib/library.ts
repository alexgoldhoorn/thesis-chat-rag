// Pure helpers for showing the document library: BibTeX title clean-up and
// grouping. No database imports, so the client bundle and the tests can use them.

const ACCENTS: Record<string, string> = {
  "'": "́",
  "`": "̀",
  "^": "̂",
  '"': "̈",
  "~": "̃",
  "=": "̄",
  ".": "̇",
  c: "̧",
  v: "̌",
  u: "̆",
};

// BibTeX titles keep LaTeX accents (M\'etodo, {\'e}, \c{c}) and protective
// braces; turn them into plain Unicode for display and for the model.
export function decodeTex(text: string): string {
  return text
    .replace(
      /\{?\\([`'^"~=.]|[cvu](?=[{\s]))\s*\{?([A-Za-z])\}?\}?/g,
      (_, accent: string, letter: string) => letter + ACCENTS[accent]
    )
    .replace(/[{}]/g, "")
    .normalize("NFC");
}

export type Group = "Theses" | "Papers" | "Articles" | "Reports";
const ORDER: Group[] = ["Theses", "Papers", "Articles", "Reports"];

// BibTeX types say little about blog posts (they are "article" too), so the
// slug's -Article- / -Medium- marker decides that group.
export function groupOf(doc: { type: string; slug: string }): Group {
  if (/thesis$/i.test(doc.type)) return "Theses";
  if (/-(Article|Medium)-/.test(doc.slug)) return "Articles";
  if (doc.type === "misc") return "Reports";
  return "Papers";
}

export function groupDocs<T extends { type: string; slug: string }>(
  docs: T[]
): [Group, T[]][] {
  return ORDER.map((name) => [name, docs.filter((d) => groupOf(d) === name)] as [Group, T[]]).filter(
    ([, items]) => items.length > 0
  );
}
