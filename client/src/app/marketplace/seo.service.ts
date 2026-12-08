import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

const SITE_ORIGIN = 'https://kabhiofficial.com';
const SOCIAL_IMAGE = `${SITE_ORIGIN}/assets/banners/qatars-local-table.webp`;

export interface SeoMetadata {
  title: string;
  description: string;
  keywords?: string[];
  path: string;
  robots?: string;
  schema?: unknown | unknown[];
}

@Injectable({ providedIn: 'root' })
export class MarketplaceSeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  update(metadata: SeoMetadata): void {
    const canonical = this.canonicalUrl(metadata.path);
    this.title.setTitle(metadata.title);
    this.meta.updateTag({ name: 'description', content: metadata.description });
    this.meta.updateTag({ name: 'keywords', content: (metadata.keywords || []).join(', ') });
    this.meta.updateTag({ name: 'robots', content: metadata.robots || 'index,follow,max-image-preview:large' });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:site_name', content: 'KABHI' });
    this.meta.updateTag({ property: 'og:title', content: metadata.title });
    this.meta.updateTag({ property: 'og:description', content: metadata.description });
    this.meta.updateTag({ property: 'og:url', content: canonical });
    this.meta.updateTag({ property: 'og:locale', content: 'en_QA' });
    this.meta.updateTag({ property: 'og:image', content: SOCIAL_IMAGE });
    this.meta.updateTag({ property: 'og:image:alt', content: 'A local Qatar dining table' });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: metadata.title });
    this.meta.updateTag({ name: 'twitter:description', content: metadata.description });
    this.meta.updateTag({ name: 'twitter:image', content: SOCIAL_IMAGE });

    let canonicalLink = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = this.document.createElement('link');
      canonicalLink.rel = 'canonical';
      this.document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonical;

    this.document.head.querySelector('#kabhi-page-schema')?.remove();
    if (metadata.schema) {
      const schemaScript = this.document.createElement('script');
      schemaScript.id = 'kabhi-page-schema';
      schemaScript.type = 'application/ld+json';
      schemaScript.textContent = JSON.stringify(metadata.schema);
      this.document.head.appendChild(schemaScript);
    }
  }

  canonicalUrl(path: string): string {
    const normalizedPath = `/${path.replace(/^\/+|\/+$/g, '')}`;
    return `${SITE_ORIGIN}${normalizedPath === '/' ? '' : normalizedPath}`;
  }

  organizationSchema(): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'KABHI',
      url: SITE_ORIGIN,
      logo: `${SITE_ORIGIN}/assets/kabhi-logo.svg`,
      areaServed: { '@type': 'Country', name: 'Qatar' }
    };
  }

  websiteSchema(): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'KABHI',
      url: SITE_ORIGIN,
      description: 'Discover restaurants, meals, and offers in Qatar with AI-powered food discovery.',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_ORIGIN}/search?search={search_term_string}`,
        'query-input': 'required name=search_term_string'
      }
    };
  }

  webApplicationSchema(): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'KABHI AI Food Marketplace',
      applicationCategory: 'Food & Drink',
      operatingSystem: 'Web',
      areaServed: { '@type': 'Country', name: 'Qatar' },
      description: 'AI-powered food discovery and restaurant marketplace for Qatar.'
    };
  }

  breadcrumbSchema(items: { name: string; path: string }[]): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: this.canonicalUrl(item.path)
      }))
    };
  }
}
