import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MarketplaceApiService, MarketplaceChatMessage, MarketplaceChatSource } from './marketplace-api.service';
import { MarketplaceSeoService } from './seo.service';
import { PublicFooterComponent, PublicHeaderComponent } from './public-site.components';
import { ScrollRevealDirective } from '../shared/premium-motion.directive';
import { AnalyticsService } from '../analytics.service';

@Component({
  selector: 'kahbi-marketplace-chat',
  standalone: true,
  imports: [FormsModule, NgIcon, RouterLink, ScrollRevealDirective, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './marketplace-chat.component.html',
  styleUrl: './marketplace-chat.component.css'
})
export class MarketplaceChatComponent implements OnInit {
  private readonly api = inject(MarketplaceApiService);
  private readonly seo = inject(MarketplaceSeoService);
  private readonly analytics = inject(AnalyticsService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  messages: (MarketplaceChatMessage & { sources?: MarketplaceChatSource[] })[] = [
    { role: 'assistant', content: 'Hi, I’m your KABHI marketplace guide. Ask me about how KABHI works, restaurant onboarding, AI discovery, or delivery.' }
  ];
  prompt = '';
  sending = false;
  error = '';
  readonly suggestions = ['How can my restaurant join?', 'Who handles delivery?', 'What can KABHI AI do?'];

  ngOnInit(): void {
    this.analytics.trackEvent('ai_chat_opened', { responseType: 'marketplace_support' });
    this.seo.update({
      title: 'Ask the KABHI Marketplace Guide',
      description: 'Get answers about KABHI, restaurant onboarding, partnership terms, AI discovery, and the marketplace.',
      keywords: ['KABHI support chatbot', 'restaurant onboarding Qatar', 'KABHI AI'],
      path: 'marketplace-chat',
      schema: this.seo.breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Marketplace guide', path: '/marketplace-chat' }])
    });
  }

  ask(question = this.prompt): void {
    const text = question.trim();
    if (!text || this.sending) return;
    this.analytics.trackEvent('ai_chat_message_sent', { responseType: 'marketplace_support' });
    this.prompt = '';
    this.error = '';
    this.messages = [...this.messages, { role: 'user', content: text }];
    const context = this.messages.slice(1).slice(-8).map(({ role, content }) => ({ role, content }));
    this.sending = true;
    const startedAt = Date.now();
    this.api.sendMarketplaceChat(context).subscribe({
      next: (response) => {
        const sources = response.sources.filter((source) => source.href.startsWith('/') && !source.href.startsWith('//'));
        this.messages = [...this.messages, { role: 'assistant', content: response.reply, sources }];
        this.sending = false;
        this.changeDetector.markForCheck();
        this.analytics.trackEvent('ai_chat_recommendation_generated', {
          responseType: 'marketplace_support',
          recommendationCount: response.sources.length,
          responseTimeMs: Date.now() - startedAt
        });
      },
      error: () => {
        this.messages = [...this.messages, { role: 'assistant', content: 'I can’t reach the marketplace guide right now. Please try again in a moment, or browse the FAQs.' }];
        this.error = 'The marketplace help service is temporarily unavailable.';
        this.sending = false;
        this.changeDetector.markForCheck();
      }
    });
  }
}
