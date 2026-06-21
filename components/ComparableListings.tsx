"use client";

import type { ComparableListing } from "@/lib/types";

type Props = {
  listings: ComparableListing[];
  onChange: (listings: ComparableListing[]) => void;
};

const blankComparable: ComparableListing = {
  source: "Manual",
  title: "",
  price: 0,
  shippingCost: 0,
  totalPrice: 0,
  condition: "",
  url: "",
  notes: ""
};

export function ComparableListings({ listings, onChange }: Props) {
  function update(index: number, patch: Partial<ComparableListing>) {
    const next = listings.map((listing, itemIndex) => {
      if (itemIndex !== index) return listing;
      const updated = { ...listing, ...patch };
      const price = Number(updated.price || 0);
      const shippingCost = Number(updated.shippingCost || 0);
      return { ...updated, price, shippingCost, totalPrice: Math.round((price + shippingCost) * 100) / 100 };
    });
    onChange(next);
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Candidate listings / comps</h2>
          <p className="text-sm text-muted">Add the places you found this item. URLs appear in ranked results when provided.</p>
        </div>
        <button
          type="button"
          onClick={() => onChange([...listings, { ...blankComparable }])}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
        >
          Add listing
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {listings.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-300 p-4 text-sm text-muted">
            No extra listings yet. Ranking can include the main deal above, but add 2-10 listings here for a real comparison.
          </div>
        ) : listings.map((listing, index) => (
          <div key={index} className="grid gap-3 rounded-md border border-slate-200 p-3 md:grid-cols-12">
            <input
              aria-label="Comparable title"
              value={listing.title}
              onChange={(event) => update(index, { title: event.target.value })}
              placeholder="Comparable listing title"
              className="rounded-md border border-slate-300 px-3 py-2 md:col-span-5"
            />
            <input
              aria-label="Comparable source"
              value={listing.source}
              onChange={(event) => update(index, { source: event.target.value })}
              placeholder="Source"
              className="rounded-md border border-slate-300 px-3 py-2 md:col-span-2"
            />
            <input
              aria-label="Comparable price"
              value={listing.price || ""}
              onChange={(event) => update(index, { price: Number(event.target.value) })}
              type="number"
              min="0"
              step="0.01"
              placeholder="Price"
              className="rounded-md border border-slate-300 px-3 py-2 md:col-span-2"
            />
            <input
              aria-label="Comparable shipping"
              value={listing.shippingCost || ""}
              onChange={(event) => update(index, { shippingCost: Number(event.target.value) })}
              type="number"
              min="0"
              step="0.01"
              placeholder="Shipping"
              className="rounded-md border border-slate-300 px-3 py-2 md:col-span-2"
            />
            <button
              type="button"
              onClick={() => onChange(listings.filter((_, itemIndex) => itemIndex !== index))}
              className="rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 md:col-span-1"
            >
              Remove
            </button>
            <input
              aria-label="Comparable condition"
              value={listing.condition || ""}
              onChange={(event) => update(index, { condition: event.target.value })}
              placeholder="Condition"
              className="rounded-md border border-slate-300 px-3 py-2 md:col-span-3"
            />
            <input
              aria-label="Comparable URL"
              value={listing.url || ""}
              onChange={(event) => update(index, { url: event.target.value })}
              placeholder="URL"
              className="rounded-md border border-slate-300 px-3 py-2 md:col-span-4"
            />
            <input
              aria-label="Comparable notes"
              value={listing.notes || ""}
              onChange={(event) => update(index, { notes: event.target.value })}
              placeholder="Notes"
              className="rounded-md border border-slate-300 px-3 py-2 md:col-span-5"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
