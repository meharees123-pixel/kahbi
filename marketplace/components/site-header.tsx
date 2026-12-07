"use client";

import Link from "next/link";
import { useState } from "react";

const orderUrl = process.env.NEXT_PUBLIC_ORDERING_URL || "http://localhost:4200";

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="nav-wrap">
        <Link className="brand" href="/" aria-label="KABHI home"><span className="brand-symbol">k</span><span>KABHI</span><span className="brand-dot">.</span></Link>
        <nav className={`nav-links${menuOpen ? " nav-open" : ""}`} aria-label="Main navigation">
          <Link href="/restaurants" onClick={() => setMenuOpen(false)}>Restaurants</Link><Link href="/ai-food-assistant" onClick={() => setMenuOpen(false)}>AI features</Link><Link href="/marketplace" onClick={() => setMenuOpen(false)}>Marketplace</Link><Link href="/pricing" onClick={() => setMenuOpen(false)}>Pricing</Link><Link href="/success-stories" onClick={() => setMenuOpen(false)}>Stories</Link><Link href="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>
          <div className="mobile-nav-ctas"><a className="button button-dark" href={`${orderUrl.replace(/\/$/, "")}/partner/register`}>Join KABHI <span aria-hidden="true">↗</span></a><a className="button button-light" href={orderUrl}>Order food</a></div>
        </nav>
        <div className="nav-ctas"><a className="nav-order" href={orderUrl}>Order food</a><a className="button button-dark nav-join" href={`${orderUrl.replace(/\/$/, "")}/partner/register`}>Join KABHI <span aria-hidden="true">↗</span></a></div>
        <button className="menu-toggle" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><span /><span /></button>
      </div>
    </header>
  );
}
