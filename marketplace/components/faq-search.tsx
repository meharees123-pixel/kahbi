"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { marketplacePath } from "@/lib/site-config";

type SearchResult = { title: string; href: string; excerpt: string };

export default function FAQSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus("");
    setResults([]);
    try {
      const response = await fetch(marketplacePath(`/api/support-chat/search?q=${encodeURIComponent(query.trim())}`));
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "FAQ search is unavailable. Please try again.");
      setResults(payload.results as SearchResult[]);
      if (!payload.results.length) setStatus("No close matches yet. Try another question or contact our team.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "FAQ search is unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="faq-search" aria-labelledby="faq-search-heading">
      <div>
        <span className="faq-search-kicker">QUICK ANSWERS</span>
        <h2 id="faq-search-heading">What would you like to know?</h2>
      </div>
      <form className="faq-search-form" onSubmit={search}>
        <label className="visually-hidden" htmlFor="faq-search-input">Search KABHI help topics</label>
        <input id="faq-search-input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “how do I partner?”" minLength={2} maxLength={200} required />
        <button className="button button-dark" type="submit" disabled={loading}>{loading ? "Searching…" : "Search"} <span aria-hidden="true">⌕</span></button>
      </form>
      <p className="faq-search-status" aria-live="polite">{status}</p>
      {results.length > 0 && <div className="faq-search-results">{results.map((result) => <article key={`${result.href}-${result.title}`}><h3><Link href={result.href}>{result.title} <span aria-hidden="true">↗</span></Link></h3><p>{result.excerpt}</p></article>)}</div>}
    </section>
  );
}
