import { Component, OnInit, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MarketplaceSeoService } from '../marketplace/seo.service';
import { PublicFooterComponent, PublicHeaderComponent } from '../marketplace/public-site.components';
import { blogArticles } from '../marketplace/public-content';

@Component({
  selector: 'kahbi-blog-page',
  standalone: true,
  imports: [NgIcon, RouterLink, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './blog-page.component.html',
  styleUrl: './blog-page.component.css'
})
export class BlogPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(MarketplaceSeoService);

  readonly articles = blogArticles;
  article = blogArticles[0];
  isIndex = true;
  notFound = false;

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug');
    this.isIndex = !slug;
    if (slug) {
      const article = blogArticles.find((item) => item.slug === slug);
      if (!article) {
        this.notFound = true;
        this.seo.update({ title: 'Article not found | KABHI Journal', description: 'This KABHI Journal article could not be found.', path: `blog/${slug}` });
        return;
      }
      this.article = article;
      this.seo.update({
        title: `${article.title} | KABHI Journal`,
        description: article.description,
        keywords: [article.category, 'Qatar food', 'KABHI'],
        path: `blog/${article.slug}`,
        schema: [
          { '@context': 'https://schema.org', '@type': 'Article', headline: article.title, description: article.description, author: { '@type': 'Organization', name: 'KABHI' }, publisher: this.seo.organizationSchema(), mainEntityOfPage: this.seo.canonicalUrl(`blog/${article.slug}`) },
          this.seo.breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Journal', path: '/blog' }, { name: article.title, path: `blog/${article.slug}` }])
        ]
      });
    } else {
      this.seo.update({
        title: 'KABHI Journal | Food, restaurants and AI in Qatar',
        description: 'Food guides, restaurant discovery advice, Qatar food culture, and ideas at the intersection of AI and food.',
        keywords: ['Qatar food guide', 'restaurant guide Qatar', 'AI food discovery'],
        path: 'blog',
        schema: this.seo.breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Journal', path: '/blog' }])
      });
    }
  }
}
