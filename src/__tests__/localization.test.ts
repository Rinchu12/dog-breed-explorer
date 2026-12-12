import { t, tOptional, tp } from "@/localization";
import { formatRelativeTime } from "@/utils/relative-time";

describe("localization", () => {
  it("interpolates named parameters", () => {
    expect(t("sync.lastSynced", { relative: "just now" })).toBe(
      "Last synced just now",
    );
  });

  it("selects plural forms", () => {
    expect(tp("list.resultCount", 1)).toBe("1 breed");
    expect(tp("list.resultCount", 283)).toBe("283 breeds");
  });

  it("looks up data-driven keys safely", () => {
    expect(tOptional("kennelClubs.AKC")).toBe("American Kennel Club");
    expect(tOptional("kennelClubs.UNKNOWN")).toBeNull();
  });
});

describe("formatRelativeTime", () => {
  const NOW = 1_000_000_000;
  it.each([
    [10_000, "just now"],
    [60_000, "1 minute ago"],
    [5 * 60_000, "5 minutes ago"],
    [2 * 3_600_000, "2 hours ago"],
    [3 * 86_400_000, "3 days ago"],
  ])('formats %i ms ago as "%s"', (elapsed, expected) => {
    expect(formatRelativeTime(NOW - elapsed, NOW)).toBe(expected);
  });

  it("clamps future timestamps", () => {
    expect(formatRelativeTime(NOW + 5_000, NOW)).toBe("just now");
  });
});
