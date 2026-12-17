import { describe, expect, it } from "vitest";
import { langFromAcceptLanguage, stripLang, tFor } from "./i18n";

describe("i18n", () => {
  it("defaults to Vietnamese only when the browser prefers Vietnamese", () => {
    expect(langFromAcceptLanguage("vi-VN,vi;q=0.9,en;q=0.8")).toBe("vi");
    expect(langFromAcceptLanguage("vi")).toBe("vi");
    expect(langFromAcceptLanguage("en-US,en;q=0.9,vi;q=0.8")).toBe("en");
    expect(langFromAcceptLanguage("fr-FR")).toBe("en");
    expect(langFromAcceptLanguage(null)).toBe("en");
    expect(langFromAcceptLanguage("en;q=0.5,vi;q=0.9")).toBe("vi");
    expect(langFromAcceptLanguage("video")).toBe("en");
  });
  it("strips the hidden language prefix", () => {
    expect(stripLang("/vi/urgent")).toBe("/urgent");
    expect(stripLang("/en")).toBe("/");
    expect(stripLang("/urgent")).toBe("/urgent");
    expect(stripLang("/video")).toBe("/video");
  });
  it("picks the sentence for the language", () => {
    expect(tFor("vi")("Call", "Gọi")).toBe("Gọi");
    expect(tFor("en")("Call", "Gọi")).toBe("Call");
  });
});
