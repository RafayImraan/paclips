import Link from "next/link";
import { ArrowUpRight, Search, SlidersHorizontal } from "lucide-react";

export type CampaignFilterValues = {
  q: string;
  type: string;
  category: string;
  platform: string;
  payMin: string;
  payMax: string;
  budgetMin: string;
  language: string;
  region: string;
  status: string;
  sort: string;
  paymentModel: string;
  accessType: string;
};

export function campaignHref(
  filters: CampaignFilterValues,
  overrides: Partial<CampaignFilterValues> = {},
  page?: number,
  preview = false,
) {
  const merged = { ...filters, ...overrides };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value && !(key === "type" && value === "ALL")) params.set(key, value);
  }
  if (page && page > 1) params.set("page", String(page));
  if (preview) params.set("preview", "content-rewards");
  const query = params.toString();
  return query ? `/campaigns?${query}` : "/campaigns";
}

export function CampaignFilters({
  values,
  categories,
  languages,
  regions,
  preview = false,
}: {
  values: CampaignFilterValues;
  categories: string[];
  languages: string[];
  regions: string[];
  preview?: boolean;
}) {
  const tabs = [
    { value: "ALL", label: "All briefs" },
    { value: "CLIPPING", label: "Clipping" },
    { value: "UGC", label: "UGC" },
  ];
  const advancedFiltersActive = Boolean(
    values.payMin ||
      values.payMax ||
      values.budgetMin ||
      values.language ||
      values.region ||
      values.status !== "ACTIVE" ||
      values.sort !== "newest",
  );

  return (
    <div className="ed-filter-strip">
      <form action="/campaigns" method="get">
        <input type="hidden" name="type" value={values.type} />
        {preview && <input type="hidden" name="preview" value="content-rewards" />}

        <div className="ed-filter-top">
          <nav className="ed-tabs" style={{ marginBottom: 0, borderBottom: 0 }} aria-label="Campaign type">
            {tabs.map((tab) => (
              <Link
                key={tab.value}
                href={campaignHref(values, { type: tab.value }, 1, preview)}
                className={`ed-tab${values.type === tab.value ? " is-active" : ""}`}
                aria-current={values.type === tab.value ? "page" : undefined}
              >
                {tab.label}
              </Link>
            ))}
          </nav>

          <label className="ed-search">
            <span className="sr-only">Search campaigns or brands</span>
            <Search aria-hidden="true" />
            <input type="search" name="q" defaultValue={values.q} placeholder="Search briefs, brands, niches…" />
          </label>
        </div>

        <div className="ed-filter-row">
          <label className="ed-field">
            <span>Category</span>
            <select name="category" defaultValue={values.category}>
              <option value="">Any category</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="ed-field">
            <span>Platform</span>
            <select name="platform" defaultValue={values.platform}>
              <option value="">Any platform</option>
              <option value="TIKTOK">TikTok</option>
              <option value="INSTAGRAM">Instagram</option>
              <option value="YOUTUBE">YouTube</option>
            </select>
          </label>
          <label className="ed-field">
            <span>Payment model</span>
            <select name="paymentModel" defaultValue={values.paymentModel}>
              <option value="">Any model</option>
              <option value="CPM">Prize pool / Views</option>
              <option value="FLAT_PER_POST">Flat per post</option>
            </select>
          </label>
          <label className="ed-field">
            <span>Access</span>
            <select name="accessType" defaultValue={values.accessType}>
              <option value="">Any access</option>
              <option value="OPEN">Open brief</option>
              <option value="APPLICATION">Application</option>
            </select>
          </label>
        </div>

        <details style={{ marginTop: 16 }} open={advancedFiltersActive || undefined}>
          <summary style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: "var(--ink-2)" }}>
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>More filters (prize pool, language, region, sort)</span>
          </summary>
          <div className="ed-filter-row" style={{ marginTop: 14 }}>
            <label className="ed-field">
              <span>Min prize pool (PKR)</span>
              <input type="number" min="0" step="1000" name="budgetMin" defaultValue={values.budgetMin} placeholder="20000" />
            </label>
            <label className="ed-field">
              <span>Language</span>
              <select name="language" defaultValue={values.language}>
                <option value="">Any language</option>
                {languages.map((language) => <option key={language} value={language}>{language}</option>)}
              </select>
            </label>
            <label className="ed-field">
              <span>Region</span>
              <select name="region" defaultValue={values.region}>
                <option value="">Any region</option>
                {regions.map((region) => <option key={region} value={region}>{region}</option>)}
              </select>
            </label>
            <label className="ed-field">
              <span>Sort by</span>
              <select name="sort" defaultValue={values.sort}>
                <option value="newest">Newest</option>
                <option value="highest-pay">Highest pool</option>
                <option value="ending-soon">Ending soon</option>
              </select>
            </label>
          </div>
        </details>

        <div style={{ marginTop: 18, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Link className="ed-text-link" href={preview ? "/campaigns?preview=content-rewards" : "/campaigns"}>
            Reset filters
          </Link>
          <button type="submit" className="ed-btn ed-btn-ink ed-btn-sm">
            Apply filters <ArrowUpRight aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
