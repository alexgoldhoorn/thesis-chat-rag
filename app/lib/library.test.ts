import { describe, expect, it } from "vitest";
import { decodeTex, groupDocs, groupOf } from "./library";

describe("decodeTex", () => {
  it("decodes accent escapes in their common BibTeX spellings", () => {
    expect(decodeTex("Un Nuevo M\\'etodo")).toBe("Un Nuevo Método");
    expect(decodeTex("M\\'{e}todo")).toBe("Método");
    expect(decodeTex("M{\\'e}todo")).toBe("Método");
    expect(decodeTex('Ori\\"entatiestage')).toBe("Oriëntatiestage");
    expect(decodeTex("Espa\\~na")).toBe("España");
    expect(decodeTex("Fran\\c{c}ais")).toBe("Français");
  });

  it("drops protective braces and leaves plain text alone", () => {
    expect(decodeTex("{POMCP} for {RoboCode}")).toBe("POMCP for RoboCode");
    expect(decodeTex("Oriëntatiestage: Expertensysteem")).toBe(
      "Oriëntatiestage: Expertensysteem"
    );
  });
});

describe("groupOf", () => {
  it("separates theses, papers, articles and reports", () => {
    expect(groupOf({ type: "phdthesis", slug: "Goldhoorn2017_PhD_thesis" })).toBe("Theses");
    expect(groupOf({ type: "mastersthesis", slug: "x" })).toBe("Theses");
    expect(groupOf({ type: "article", slug: "Goldhoorn2026-Article-LLM-Coding-Patterns" })).toBe("Articles");
    expect(groupOf({ type: "article", slug: "Goldhoorn2021-Medium-HowTo" })).toBe("Articles");
    expect(groupOf({ type: "article", slug: "Goldhoorn2017-RAS-Searching" })).toBe("Papers");
    expect(groupOf({ type: "inproceedings", slug: "x" })).toBe("Papers");
    expect(groupOf({ type: "misc", slug: "x" })).toBe("Reports");
  });

  it("orders groups and keeps document order inside each", () => {
    const docs = [
      { type: "article", slug: "A2026-Article-x" },
      { type: "misc", slug: "r" },
      { type: "inproceedings", slug: "p1" },
      { type: "phdthesis", slug: "t" },
      { type: "conference", slug: "p2" },
    ];
    expect(
      groupDocs(docs).map(([name, items]) => [name, items.map((d) => d.slug)])
    ).toEqual([
      ["Theses", ["t"]],
      ["Papers", ["p1", "p2"]],
      ["Articles", ["A2026-Article-x"]],
      ["Reports", ["r"]],
    ]);
  });
});
