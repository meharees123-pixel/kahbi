import Link from "next/link";
import { sitePath } from "@/lib/site-config";

type Breadcrumb = { name: string; href: string };

export default function Breadcrumbs({ items }: { items: Breadcrumb[] }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: sitePath(item.href),
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        {items.map((item, index) => <span key={item.href}>{index > 0 && <span className="breadcrumb-separator" aria-hidden="true">/</span>}{index === items.length - 1 ? <span aria-current="page">{item.name}</span> : <Link href={item.href}>{item.name}</Link>}</span>)}
      </nav>
    </>
  );
}
