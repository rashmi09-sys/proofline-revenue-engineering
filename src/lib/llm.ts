/**
 * Optional rewrite pass through an LLM. Off unless ANTHROPIC_API_KEY is set.
 * The model receives only the template draft and the evidence list, and is told to add
 * no facts. Not exercised in this build (no key available); covered by a mocked test.
 */
export async function rewriteWithLlm(
  draft: { subject: string; body: string },
  evidence: { label: string; url: string }[],
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<{ subject: string; body: string } | null> {
  const key = env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const res = await fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: env.LLM_MODEL ?? "claude-sonnet-5-5",
      max_tokens: 700,
      system:
        "You edit sales emails for an infrastructure product. Tighten the draft. Do not add any fact, number, name or claim that is not already in the draft or the evidence list. Keep every repository name and pull request number exactly. Plain text only. Return the subject on the first line, a blank line, then the body.",
      messages: [{ role: "user", content: `EVIDENCE\n${evidence.map((e) => `- ${e.label}: ${e.url}`).join("\n")}\n\nDRAFT\nSubject: ${draft.subject}\n\n${draft.body}` }],
    }),
  });
  if (!res.ok) throw new Error(`LLM provider answered ${res.status}`);
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = data.content?.find((c) => c.type === "text")?.text?.trim();
  if (!text) return null;
  const [first, ...rest] = text.split("\n");
  return { subject: first.replace(/^Subject:\s*/i, "").trim(), body: rest.join("\n").trim() };
}
