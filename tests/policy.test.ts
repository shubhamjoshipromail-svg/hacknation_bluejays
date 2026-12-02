import { describe, expect, it } from "vitest";
import {
  computeKnownTotal,
  mintCompetitorOfferFact,
  rankQuotes,
  requestLeverage,
} from "../src/policy.js";
import type { QuoteOffer } from "../src/domain.js";
import { planNegotiation } from "../src/playbook.js";
const item = (
  category: QuoteOffer["lineItems"][number]["category"],
  status: QuoteOffer["lineItems"][number]["status"],
  amountMinor: number | null,
) => ({ category, rawLabel: category, amountMinor, status, scope: {}, provenanceIds: ["p1"] });
const quote = (over: Partial<QuoteOffer> = {}): QuoteOffer => ({
  quoteId: "q",
  providerId: "p",
  callId: "c",
  specRevision: 1,
  offerVersion: 1,
  stage: "INITIAL",
  currency: "USD",
  lineItems: [
    item("BASE_GLASS_AND_INSTALL", "INCLUDED", 50000),
    item("ADAS_CALIBRATION", "INCLUDED", 20000),
    item("TAX", "INCLUDED", 5000),
  ],
  totals: {
    statedAllInMinor: 75000,
    computedKnownMinor: 75000,
    taxStatus: "INCLUDED",
    reconciliation: "MATCH",
  },
  terms: {
    validUntil: null,
    writtenConfirmation: true,
    warranty: "yes",
    appointmentWindow: "tomorrow",
  },
  comparability: "COMPARABLE",
  redFlags: [],
  ...over,
});
describe("policy safety", () => {
  it("denies leverage with empty facts", () =>
    expect(
      requestLeverage(
        { callId: "c", targetProviderId: "p", desiredConcession: "PRICE_MATCH", round: 1 },
        [],
        0,
      ).decision,
    ).toBe("DENY"));
  it("UNKNOWN calibration is not all-in", () =>
    expect(
      computeKnownTotal({
        lineItems: [
          item("BASE_GLASS_AND_INSTALL", "INCLUDED", 50000),
          item("ADAS_CALIBRATION", "UNKNOWN", null),
          item("TAX", "INCLUDED", 5000),
        ],
      }).isAllIn,
    ).toBe(false));
  it("does not mint from total mismatch", () =>
    expect(
      mintCompetitorOfferFact(
        quote({
          totals: {
            statedAllInMinor: 75000,
            computedKnownMinor: 70000,
            taxStatus: "INCLUDED",
            reconciliation: "TOTAL_MISMATCH",
          },
        }),
        "a".repeat(64),
      ),
    ).toBeNull());
  it("never makes non-comparable eligible", () =>
    expect(rankQuotes([quote({ comparability: "NON_COMPARABLE" })])[0].eligible).toBe(false));
});
describe("playbook honesty", () => {
  it("withholds policy tactics without ALLOW", () =>
    expect(
      planNegotiation("premium_chain", { policyAllow: false, userTradeoffs: true }).map(
        (t) => t.name,
      ),
    ).not.toContain("anchor_verified_quote"));
  it("selects deterministic premium plan after ALLOW", () =>
    expect(
      planNegotiation("premium_chain", { policyAllow: true, userTradeoffs: true }).map(
        (t) => t.name,
      ),
    ).toEqual([
      "anchor_verified_quote",
      "strategic_silence",
      "concession_trade",
      "summarize_commit",
    ]));
});
