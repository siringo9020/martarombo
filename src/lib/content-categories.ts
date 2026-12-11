export const knowledgeCategories = [
  { value: "history", label: "Sejarah Batak" },
  { value: "custom", label: "Budaya dan adat" },
  { value: "dalihan_na_tolu", label: "Dalihan Na Tolu" },
  { value: "partuturan", label: "Partuturan" },
  { value: "ulos", label: "Ulos" },
  { value: "tarombo", label: "Tarombo" },
  { value: "marga", label: "Marga" },
  { value: "puak", label: "Enam puak Batak" },
] as const;

export function categoryForTopic(topic: string, title: string | null) {
  if (/ulos/i.test(title ?? "")) return "ulos";
  if (["history", "historical_note", "origin"].includes(topic)) return "history";
  if (["custom", "kinship"].includes(topic)) return "custom";
  if (topic === "dalihan_na_tolu") return "dalihan_na_tolu";
  if (topic === "partuturan") return "partuturan";
  if (["tarombo", "ancestor", "ancestry", "generation", "clan_relationship"].includes(topic)) return "tarombo";
  if (topic === "marga") return "marga";
  if (topic === "puak") return "puak";
  return "custom";
}
