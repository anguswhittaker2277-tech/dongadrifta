// Preview: the chat needs the Claude API on the live site.
export async function runChat(_args, emit) {
  emit({ type: "conversation", id: "c_preview" });
  emit({ type: "text", text: "**The chat only works on the live site.** It reads recs with the Claude API, which a Claude preview can't call.\n\nIn this preview you can try the map, fields, records, drafts, crop plan, renaming and the *From email* list." });
}
export function describeChatError(e) { return e?.message || "Chat error"; }
