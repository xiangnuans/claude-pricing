/**
 * Basic usage — calculate cost for a single call + track a session.
 * Run: `npx tsx examples/basic.ts`
 */

import { calculateCost, CostTracker, formatUSD } from "../src/index.js";

// 1. Single-call cost
const single = calculateCost("claude-opus-4-7", {
  input_tokens: 1500,
  output_tokens: 800,
  cache_read_input_tokens: 5000,
});

console.log("=== Single call ===");
console.log("Input:    ", formatUSD(single.input));
console.log("Output:   ", formatUSD(single.output));
console.log("CacheRead:", formatUSD(single.cacheRead));
console.log("TOTAL:    ", formatUSD(single.total));
console.log();

// 2. Session tracker with budget alert
const tracker = new CostTracker({
  budgetUSD: 0.5,
  onBudgetExceeded: (total, budget) =>
    console.warn(`⚠️  Budget exceeded: ${formatUSD(total)} > ${formatUSD(budget)}`),
});

tracker.add("claude-opus-4-7", { input_tokens: 1000, output_tokens: 500 }, { label: "plan-step" });
tracker.add(
  "claude-sonnet-4-6",
  { input_tokens: 2000, output_tokens: 1500 },
  { label: "draft" },
);
tracker.add(
  "claude-haiku-4-5",
  { input_tokens: 500, output_tokens: 200 },
  { label: "review" },
);

console.log("=== Session ===");
console.log(`Calls: ${tracker.callCount}`);
console.log(`Total: ${formatUSD(tracker.total().total)}`);
console.log();

console.log("=== By model ===");
for (const [model, summary] of Object.entries(tracker.byModel())) {
  console.log(
    `  ${model}: ${summary.calls} call(s), ${summary.usage.input_tokens}/${summary.usage.output_tokens} tok, ${formatUSD(summary.breakdown.total)}`,
  );
}

// 3. Override with custom pricing (e.g. for internal models)
console.log();
const customCost = calculateCost(
  "my-fine-tuned-model",
  { input_tokens: 10_000, output_tokens: 5000 },
  { pricing: { input: 8, output: 24 } },
);
console.log(`Custom model cost: ${formatUSD(customCost.total)}`);
