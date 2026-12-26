import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MarketplaceApiService } from '../marketplace/marketplace-api.service';
import { PublicFooterComponent, PublicHeaderComponent } from '../marketplace/public-site.components';
import { MarketplaceSeoService } from '../marketplace/seo.service';
import { LEGAL_PAGES, LegalPage } from './legal-content';

interface PrivacyRequestForm {
  requestType: 'ACCESS' | 'CORRECT' | 'DELETE' | 'OTHER';
  name: string;
  email: string;
  phone: string;
  accountPhone: string;
  details: string;
  verificationAcknowledged: boolean;
}

@Component({
  selector: 'kahbi-legal-center',
  standalone: true,
  imports: [FormsModule, RouterLink, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './legal-center.component.html',
  styleUrl: './legal-center.component.css'
})
export class LegalCenterComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(MarketplaceSeoService);
  private readonly api = inject(MarketplaceApiService);

  page: LegalPage | null = null;
  path = '';
  notFound = false;
  requestState: 'idle' | 'sending' | 'sent' | 'error' = 'idle';
  requestId = '';
  requestError = '';
  request: PrivacyRequestForm = {
    requestType: 'DELETE',
    name: '',
    email: '',
    phone: '',
    accountPhone: '',
    details: '',
    verificationAcknowledged: false
  };

  ngOnInit(): void {
    this.path = this.route.snapshot.url.map((segment) => segment.path).join('/');
    this.page = LEGAL_PAGES[this.path] || null;
    if (!this.page) {
      this.notFound = true;
      this.seo.update({
        title: 'Legal page not found | KABHI',
        description: 'This KABHI legal page could not be found.',
        path: this.path
      });
      return;
    }
    this.seo.update({
      title: `${this.page.title} | KABHI`,
      description: this.page.description,
      keywords: ['KABHI', this.page.title, 'Qatar marketplace', 'privacy', 'terms'],
      path: this.path,
      schema: [
        this.seo.breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Legal & privacy', path: '/platform-policies' },
          { name: this.page.title, path: this.path }
        ])
      ]
    });
  }

  sectionId(heading: string): string {
    return heading.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
  }

  submitPrivacyRequest(): void {
    if (this.requestState === 'sending') return;
    if (!this.request.name.trim() || !this.request.email.trim() || !this.request.details.trim() ||
      !this.request.verificationAcknowledged || (this.request.requestType === 'DELETE' && !this.request.accountPhone.trim())) {
      this.requestState = 'error';
      this.requestError = 'Complete the required fields and acknowledge the verification statement.';
      return;
    }
    this.requestState = 'sending';
    this.requestError = '';
    this.api.submitPrivacyRequest(this.request).subscribe({
      next: (result) => {
        this.requestState = 'sent';
        this.requestId = result.requestId;
      },
      error: (error: unknown) => {
        this.requestState = 'error';
        this.requestError = error instanceof HttpErrorResponse && error.error?.error
          ? String(error.error.error)
          : 'The request could not be submitted. Please try again or use the contact page.';
      }
    });
  }
}
