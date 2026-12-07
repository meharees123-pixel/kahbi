import Link from "next/link";

const orderUrl = process.env.NEXT_PUBLIC_ORDERING_URL || "http://localhost:4200";
const instagramUrl = process.env.NEXT_PUBLIC_INSTAGRAM_URL;
const linkedinUrl = process.env.NEXT_PUBLIC_LINKEDIN_URL;

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="section-shell">
        <div className="footer-main">
          <div className="footer-brand"><Link className="brand brand-inverse" href="/"><span className="brand-symbol">k</span><span>KABHI</span><span className="brand-dot">.</span></Link><p>Good food, found a better way.<br />Made with care in Qatar. <span>✳</span></p><div className="social-links">{instagramUrl && <a href={instagramUrl} aria-label="Instagram">ig</a>}{linkedinUrl && <a href={linkedinUrl} aria-label="LinkedIn">in</a>}</div></div>
          <div className="footer-column"><span>DISCOVER</span><Link href="/restaurants">Restaurants</Link><Link href="/food-delivery-qatar">Food in Qatar</Link><Link href="/cuisines">Cuisines</Link><Link href="/locations">Locations</Link><Link href="/blog">Journal</Link><Link href="/ai-food-assistant">AI food assistant</Link><a href={orderUrl}>Explore the marketplace</a></div>
          <div className="footer-column"><span>PARTNER WITH US</span><Link href="/for-restaurants">For restaurants</Link><Link href="/partner-with-kabhi">Become a partner</Link><Link href="/pricing">Pricing</Link><Link href="/success-stories">Success stories</Link></div>
          <div className="footer-column"><span>HERE TO HELP</span><Link href="/faq">FAQs</Link><Link href="/contact">Contact us</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms of use</Link></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} KABHI. Made for Qatar.</span><span className="footer-location">Doha, Qatar <i>✳</i></span><span>Food, your way.</span></div>
      </div>
    </footer>
  );
}
