import Link from "next/link";
import { DealForm } from "@/components/DealForm";

export default function ReviewPage() {
  return (
    <main className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex items-center justify-between gap-4">
          <Link href="/" className="text-sm font-semibold text-teal-700 hover:text-teal-900">
            Deal Reviewer AI
          </Link>
          <span className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-muted">
            Manual mode available
          </span>
        </div>
        <DealForm />
      </div>
    </main>
  );
}
