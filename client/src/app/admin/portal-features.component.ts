import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AnalyticsService } from '../analytics.service';
import { MARKETPLACE_API_BASE_URL } from '../marketplace/marketplace-api.service';

export type PortalFeatureSection =
  | 'admin-dashboard-notes'
  | 'admin-notes'
  | 'admin-policies'
  | 'admin-support'
  | 'restaurant-policies'
  | 'restaurant-support';

interface AdminNote {
  _id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Policy {
  _id: string;
  title: string;
  description: string;
  content: string;
  category: string;
  version: string;
  status: 'Draft' | 'Published' | 'Archived';
  effectiveDate: string | null;
  expiresAt: string | null;
  mandatory: boolean;
  requiresAcceptance: boolean;
  targetScope?: 'GLOBAL' | 'SELECTED';
  targetRestaurantIds?: string[];
  applyToFutureRestaurants?: boolean;
  acceptanceStatus?: 'Accepted' | 'Pending' | 'Updated' | 'Expired';
}

interface PolicyTargetRestaurant {
  _id: string;
  name: string;
  status: string;
}

interface PolicyAcceptanceRecord {
  action: string;
  createdAt: string;
  restaurantId?: { name: string };
}

interface RestaurantAcceptanceRecord {
  restaurant: { name: string };
  latest: { action: string } | null;
}

interface SupportMessage {
  id: string;
  authorName: string;
  authorRole: string;
  content: string;
  isInternal: boolean;
  createdAt: string;
  attachments: { id: string; filename: string; mimeType: string; size: number }[];
}

interface SupportTicket {
  _id: string;
  id: string;
  ticketNumber: string;
  restaurantId: string;
  restaurantName: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  assignedAdminId: string | null;
  updatedAt: string;
  createdAt: string;
  messages: SupportMessage[];
  history?: SupportTicketHistory[];
}

interface SupportTicketHistory {
  action: string;
  actionType?: string;
  createdAt: string;
  userName?: string;
  userRole?: string;
  role?: string;
}

interface PortalNotification {
  _id: string;
  title: string;
  message: string;
  resourceType: 'POLICY' | 'TICKET';
  resourceId: string;
  isRead: boolean;
  createdAt: string;
}

interface SupportMetrics {
  open: number;
  critical: number;
  today: number;
  resolved: number;
  averageResolutionMs: number | null;
  averageResponseMs: number | null;
  categories: { _id: string; count: number }[];
}

type FeatureToast = { type: 'success' | 'warning' | 'error' | 'info'; message: string };

@Component({
  selector: 'kahbi-portal-features',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="feature-shell" [attr.aria-busy]="loading">
      <header class="feature-header">
        <div>
          <span class="feature-eyebrow">{{ isAdmin ? 'KABHI OPERATIONS' : 'RESTAURANT OPERATIONS' }}</span>
          <h2>{{ pageTitle }}</h2>
        </div>
        <button type="button" class="feature-button secondary" (click)="load()" [disabled]="loading">
          {{ loading ? 'Loading…' : 'Refresh' }}
        </button>
      </header>

      <div class="feature-toast" *ngIf="toast" [ngClass]="toast.type"
        [attr.role]="toast.type === 'error' ? 'alert' : 'status'"
        [attr.aria-live]="toast.type === 'error' ? 'assertive' : 'polite'">
        <span>{{ toast.message }}</span>
        <button type="button" class="feature-link" (click)="dismissToast()" aria-label="Dismiss notification">×</button>
      </div>

      <ng-container *ngIf="section === 'admin-dashboard-notes'">
        <section class="feature-card dashboard-notes">
          <div class="feature-row">
            <div><h3>Recent admin notes</h3><p class="feature-muted">Internal only · visible to platform administrators</p></div>
            <button type="button" class="feature-button" (click)="openAdminSection('notes')">Open notes</button>
          </div>
          <p *ngIf="loading" class="feature-muted" role="status">Loading notes…</p>
          <article class="note-preview" *ngFor="let note of notes.slice(0, 4)">
            <span class="pin-mark" *ngIf="note.isPinned" aria-label="Pinned">Pinned</span>
            <strong>{{ note.title }}</strong><small>{{ note.category }} · {{ note.updatedAt | date:'mediumDate' }}</small>
          </article>
          <p *ngIf="!loading && !notes.length" class="feature-muted">No notes yet. Create an internal note for your team.</p>
        </section>
      </ng-container>

      <ng-container *ngIf="section === 'admin-notes'">
        <div class="feature-toolbar">
          <input [(ngModel)]="noteQuery" placeholder="Search notes, tags, or categories" aria-label="Search notes" (keyup.enter)="loadNotes()">
          <select [(ngModel)]="noteCategory" aria-label="Filter notes by category" (ngModelChange)="loadNotes()">
            <option value="">All categories</option><option *ngFor="let category of noteCategories" [value]="category">{{ category }}</option>
          </select>
          <button type="button" class="feature-button" (click)="loadNotes()">Search</button>
        </div>
        <div class="feature-grid notes-grid">
          <section class="feature-card note-editor">
            <div class="feature-row"><h3>{{ editingNoteId ? 'Edit note' : 'Create note' }}</h3><button *ngIf="editingNoteId" type="button" class="feature-link" (click)="resetNote()">Cancel edit</button></div>
            <label>Title<input [(ngModel)]="noteDraft.title" maxlength="160" required></label>
            <label>Category<input [(ngModel)]="noteDraft.category" maxlength="80" placeholder="Operations, Payments, Complaints…" required></label>
            <label>Tags<input [(ngModel)]="noteTagsText" maxlength="800" placeholder="Comma-separated tags"></label>
            <div class="editor-toolbar" aria-label="Rich text formatting">
              <button type="button" (click)="wrapNote('**')" aria-label="Bold">Bold</button>
              <button type="button" (click)="wrapNote('*')" aria-label="Italic">Italic</button>
              <button type="button" (click)="prefixNoteList()">List</button>
            </div>
            <label>Description<textarea #noteEditor [(ngModel)]="noteDraft.description" rows="8" maxlength="12000" placeholder="Use the formatting controls for bold, italic, and lists."></textarea></label>
            <button type="button" class="feature-button" (click)="saveNote()" [disabled]="saving || !noteDraft.title.trim() || !noteDraft.category.trim()">
              {{ saving ? 'Saving…' : editingNoteId ? 'Save note' : 'Create note' }}
            </button>
          </section>
          <div class="notes-results">
            <section class="feature-card" *ngIf="pinnedNotes.length">
              <h3>Pinned notes <span class="feature-count">{{ pinnedNotes.length }}</span></h3>
              <article class="note-card pinned" *ngFor="let note of pinnedNotes">
                <ng-container *ngTemplateOutlet="noteContent; context: { $implicit: note }"></ng-container>
              </article>
            </section>
            <section class="feature-card">
              <h3>{{ noteQuery || noteCategory ? 'Search results' : 'Recent notes' }} <span class="feature-count">{{ recentNotes.length }}</span></h3>
              <p *ngIf="loading" class="feature-muted" role="status">Loading notes…</p>
              <article class="note-card" *ngFor="let note of recentNotes">
                <ng-container *ngTemplateOutlet="noteContent; context: { $implicit: note }"></ng-container>
              </article>
              <p *ngIf="!loading && !notes.length" class="feature-empty">No notes match your search.</p>
            </section>
          </div>
        </div>
        <ng-template #noteContent let-note>
          <div class="feature-row note-title-row">
            <div><strong>{{ note.title }}</strong><small>{{ note.category }} · Updated {{ note.updatedAt | date:'short' }}</small></div>
            <div class="feature-actions">
              <button type="button" class="feature-link" [disabled]="saving" (click)="togglePin(note)">{{ note.isPinned ? 'Unpin' : 'Pin' }}</button>
              <button type="button" class="feature-link" (click)="editNote(note)">Edit</button>
              <button type="button" class="feature-link danger" [disabled]="saving" (click)="deleteNote(note)">Delete</button>
            </div>
          </div>
          <div class="rich-content" [innerHTML]="formatRichText(note.description)"></div>
          <div class="tag-list" *ngIf="note.tags?.length"><span *ngFor="let tag of note.tags">{{ tag }}</span></div>
        </ng-template>
      </ng-container>

      <ng-container *ngIf="section === 'admin-policies'">
        <div class="feature-toolbar">
          <input [(ngModel)]="policyQuery" placeholder="Search policies" aria-label="Search policies" (keyup.enter)="loadPolicies()">
          <select [(ngModel)]="policyStatus" aria-label="Filter by policy status" (ngModelChange)="loadPolicies()">
            <option value="">All statuses</option><option>Draft</option><option>Published</option><option>Archived</option>
          </select>
          <select [(ngModel)]="policyCategory" aria-label="Filter by policy category" (ngModelChange)="loadPolicies()">
            <option value="">All categories</option><option *ngFor="let category of policyCategories" [value]="category">{{ category }}</option>
          </select>
          <button type="button" class="feature-button" (click)="loadPolicies()">Search</button>
        </div>
        <section class="feature-card operations-analytics" *ngIf="operationsAnalytics">
          <div class="feature-row"><h3>Policy & support activity</h3><span class="feature-muted">Live platform records</span></div>
          <div class="analytics-summary">
            <article><span>Policy acceptances</span><strong>{{ acceptanceCount }}</strong></article>
            <article><span>Support tickets resolved</span><strong>{{ operationsAnalytics.resolvedTickets }}</strong></article>
            <article><span>Average resolution</span><strong>{{ duration(operationsAnalytics.averageResolutionMs) }}</strong></article>
          </div>
          <div class="history-list" *ngIf="operationsAnalytics.policyViews.length"><strong>Most viewed policies</strong><span *ngFor="let view of operationsAnalytics.policyViews">{{ view.policy?.title || 'Policy' }} · {{ view.views }} views</span></div>
          <div class="history-list" *ngIf="operationsAnalytics.ticketCategories.length"><strong>Most reported issues</strong><span *ngFor="let category of operationsAnalytics.ticketCategories">{{ category._id }} · {{ category.count }}</span></div>
        </section>
        <div class="feature-grid policy-grid">
          <section class="feature-card policy-editor">
            <div class="feature-row"><h3>{{ editingPolicyId ? 'Edit policy' : 'Create policy' }}</h3><button *ngIf="editingPolicyId" type="button" class="feature-link" (click)="resetPolicy()">Cancel</button></div>
            <label>Title<input [(ngModel)]="policyDraft.title" maxlength="180" required></label>
            <label>Type / category<select [(ngModel)]="policyDraft.category"><option *ngFor="let category of policyCategories" [value]="category">{{ category }}</option></select></label>
            <label>Audience<select [(ngModel)]="policyDraft.targetScope"><option value="GLOBAL">All restaurants</option><option value="SELECTED">Selected restaurants</option></select></label>
            <fieldset class="policy-targets" *ngIf="policyDraft.targetScope === 'SELECTED'">
              <legend>Select restaurants</legend>
              <label class="feature-check" *ngFor="let restaurant of policyRestaurants">
                <input type="checkbox" [checked]="policyDraft.targetRestaurantIds.includes(restaurant._id)" (change)="togglePolicyRestaurant(restaurant._id, $event)">
                <span>{{ restaurant.name }} · {{ restaurant.status }}</span>
              </label>
              <p class="feature-muted" *ngIf="!policyRestaurantsLoaded">Loading restaurants…</p>
              <p class="feature-error" *ngIf="policyRestaurantsLoaded && !policyRestaurants.length">No restaurants are available to assign.</p>
            </fieldset>
            <label class="feature-check" *ngIf="policyDraft.targetScope === 'SELECTED'"><input [(ngModel)]="policyDraft.applyToFutureRestaurants" type="checkbox"> Include future restaurants too</label>
            <label>Summary<input [(ngModel)]="policyDraft.description" maxlength="1000"></label>
            <label>Document<textarea [(ngModel)]="policyDraft.content" rows="9" maxlength="100000" required></textarea></label>
            <div class="date-fields"><label>Effective date<input [(ngModel)]="policyDraft.effectiveDate" type="date"></label><label>Expires (optional)<input [(ngModel)]="policyDraft.expiresAt" type="date"></label></div>
            <label class="feature-check"><input [(ngModel)]="policyDraft.mandatory" type="checkbox"> Mandatory for restaurants</label>
            <label class="feature-check"><input [(ngModel)]="policyDraft.requiresAcceptance" type="checkbox"> Requires acceptance</label>
            <button type="button" class="feature-button" (click)="savePolicy()" [disabled]="saving || !policyDraft.title.trim() || !policyDraft.content.trim() || (policyDraft.targetScope === 'SELECTED' && !policyDraft.targetRestaurantIds.length)">{{ saving ? 'Saving…' : editingPolicyId ? 'Save policy version' : 'Save draft' }}</button>
          </section>
          <div class="policy-results">
            <section class="feature-card">
              <h3>Policies & agreements <span class="feature-count">{{ policies.length }}</span></h3>
              <p *ngIf="loading" class="feature-muted" role="status">Loading policies…</p>
              <article class="policy-row" *ngFor="let policy of policies">
                <button type="button" class="policy-select" (click)="previewPolicy(policy)">
                  <strong>{{ policy.title }}</strong><small>{{ policy.category }} · v{{ policy.version }} · {{ policy.targetScope === 'SELECTED' ? (policy.targetRestaurantIds?.length || 0) + ' selected' : 'All restaurants' }}</small>
                  <span class="policy-status" [attr.data-status]="policy.status">{{ policy.status }}</span>
                </button>
                <div class="feature-actions">
                  <button type="button" class="feature-link" (click)="loadPolicyVersions(policy)">Versions</button>
                  <button type="button" class="feature-link" (click)="loadPolicyAcceptances(policy)">Acceptance</button>
                  <button type="button" class="feature-link" *ngIf="policy.status === 'Draft'" [disabled]="saving" (click)="publishPolicy(policy)">{{ saving ? 'Publishing…' : 'Publish' }}</button>
                  <button type="button" class="feature-link" *ngIf="policy.status === 'Published'" (click)="editPolicy(policy)">New version</button>
                  <button type="button" class="feature-link danger" *ngIf="policy.status === 'Published'" [disabled]="saving" (click)="archivePolicy(policy)">{{ saving ? 'Saving…' : 'Archive' }}</button>
                  <button type="button" class="feature-link" *ngIf="policy.status === 'Draft'" (click)="editPolicy(policy)">Edit</button>
                </div>
              </article>
              <p *ngIf="!loading && !policies.length" class="feature-empty">No policies match these filters.</p>
            </section>
            <section class="feature-card" *ngIf="selectedPolicy">
              <div class="feature-row"><div><h3>{{ selectedPolicy.title }}</h3><small>{{ selectedPolicy.category }} · Version {{ selectedPolicy.version }}</small></div><button type="button" class="feature-link" (click)="selectedPolicy = null">Close preview</button></div>
              <p class="feature-muted">{{ selectedPolicy.description }}</p>
              <pre class="document-content">{{ selectedPolicy.content }}</pre>
              <div class="feature-actions">
                <button type="button" class="feature-link" (click)="loadPolicyVersions(selectedPolicy)">View version history</button>
                <button type="button" class="feature-link" (click)="loadPolicyAcceptances(selectedPolicy)">Restaurant acceptance history</button>
              </div>
              <div class="history-list" *ngIf="policyHistory.length"><strong>Version history</strong><span *ngFor="let version of policyHistory">v{{ version.version }} · {{ version.status }} · {{ version.updatedAt | date:'short' }}</span></div>
              <div class="history-list" *ngIf="policyAcceptances.length"><strong>Acceptance history</strong><span *ngFor="let acceptance of policyAcceptances">{{ acceptance.restaurantId?.name || 'Restaurant' }} · {{ acceptance.action }} · {{ acceptance.createdAt | date:'short' }}</span></div>
              <div class="history-list" *ngIf="restaurantAcceptanceStatus.length"><strong>Restaurant responses</strong><span *ngFor="let entry of restaurantAcceptanceStatus">{{ entry.restaurant.name }} · {{ entry.latest?.action || 'No response' }}</span></div>
            </section>
          </div>
        </div>
      </ng-container>

      <ng-container *ngIf="section === 'restaurant-policies'">
        <div class="feature-toolbar">
          <input [(ngModel)]="policyQuery" placeholder="Search published policies" aria-label="Search published policies" (keyup.enter)="loadPolicies()">
          <select [(ngModel)]="policyCategory" aria-label="Filter by category" (ngModelChange)="loadPolicies()">
            <option value="">All categories</option><option *ngFor="let category of policyCategories" [value]="category">{{ category }}</option>
          </select>
          <button type="button" class="feature-button" (click)="loadPolicies()">Search</button>
        </div>
        <div class="feature-grid restaurant-policy-grid">
          <section class="feature-card">
            <h3>Published policies <span class="feature-count">{{ policies.length }}</span></h3>
            <p *ngIf="loading" class="feature-muted" role="status">Loading policies…</p>
            <button type="button" class="restaurant-policy-row" *ngFor="let policy of policies" (click)="openRestaurantPolicy(policy)">
              <span><strong>{{ policy.title }}</strong><small>{{ policy.category }} · Version {{ policy.version }}</small><small>Effective {{ policy.effectiveDate ? (policy.effectiveDate | date:'mediumDate') : 'upon publication' }}</small></span>
              <span class="policy-status" [attr.data-status]="policy.acceptanceStatus">{{ policy.acceptanceStatus }}</span>
            </button>
            <p *ngIf="!loading && !policies.length" class="feature-empty">There are no published policies matching these filters.</p>
          </section>
          <section class="feature-card" *ngIf="selectedPolicy">
            <div class="feature-row"><div><h3>{{ selectedPolicy.title }}</h3><small>{{ selectedPolicy.category }} · Version {{ selectedPolicy.version }}</small></div><button type="button" class="feature-link" (click)="selectedPolicy = null">Close</button></div>
            <p class="feature-muted">{{ selectedPolicy.description }}</p>
            <p class="policy-date">Effective {{ selectedPolicy.effectiveDate ? (selectedPolicy.effectiveDate | date:'longDate') : 'upon publication' }}<span *ngIf="selectedPolicy.expiresAt"> · Expires {{ selectedPolicy.expiresAt | date:'longDate' }}</span></p>
            <pre class="document-content">{{ selectedPolicy.content }}</pre>
            <div class="feature-actions">
              <button type="button" class="feature-button secondary" (click)="downloadPolicy(selectedPolicy)">Download policy</button>
              <button type="button" class="feature-button" *ngIf="selectedPolicy.requiresAcceptance" [disabled]="saving" (click)="respondToPolicy(selectedPolicy, 'ACCEPT')">{{ saving ? 'Saving…' : 'Accept' }}</button>
              <button type="button" class="feature-button secondary" *ngIf="selectedPolicy.requiresAcceptance" [disabled]="saving" (click)="respondToPolicy(selectedPolicy, 'ACKNOWLEDGE')">Acknowledge</button>
              <button type="button" class="feature-button danger-button" *ngIf="selectedPolicy.requiresAcceptance" [disabled]="saving" (click)="respondToPolicy(selectedPolicy, 'REJECT')">Reject</button>
            </div>
          </section>
        </div>
      </ng-container>

      <ng-container *ngIf="section === 'admin-support' || section === 'restaurant-support'">
        <div class="support-metrics" *ngIf="section === 'admin-support' && supportMetrics">
          <article><span>Total open tickets</span><strong>{{ supportMetrics.open }}</strong></article>
          <article><span>Critical tickets</span><strong>{{ supportMetrics.critical }}</strong></article>
          <article><span>Created today</span><strong>{{ supportMetrics.today }}</strong></article>
          <article><span>Resolved tickets</span><strong>{{ supportMetrics.resolved }}</strong></article>
          <article><span>Avg. response</span><strong>{{ duration(supportMetrics.averageResponseMs) }}</strong></article>
          <article><span>Avg. resolution</span><strong>{{ duration(supportMetrics.averageResolutionMs) }}</strong></article>
        </div>
        <div class="feature-toolbar" *ngIf="section === 'admin-support' || section === 'restaurant-support'">
          <input [(ngModel)]="ticketQuery" placeholder="Search ticket or subject" aria-label="Search tickets" (keyup.enter)="loadTickets(1)">
          <select [(ngModel)]="ticketStatus" aria-label="Filter by status" (ngModelChange)="loadTickets(1)"><option value="">All statuses</option><option *ngFor="let value of ticketStatuses">{{ value }}</option></select>
          <select [(ngModel)]="ticketPriority" aria-label="Filter by priority" (ngModelChange)="loadTickets(1)"><option value="">All priorities</option><option *ngFor="let value of ticketPriorities">{{ value }}</option></select>
          <select [(ngModel)]="ticketCategory" aria-label="Filter by category" (ngModelChange)="loadTickets(1)"><option value="">All categories</option><option *ngFor="let value of ticketCategories">{{ value }}</option></select>
          <button type="button" class="feature-button" (click)="loadTickets(1)">Search</button>
        </div>
        <div class="feature-grid support-grid">
          <section class="feature-card ticket-create" *ngIf="section === 'restaurant-support' && !selectedTicket">
            <h3>{{ editingTicketId ? 'Edit open ticket' : 'Create a support ticket' }}</h3>
            <label>Subject<input [(ngModel)]="ticketDraft.subject" maxlength="180" required></label>
            <label>Category<select [(ngModel)]="ticketDraft.category"><option *ngFor="let category of ticketCategories" [value]="category">{{ category }}</option></select></label>
            <label>Priority<select [(ngModel)]="ticketDraft.priority"><option *ngFor="let value of ticketPriorities">{{ value }}</option></select></label>
            <label>Description<textarea [(ngModel)]="ticketDraft.description" rows="6" maxlength="12000" required></textarea></label>
            <label *ngIf="!editingTicketId">Attachments (PDF, JPEG, PNG, TXT, CSV; up to 5 MB each)<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.txt,.csv,application/pdf,image/jpeg,image/png,text/plain,text/csv" (change)="selectFiles($event)"></label>
            <small class="feature-muted" *ngIf="ticketFiles.length">{{ ticketFiles.length }} file(s) selected</small>
            <button type="button" class="feature-button" [disabled]="saving || !ticketDraft.subject.trim() || !ticketDraft.description.trim()" (click)="editingTicketId ? saveTicketEdit() : createTicket()">{{ saving ? 'Saving…' : editingTicketId ? 'Save ticket changes' : 'Submit ticket' }}</button>
            <button type="button" class="feature-link" *ngIf="editingTicketId" (click)="resetTicketDraft()">Cancel edit</button>
          </section>
          <section class="feature-card ticket-list">
            <div class="feature-row"><h3>{{ isAdmin ? 'All restaurant tickets' : 'Your tickets' }} <span class="feature-count">{{ ticketTotal }}</span></h3><button *ngIf="selectedTicket" type="button" class="feature-link" (click)="selectedTicket = null">Back to tickets</button></div>
            <label class="ticket-page-size">Rows per page<select [(ngModel)]="ticketPageSize" aria-label="Tickets per page" (ngModelChange)="loadTickets(1)"><option [ngValue]="10">10</option><option [ngValue]="25">25</option><option [ngValue]="50">50</option><option [ngValue]="100">100</option></select></label>
            <p *ngIf="loading" class="feature-muted" role="status">Loading tickets…</p>
            <article class="ticket-row" *ngFor="let ticket of tickets">
              <button class="ticket-select" type="button" (click)="openTicket(ticket)">
                <strong>{{ ticket.ticketNumber }} · {{ ticket.subject }}</strong>
                <small *ngIf="isAdmin">{{ ticket.restaurantName }} · {{ ticket.category }}</small>
                <small>{{ ticket.priority }} priority · {{ ticket.status }} · Updated {{ ticket.updatedAt | date:'short' }}</small>
              </button>
              <div class="feature-actions" *ngIf="isAdmin">
                <select [ngModel]="ticket.status" aria-label="Change ticket status" [disabled]="saving" (ngModelChange)="updateTicket(ticket, { status: $event })"><option *ngFor="let value of ticketStatuses">{{ value }}</option></select>
                <select [ngModel]="ticket.priority" aria-label="Change ticket priority" [disabled]="saving" (ngModelChange)="updateTicket(ticket, { priority: $event })"><option *ngFor="let value of ticketPriorities">{{ value }}</option></select>
                <select [ngModel]="ticket.assignedAdminId || ''" aria-label="Assign ticket" [disabled]="saving" (ngModelChange)="updateTicket(ticket, { assignedAdminId: $event || null })"><option value="">Unassigned</option><option *ngFor="let admin of admins" [value]="admin._id">{{ admin.name }}</option></select>
              </div>
              <button type="button" class="feature-link" *ngIf="!isAdmin && ticket.status === 'Open'" (click)="editTicket(ticket)">Edit</button>
            </article>
            <p *ngIf="!loading && !tickets.length" class="feature-empty">No tickets found.</p>
            <div class="pagination-controls" *ngIf="ticketTotalPages > 1">
              <button type="button" class="feature-button secondary" [disabled]="ticketPage <= 1 || loading" (click)="loadTickets(ticketPage - 1)">Previous</button>
              <span>Page {{ ticketPage }} of {{ ticketTotalPages }} · {{ ticketTotal }} tickets</span>
              <button type="button" class="feature-button secondary" [disabled]="ticketPage >= ticketTotalPages || loading" (click)="loadTickets(ticketPage + 1)">Next</button>
            </div>
          </section>
          <section class="feature-card ticket-thread" *ngIf="selectedTicket">
            <div class="feature-row">
              <div><span class="feature-eyebrow">{{ selectedTicket.ticketNumber }}</span><h3>{{ selectedTicket.subject }}</h3><small>{{ selectedTicket.restaurantName }} · {{ selectedTicket.category }} · {{ selectedTicket.status }}</small></div>
              <button type="button" class="feature-link" *ngIf="['Closed','Resolved'].includes(selectedTicket.status)" [disabled]="saving" (click)="reopenTicket(selectedTicket)">{{ saving ? 'Reopening…' : 'Reopen' }}</button>
            </div>
            <div class="ticket-description"><strong>Current description</strong><p>{{ selectedTicket.description }}</p></div>
            <div class="history-list" *ngIf="selectedTicket.history?.length"><strong>Ticket history</strong><span *ngFor="let event of selectedTicket.history">{{ event.actionType || event.action }} · {{ event.userName || event.userRole || event.role || 'System' }} · {{ event.createdAt | date:'short' }}</span></div>
            <article class="thread-message" *ngFor="let message of selectedTicket.messages" [class.internal-message]="message.isInternal">
              <div class="feature-row"><strong>{{ message.isInternal ? 'Internal note · ' : '' }}{{ message.authorName }}</strong><small>{{ message.createdAt | date:'medium' }}</small></div>
              <p>{{ message.content }}</p>
              <button type="button" class="attachment-link" *ngFor="let attachment of message.attachments" (click)="downloadAttachment(attachment)">{{ attachment.filename }} · {{ bytes(attachment.size) }}</button>
            </article>
            <label class="feature-check" *ngIf="isAdmin"><input [(ngModel)]="internalReply" type="checkbox"> Add internal note (not visible to restaurant)</label>
            <label>Reply<textarea [(ngModel)]="replyText" rows="4" maxlength="12000" placeholder="Write a reply…"></textarea></label>
            <label>Attachments (optional)<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.txt,.csv,application/pdf,image/jpeg,image/png,text/plain,text/csv" (change)="selectFiles($event)"></label>
            <button type="button" class="feature-button" [disabled]="saving || !replyText.trim()" (click)="replyToTicket()">{{ saving ? 'Sending…' : internalReply ? 'Add internal note' : 'Send reply' }}</button>
          </section>
        </div>
        <section class="feature-card category-metrics" *ngIf="section === 'admin-support' && supportMetrics && supportMetrics.categories.length">
          <h3>Top ticket categories</h3><div class="category-bars"><div *ngFor="let category of supportMetrics.categories"><span>{{ category._id }}</span><strong>{{ category.count }}</strong></div></div>
        </section>
      </ng-container>

      <section class="feature-card notification-center" *ngIf="section !== 'admin-dashboard-notes'">
        <div class="feature-row"><h3>{{ isAdmin ? 'Notifications' : 'Restaurant notifications' }} <span class="feature-count">{{ unreadCount }}</span></h3><button type="button" class="feature-link" (click)="loadNotifications()">Refresh</button></div>
        <button class="portal-notification" type="button" *ngFor="let notification of notifications" [class.unread]="!notification.isRead" (click)="openNotification(notification)">
          <strong>{{ notification.title }}</strong><span>{{ notification.message }}</span><small>{{ notification.createdAt | date:'short' }}</small>
        </button>
        <p *ngIf="!notifications.length" class="feature-muted">No recent notifications.</p>
      </section>
    </section>
  `,
  styles: [`
    :host { display:block; min-width:0; }
    .feature-shell { display:grid; gap:18px; width:100%; color:#20242a; }
    .feature-header,.feature-row { display:flex; align-items:center; justify-content:space-between; gap:14px; }
    .feature-header { padding:2px 0; }
    .feature-header h2,.feature-card h3 { margin:3px 0; color:#3e1024; }
    .feature-header h2 { font-size:clamp(22px,3vw,30px); }
    .feature-eyebrow { color:#8a1538; font-size:10px; font-weight:800; letter-spacing:.14em; }
    .feature-card { min-width:0; padding:20px; border:1px solid #e8e4e6; border-radius:17px; background:#fff; box-shadow:0 12px 32px rgb(34 17 26 / 5%); }
    .feature-card h3 { font-size:17px; }
    .feature-muted,.feature-card small { color:#73717a; }
    .feature-muted { margin:5px 0 12px; font-size:13px; }
    .feature-count { display:inline-grid; min-width:24px; height:24px; place-items:center; margin-left:6px; border-radius:99px; background:#f7e9ee; color:#8a1538; font-size:11px; }
    .feature-button,.feature-link,.editor-toolbar button { min-height:38px; border:0; border-radius:9px; background:#8a1538; color:#fff; padding:0 13px; font:inherit; font-size:12px; font-weight:600; cursor:pointer; }
    .feature-button:disabled { opacity:.55; cursor:wait; }
    .feature-button.secondary { border:1px solid #dfd6da; background:#fff; color:#55152d; }
    .feature-button.danger-button { border:1px solid #f0cdd4; background:#fff; color:#9e2438; }
    .feature-link { min-height:28px; padding:0 7px; background:transparent; color:#6e102c; }
    .feature-link.danger { color:#a12539; }
    .feature-toolbar { display:flex; flex-wrap:wrap; gap:9px; }
    .feature-toolbar input { flex:1 1 220px; }
    .feature-toolbar input,.feature-toolbar select,.feature-card input:not([type=checkbox]):not([type=file]),.feature-card select,.feature-card textarea { width:100%; min-width:0; min-height:40px; padding:9px 11px; border:1px solid #ddd7dc; border-radius:9px; background:#fff; color:#25232a; font:inherit; }
    .feature-toolbar select { flex:0 1 185px; }
    .policy-targets { max-height:220px; overflow:auto; margin:4px 0 12px; padding:10px 12px; border:1px solid #e8e1e5; border-radius:10px; }
    .policy-targets legend { padding:0 5px; color:#4e4650; font-size:12px; font-weight:650; }
    .feature-card label { display:grid; gap:6px; margin:11px 0; color:#4e4650; font-size:12px; font-weight:650; }
    .feature-card textarea { resize:vertical; line-height:1.55; }
    .feature-grid { display:grid; grid-template-columns:minmax(260px,.78fr) minmax(0,1.22fr); align-items:start; gap:16px; }
    .notes-results,.policy-results { display:grid; gap:14px; min-width:0; }
    .notes-grid { grid-template-columns:minmax(265px,.72fr) minmax(0,1.28fr); }
    .policy-grid { grid-template-columns:minmax(280px,.8fr) minmax(0,1.2fr); }
    .note-editor,.policy-editor { position:sticky; top:15px; }
    .editor-toolbar { display:flex; gap:7px; }
    .editor-toolbar button { min-height:30px; background:#f7edf0; color:#65162e; }
    .note-card { padding:14px 0; border-top:1px solid #f0edef; }
    .note-card.pinned { padding:14px; border:1px solid #f1dce4; border-radius:12px; background:#fffafd; }
    .note-title-row { align-items:flex-start; }
    .note-title-row>div:first-child { display:grid; gap:4px; min-width:0; }
    .note-title-row strong { color:#3d1426; }
    .feature-actions { display:flex; flex-wrap:wrap; align-items:center; gap:5px; }
    .feature-actions select { width:auto; max-width:145px; min-height:32px; padding:4px 7px; border:1px solid #e5dfe3; border-radius:8px; background:#fff; color:#51424b; font-size:11px; }
    .rich-content { margin:9px 0; color:#55515a; font-size:13px; line-height:1.6; overflow-wrap:anywhere; }
    .tag-list { display:flex; flex-wrap:wrap; gap:5px; }
    .tag-list span,.pin-mark { padding:4px 8px; border-radius:99px; background:#f7e9ee; color:#781832; font-size:10px; font-weight:650; }
    .pin-mark { display:inline-block; margin-bottom:7px; }
    .note-preview { display:grid; gap:4px; padding:10px 0; border-top:1px solid #f1edf0; }
    .note-preview small { font-size:11px; }
    .policy-row { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:13px 0; border-top:1px solid #f0edef; }
    .policy-select,.ticket-select { display:grid; flex:1; gap:5px; min-width:0; border:0; background:transparent; color:inherit; text-align:left; cursor:pointer; }
    .policy-select strong,.ticket-select strong { color:#3e1024; overflow-wrap:anywhere; }
    .policy-status { flex:0 0 auto; padding:5px 9px; border-radius:99px; background:#f1eef0; color:#5f5860; font-size:10px; font-weight:700; }
    .policy-status[data-status=Published],.policy-status[data-status=Accepted] { background:#e6f4eb; color:#22623c; }
    .policy-status[data-status=Draft],.policy-status[data-status=Pending],.policy-status[data-status=Updated] { background:#fff3dc; color:#8b5a0e; }
    .policy-status[data-status=Archived],.policy-status[data-status=Expired] { background:#f5e8eb; color:#8d263e; }
    .document-content { max-height:55vh; overflow:auto; padding:14px; border:1px solid #eee8eb; border-radius:12px; background:#fcfafb; color:#423d43; font:inherit; font-size:13px; line-height:1.7; white-space:pre-wrap; overflow-wrap:anywhere; }
    .date-fields { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .feature-check { display:flex!important; grid-template-columns:auto 1fr!important; align-items:center; gap:8px!important; }
    .feature-check input { width:16px; height:16px; accent-color:#8a1538; }
    .restaurant-policy-grid { grid-template-columns:minmax(260px,.85fr) minmax(0,1.15fr); }
    .restaurant-policy-row { display:flex; width:100%; align-items:center; justify-content:space-between; gap:12px; padding:14px 0; border:0; border-top:1px solid #f0edef; background:transparent; color:inherit; text-align:left; cursor:pointer; }
    .restaurant-policy-row>span:first-child { display:grid; gap:5px; }
    .policy-date { color:#716a72; font-size:12px; }
    .support-metrics { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:10px; }
    .support-metrics article { display:grid; min-height:82px; align-content:center; gap:8px; padding:14px; border:1px solid #eadfe4; border-radius:14px; background:linear-gradient(145deg,#fff,#fbf2f5); }
    .support-metrics span { color:#746b72; font-size:11px; }
    .support-metrics strong { color:#71162f; font-size:21px; }
    .support-grid { grid-template-columns:minmax(260px,.8fr) minmax(0,1.2fr); }
    .ticket-create { position:sticky; top:15px; }
    .ticket-row { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:12px 0; border-top:1px solid #f0edef; }
    .ticket-page-size { display:flex; align-items:center; gap:8px; margin:10px 0; color:#716a72; font-size:12px; }
    .ticket-page-size select { width:auto; min-height:34px; padding:4px 8px; border:1px solid #e5dfe3; border-radius:8px; background:#fff; }
    .ticket-select { gap:5px; }
    .ticket-thread { grid-column:1/-1; }
    .ticket-description { margin-top:14px; padding:12px; border-radius:10px; background:#fbf4f6; color:#51464c; }
    .ticket-description p { margin:7px 0 0; white-space:pre-wrap; overflow-wrap:anywhere; }
    .thread-message { margin:13px 0; padding:14px; border:1px solid #eee8eb; border-radius:12px; background:#fcfafb; }
    .thread-message p { margin:10px 0 0; white-space:pre-wrap; overflow-wrap:anywhere; }
    .thread-message.internal-message { border-color:#eed7a9; background:#fffaf0; }
    .attachment-link { display:block; margin-top:8px; border:0; background:none; color:#6e102c; text-align:left; text-decoration:underline; cursor:pointer; }
    .category-bars { display:grid; gap:8px; }
    .category-bars>div { display:flex; justify-content:space-between; gap:12px; padding:8px 0; border-bottom:1px solid #f0edef; font-size:12px; }
    .analytics-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin:12px 0; }
    .analytics-summary article { display:grid; gap:7px; padding:12px; border-radius:11px; background:#fbf4f6; }
    .analytics-summary span { color:#746b72; font-size:11px; }
    .analytics-summary strong { color:#71162f; font-size:18px; }
    .feature-empty { padding:18px 0; color:#77717a; font-size:13px; }
    .pagination-controls { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding-top:14px; color:#716a72; font-size:12px; }
    .feature-toast { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border:1px solid #d5e9db; border-left:4px solid #247a49; border-radius:10px; color:#205c38; background:#f0faf3; font-size:13px; box-shadow:0 8px 24px rgb(34 17 26 / 7%); }
    .feature-toast.warning { border-color:#eedfb9; border-left-color:#a8731c; color:#76520f; background:#fffaf0; }
    .feature-toast.error { border-color:#efc5cb; border-left-color:#b4233b; color:#8d1d32; background:#fff5f6; }
    .feature-toast.info { border-color:#cddfec; border-left-color:#31769d; color:#285d7b; background:#f2f9fd; }
    .feature-toast .feature-link { flex:0 0 auto; font-size:20px; }
    .feature-error { color:#9e2438; }
    .portal-notification { display:grid; width:100%; gap:4px; padding:11px 0; border:0; border-top:1px solid #f0edef; background:#fff; color:#4b454b; text-align:left; cursor:pointer; }
    .portal-notification.unread { border-left:3px solid #8a1538; padding-left:10px; }
    .portal-notification span,.portal-notification small { color:#726c73; font-size:12px; }
    @media (max-width:900px) {
      .support-metrics { grid-template-columns:repeat(3,minmax(0,1fr)); }
      .feature-grid,.notes-grid,.policy-grid,.restaurant-policy-grid,.support-grid { grid-template-columns:1fr; }
      .note-editor,.policy-editor,.ticket-create { position:static; }
    }
    @media (max-width:560px) {
      .feature-card { padding:15px; }
      .feature-header { align-items:flex-start; }
      .feature-toolbar>* { flex:1 1 100%; }
      .support-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .ticket-row,.policy-row { align-items:flex-start; flex-direction:column; }
      .ticket-thread { grid-column:auto; }
      .date-fields { grid-template-columns:1fr; }
      .note-title-row { flex-direction:column; }
      .feature-actions { width:100%; }
    }
  `]
})
export class PortalFeaturesComponent implements OnChanges, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly api = inject(MARKETPLACE_API_BASE_URL);
  private readonly analytics = inject(AnalyticsService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  @Input({ required: true }) section!: PortalFeatureSection;

  loading = false;
  saving = false;
  toast: FeatureToast | null = null;
  private toastTimer: number | null = null;
  notes: AdminNote[] = [];
  noteQuery = '';
  noteCategory = '';
  noteCategories: string[] = [];
  editingNoteId = '';
  noteTagsText = '';
  noteDraft = { title: '', category: '', description: '' };
  policies: Policy[] = [];
  policyCategories = [
    'Restaurant Agreement', 'Terms & Conditions', 'Commission Policy', 'Delivery Policy',
    'Food Safety Policy', 'Advertising Policy', 'Platform Rules', 'Refund Policy', 'Operational Guidelines'
  ];
  policyQuery = '';
  policyCategory = '';
  policyStatus = '';
  policyRestaurants: PolicyTargetRestaurant[] = [];
  private policyRestaurantsLoaded = false;
  editingPolicyId = '';
  policyDraft = {
    title: '', description: '', category: 'Restaurant Agreement', content: '',
    effectiveDate: '', expiresAt: '', mandatory: false, requiresAcceptance: false,
    targetScope: 'GLOBAL' as 'GLOBAL' | 'SELECTED', targetRestaurantIds: [] as string[], applyToFutureRestaurants: false
  };
  selectedPolicy: Policy | null = null;
  policyHistory: (Policy & { updatedAt: string })[] = [];
  policyAcceptances: PolicyAcceptanceRecord[] = [];
  restaurantAcceptanceStatus: RestaurantAcceptanceRecord[] = [];
  tickets: SupportTicket[] = [];
  selectedTicket: SupportTicket | null = null;
  ticketCategories = [
    'Technical Issue', 'Order Problem', 'Payment Issue', 'Account Issue', 'Menu Issue',
    'Agreement Question', 'Commission Issue', 'General Inquiry', 'Feature Request', 'Complaint'
  ];
  ticketPriorities = ['Low', 'Medium', 'High', 'Critical'];
  ticketStatuses = ['Open', 'In Progress', 'Waiting Response', 'Resolved', 'Closed'];
  ticketQuery = '';
  ticketStatus = '';
  ticketPriority = '';
  ticketCategory = '';
  ticketPage = 1;
  ticketPageSize = 25;
  ticketTotal = 0;
  ticketTotalPages = 0;
  ticketDraft = { subject: '', category: 'General Inquiry', priority: 'Medium', description: '' };
  editingTicketId = '';
  replyText = '';
  internalReply = false;
  ticketFiles: File[] = [];
  admins: { _id: string; name: string }[] = [];
  supportMetrics: SupportMetrics | null = null;
  operationsAnalytics: {
    policyViews: { policy: Policy | null; views: number }[];
    acceptances: { _id: string; count: number }[];
    ticketCategories: { _id: string; count: number }[];
    averageResolutionMs: number | null;
    resolvedTickets: number;
  } | null = null;
  notifications: PortalNotification[] = [];
  unreadCount = 0;

  get isAdmin(): boolean {
    return this.section.startsWith('admin-');
  }

  get pageTitle(): string {
    return ({
      'admin-dashboard-notes': 'Admin dashboard notes',
      'admin-notes': 'Admin notes',
      'admin-policies': 'Policies & agreements',
      'admin-support': 'Support center',
      'restaurant-policies': 'Policies & agreements',
      'restaurant-support': 'Support center'
    } as Record<PortalFeatureSection, string>)[this.section];
  }

  get pinnedNotes(): AdminNote[] {
    return this.notes.filter((note) => note.isPinned);
  }

  get recentNotes(): AdminNote[] {
    return this.notes.filter((note) => !note.isPinned);
  }

  get acceptanceCount(): number {
    return this.operationsAnalytics?.acceptances.reduce((count, item) => count + item.count, 0) || 0;
  }

  ngOnChanges(): void {
    this.load();
  }

  ngOnDestroy(): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
  }

  load(): void {
    if (this.section === 'admin-notes' || this.section === 'admin-dashboard-notes') this.loadNotes();
    else if (this.section === 'admin-policies' || this.section === 'restaurant-policies') {
      this.loadPolicies();
      if (this.isAdmin) this.loadPolicyTargets();
      if (this.isAdmin) this.loadOperationsAnalytics();
    }
    else if (this.section === 'admin-support' || this.section === 'restaurant-support') {
      this.loadTickets(1);
      if (this.section === 'admin-support') this.loadSupportMetrics();
    }
    if (this.section !== 'admin-dashboard-notes') this.loadNotifications();
  }

  private headers(): HttpHeaders {
    const token = localStorage.getItem('kahbi.session');
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  private showToast(type: FeatureToast['type'], message: string): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toast = { type, message };
    this.toastTimer = window.setTimeout(() => {
      this.toast = null;
      this.toastTimer = null;
      this.changeDetector.markForCheck();
    }, 6000);
    this.changeDetector.markForCheck();
  }

  dismissToast(): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = null;
    this.toast = null;
  }

  private handleError(error: unknown): void {
    const status = error instanceof HttpErrorResponse ? error.status : 0;
    const message = status === 0
      ? 'Could not reach KABHI. Check your connection and try again.'
      : status === 400 || status === 422
        ? 'Some information is missing or invalid. Review the form and try again.'
        : status === 401
          ? 'Your session has expired. Sign in again to continue.'
          : status === 403
            ? 'You do not have permission to complete this action.'
            : status === 404
              ? 'This record is no longer available. Refresh the list and try again.'
              : status === 409
                ? 'This record changed elsewhere. Refresh it before trying again.'
                : status === 413
                  ? 'The selected files are too large. Choose smaller files and try again.'
                  : status === 429
                    ? 'Too many requests. Wait a moment and try again.'
                    : status >= 500
                      ? 'KABHI could not complete the request right now. Please try again shortly.'
                      : 'The request could not be completed. Please try again.';
    this.showToast('error', message);
    this.changeDetector.markForCheck();
  }

  private loadNotes(): void {
    this.loading = true;
    if (this.section === 'admin-dashboard-notes') {
      this.http.get<{ notes: AdminNote[] }>(`${this.api}/admin/notes/dashboard`, { headers: this.headers() })
        .pipe(finalize(() => this.loading = false)).subscribe({
          next: ({ notes }) => this.notes = notes,
          error: (error) => this.handleError(error)
        });
      return;
    }
    const query = new URLSearchParams();
    if (this.noteQuery.trim()) query.set('q', this.noteQuery.trim());
    if (this.noteCategory) query.set('category', this.noteCategory);
    this.http.get<{ notes: AdminNote[] }>(`${this.api}/admin/notes?${query}`, { headers: this.headers() })
      .pipe(finalize(() => this.loading = false)).subscribe({
        next: ({ notes }) => {
          this.notes = notes;
          this.noteCategories = [...new Set(notes.map((note) => note.category))].sort();
        },
        error: (error) => this.handleError(error)
      });
  }

  saveNote(): void {
    const payload = {
      ...this.noteDraft,
      tags: this.noteTagsText.split(',').map((tag) => tag.trim()).filter(Boolean)
    };
    const request = this.editingNoteId
      ? this.http.patch<{ note: AdminNote }>(`${this.api}/admin/notes/${this.editingNoteId}`, payload, { headers: this.headers() })
      : this.http.post<{ note: AdminNote }>(`${this.api}/admin/notes`, payload, { headers: this.headers() });
    this.saving = true;
    request.pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.showToast('success', this.editingNoteId ? 'Note updated.' : 'Note created.');
        this.resetNote();
        this.loadNotes();
      },
      error: (error) => this.handleError(error)
    });
  }

  editNote(note: AdminNote): void {
    this.editingNoteId = note._id;
    this.noteDraft = { title: note.title, category: note.category, description: note.description };
    this.noteTagsText = note.tags.join(', ');
  }

  resetNote(): void {
    this.editingNoteId = '';
    this.noteDraft = { title: '', category: '', description: '' };
    this.noteTagsText = '';
  }

  togglePin(note: AdminNote): void {
    if (this.saving) return;
    this.saving = true;
    this.http.patch(`${this.api}/admin/notes/${note._id}`, { isPinned: !note.isPinned }, { headers: this.headers() })
      .pipe(finalize(() => this.saving = false))
      .subscribe({
        next: () => {
          this.showToast('success', note.isPinned ? 'Note unpinned.' : 'Note pinned.');
          this.loadNotes();
        },
        error: (error) => this.handleError(error)
      });
  }

  deleteNote(note: AdminNote): void {
    if (this.saving) return;
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) return;
    this.saving = true;
    this.http.delete(`${this.api}/admin/notes/${note._id}`, { headers: this.headers() })
      .pipe(finalize(() => this.saving = false)).subscribe({
      next: () => { this.showToast('success', 'Note deleted.'); this.loadNotes(); },
      error: (error) => this.handleError(error)
    });
  }

  wrapNote(markup: string): void {
    const textarea = document.querySelector<HTMLTextAreaElement>('.note-editor textarea');
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = this.noteDraft.description.slice(start, end);
    if (!selected) return;
    this.noteDraft.description = `${this.noteDraft.description.slice(0, start)}${markup}${selected}${markup}${this.noteDraft.description.slice(end)}`;
    requestAnimationFrame(() => textarea.setSelectionRange(start + markup.length, end + markup.length));
  }

  prefixNoteList(): void {
    if (!this.noteDraft.description) return;
    this.noteDraft.description = this.noteDraft.description.split('\n').map((line) => line ? `- ${line}` : line).join('\n');
  }

  formatRichText(value: string): string {
    const escaped = value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character] || character);
    return escaped
      .replace(/^\s*-\s(.+)$/gm, '<li>$1</li>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/(?:<li>.*<\/li>\n?)+/g, (list) => `<ul>${list}</ul>`)
      .replace(/\n/g, '<br>');
  }

  private loadPolicies(): void {
    this.loading = true;
    const query = new URLSearchParams();
    if (this.policyQuery.trim()) query.set('q', this.policyQuery.trim());
    if (this.policyCategory) query.set('category', this.policyCategory);
    if (this.isAdmin && this.policyStatus) query.set('status', this.policyStatus);
    const endpoint = this.isAdmin ? '/admin/policies' : '/restaurant/policies';
    this.http.get<{ policies: Policy[] }>(`${this.api}${endpoint}?${query}`, { headers: this.headers() })
      .pipe(finalize(() => {
        this.loading = false;
        this.changeDetector.markForCheck();
      })).subscribe({
        next: ({ policies }) => {
          this.policies = policies;
          this.changeDetector.markForCheck();
        },
        error: (error) => this.handleError(error)
      });
  }

  private loadPolicyTargets(): void {
    if (this.policyRestaurantsLoaded) return;
    this.http.get<{ restaurants: PolicyTargetRestaurant[] }>(`${this.api}/admin/policy-targets`, { headers: this.headers() }).subscribe({
      next: ({ restaurants }) => {
        this.policyRestaurants = restaurants;
        this.policyRestaurantsLoaded = true;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.handleError(error)
    });
  }

  togglePolicyRestaurant(restaurantId: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const selected = new Set(this.policyDraft.targetRestaurantIds);
    if (checked) selected.add(restaurantId);
    else selected.delete(restaurantId);
    this.policyDraft.targetRestaurantIds = [...selected];
  }

  savePolicy(): void {
    const payload = {
      ...this.policyDraft,
      effectiveDate: this.policyDraft.effectiveDate || null,
      expiresAt: this.policyDraft.expiresAt || null
    };
    const request = this.editingPolicyId
      ? this.http.patch<{ policy: Policy; versionCreated: boolean }>(`${this.api}/admin/policies/${this.editingPolicyId}`, payload, { headers: this.headers() })
      : this.http.post<{ policy: Policy }>(`${this.api}/admin/policies`, payload, { headers: this.headers() });
    this.saving = true;
    request.pipe(finalize(() => {
      this.saving = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (result) => {
        this.showToast('success', 'versionCreated' in result && result.versionCreated ? 'A new draft version was created.' : 'Policy draft saved.');
        this.resetPolicy();
        this.changeDetector.markForCheck();
        this.loadPolicies();
      },
      error: (error) => this.handleError(error)
    });
  }

  editPolicy(policy: Policy): void {
    this.editingPolicyId = policy._id;
    this.policyDraft = {
      title: policy.title, description: policy.description, category: policy.category, content: policy.content,
      effectiveDate: policy.effectiveDate?.slice(0, 10) || '', expiresAt: policy.expiresAt?.slice(0, 10) || '',
      mandatory: policy.mandatory, requiresAcceptance: policy.requiresAcceptance,
      targetScope: policy.targetScope || 'GLOBAL',
      targetRestaurantIds: (policy.targetRestaurantIds || []).map(String),
      applyToFutureRestaurants: Boolean(policy.applyToFutureRestaurants)
    };
  }

  resetPolicy(): void {
    this.editingPolicyId = '';
    this.policyDraft = {
      title: '', description: '', category: 'Restaurant Agreement', content: '',
      effectiveDate: '', expiresAt: '', mandatory: false, requiresAcceptance: false,
      targetScope: 'GLOBAL', targetRestaurantIds: [], applyToFutureRestaurants: false
    };
  }

  publishPolicy(policy: Policy): void {
    if (this.saving) return;
    if (!window.confirm(`Publish "${policy.title}" version ${policy.version}?`)) return;
    this.saving = true;
    this.http.post<{ policy: Policy }>(`${this.api}/admin/policies/${policy._id}/publish`, {}, { headers: this.headers() })
      .pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.showToast('success', 'Policy published. Restaurant notifications have been queued.');
        this.loadPolicies();
        this.loadOperationsAnalytics();
      },
      error: (error) => this.handleError(error)
    });
  }

  archivePolicy(policy: Policy): void {
    if (this.saving) return;
    if (!window.confirm(`Archive "${policy.title}"?`)) return;
    this.saving = true;
    this.http.post(`${this.api}/admin/policies/${policy._id}/archive`, {}, { headers: this.headers() })
      .pipe(finalize(() => this.saving = false)).subscribe({
      next: () => { this.showToast('success', 'Policy archived.'); this.loadPolicies(); },
      error: (error) => this.handleError(error)
    });
  }

  previewPolicy(policy: Policy): void {
    this.selectedPolicy = policy;
  }

  loadPolicyVersions(policy: Policy): void {
    this.selectedPolicy = policy;
    this.http.get<{ policies: (Policy & { updatedAt: string })[] }>(`${this.api}/admin/policies/${policy._id}/versions`, { headers: this.headers() }).subscribe({
      next: ({ policies }) => {
        this.policyHistory = policies;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.handleError(error)
    });
  }

  loadPolicyAcceptances(policy: Policy): void {
    this.selectedPolicy = policy;
    this.http.get<{
      acceptances: PolicyAcceptanceRecord[];
      restaurants: RestaurantAcceptanceRecord[];
    }>(`${this.api}/admin/policies/${policy._id}/acceptances`, { headers: this.headers() }).subscribe({
      next: (result) => {
        this.policyAcceptances = result.acceptances;
        this.restaurantAcceptanceStatus = result.restaurants;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.handleError(error)
    });
  }

  openRestaurantPolicy(policy: Policy): void {
    this.loading = true;
    this.http.get<{ policy: Policy }>(`${this.api}/restaurant/policies/${policy._id}`, { headers: this.headers() })
      .pipe(finalize(() => {
        this.loading = false;
        this.changeDetector.markForCheck();
      })).subscribe({
        next: ({ policy: fullPolicy }) => {
          this.selectedPolicy = fullPolicy;
          this.analytics.trackEvent('policy_viewed', { policyId: fullPolicy._id, version: fullPolicy.version });
          this.changeDetector.markForCheck();
        },
        error: (error) => this.handleError(error)
      });
  }

  downloadPolicy(policy: Policy): void {
    this.http.get(`${this.api}/restaurant/policies/${policy._id}/download`, {
      headers: this.headers(),
      responseType: 'blob'
    }).subscribe({
      next: (blob) => this.downloadBlob(blob, `${policy.title}-v${policy.version}.txt`),
      error: (error) => this.handleError(error)
    });
  }

  respondToPolicy(policy: Policy, action: 'ACCEPT' | 'REJECT' | 'ACKNOWLEDGE'): void {
    if (this.saving) return;
    this.saving = true;
    this.http.post<{ acceptance: { action: string } }>(
      `${this.api}/restaurant/policies/${policy._id}/acceptance`, { action }, { headers: this.headers() }
    ).pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.showToast('success', `Your response was recorded: ${action.toLowerCase()}.`);
        this.analytics.trackEvent('policy_response', { policyId: policy._id, action });
        this.selectedPolicy = null;
        this.changeDetector.markForCheck();
        this.loadPolicies();
      },
      error: (error) => this.handleError(error)
    });
  }

  private loadTickets(page = this.ticketPage): void {
    this.loading = true;
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(this.ticketPageSize));
    if (this.ticketQuery.trim()) params.set('q', this.ticketQuery.trim());
    if (this.ticketStatus) params.set('status', this.ticketStatus);
    if (this.ticketPriority) params.set('priority', this.ticketPriority);
    if (this.ticketCategory) params.set('category', this.ticketCategory);
    const endpoint = this.isAdmin ? '/admin/support/tickets' : '/restaurant/tickets';
    this.http.get<{
      tickets: SupportTicket[];
      assignedAdmins?: { _id: string; name: string }[];
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    }>(`${this.api}${endpoint}?${params}`, { headers: this.headers() })
      .pipe(finalize(() => this.loading = false)).subscribe({
        next: (result) => {
          const { tickets, assignedAdmins } = result;
          this.tickets = tickets;
          this.ticketPage = result.page;
          this.ticketPageSize = result.pageSize;
          this.ticketTotal = result.total;
          this.ticketTotalPages = result.totalPages;
          if (assignedAdmins) this.admins = assignedAdmins;
          if (this.selectedTicket) this.selectedTicket = tickets.find((ticket) => ticket.id === this.selectedTicket?.id) || this.selectedTicket;
        },
        error: (error) => this.handleError(error)
      });
  }

  private loadSupportMetrics(): void {
    this.http.get<SupportMetrics>(`${this.api}/admin/support/metrics`, { headers: this.headers() }).subscribe({
      next: (metrics) => this.supportMetrics = metrics,
      error: (error) => this.handleError(error)
    });
  }

  private loadOperationsAnalytics(): void {
    this.http.get<NonNullable<PortalFeaturesComponent['operationsAnalytics']>>(
      `${this.api}/admin/analytics/operations`, { headers: this.headers() }
    ).subscribe({
      next: (analytics) => {
        this.operationsAnalytics = analytics;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.handleError(error)
    });
  }

  selectFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.ticketFiles = Array.from(input.files || []);
    if (this.ticketFiles.some((file) => file.size > 5 * 1024 * 1024)) {
      this.showToast('error', 'Each attachment must be 5 MB or smaller.');
      this.ticketFiles = [];
      input.value = '';
    }
  }

  createTicket(): void {
    const body = new FormData();
    Object.entries(this.ticketDraft).forEach(([key, value]) => body.append(key, value));
    this.ticketFiles.forEach((file) => body.append('attachments', file));
    this.saving = true;
    this.http.post<{ ticket: SupportTicket }>(`${this.api}/restaurant/tickets`, body, { headers: this.headers() })
      .pipe(finalize(() => this.saving = false)).subscribe({
        next: ({ ticket }) => {
          this.showToast('success', `Ticket ${ticket.ticketNumber} was submitted.`);
          this.analytics.trackEvent('support_ticket_created', { category: ticket.category, priority: ticket.priority });
          this.resetTicketDraft();
          this.ticketFiles = [];
          this.loadTickets(1);
        },
        error: (error) => this.handleError(error)
      });
  }

  editTicket(ticket: SupportTicket): void {
    this.editingTicketId = ticket.id;
    this.ticketDraft = {
      subject: ticket.subject,
      category: ticket.category,
      priority: ticket.priority,
      description: ticket.description
    };
  }

  saveTicketEdit(): void {
    if (!this.editingTicketId) return;
    const ticket = this.tickets.find((entry) => entry.id === this.editingTicketId);
    if (!ticket) return;
    this.saving = true;
    this.http.patch<{ ticket: SupportTicket }>(`${this.api}/restaurant/tickets/${ticket.id}`, {
      subject: this.ticketDraft.subject,
      category: this.ticketDraft.category,
      priority: this.ticketDraft.priority,
      description: this.ticketDraft.description
    }, { headers: this.headers() }).pipe(finalize(() => this.saving = false)).subscribe({
      next: () => { this.showToast('success', 'Ticket updated.'); this.resetTicketDraft(); this.loadTickets(); },
      error: (error) => this.handleError(error)
    });
  }

  resetTicketDraft(): void {
    this.editingTicketId = '';
    this.ticketDraft = { subject: '', category: 'General Inquiry', priority: 'Medium', description: '' };
    this.ticketFiles = [];
  }

  openTicket(ticket: SupportTicket): void {
    const endpoint = this.isAdmin ? '/admin/support/tickets' : '/restaurant/tickets';
    this.http.get<{ ticket: SupportTicket; history?: SupportTicketHistory[] }>(`${this.api}${endpoint}/${ticket.id}`, { headers: this.headers() }).subscribe({
      next: ({ ticket: fullTicket, history }) => this.selectedTicket = { ...fullTicket, history: history || [] },
      error: (error) => this.handleError(error)
    });
  }

  replyToTicket(): void {
    if (!this.selectedTicket) return;
    const body = new FormData();
    body.append('content', this.replyText);
    if (this.internalReply) body.append('internal', 'true');
    this.ticketFiles.forEach((file) => body.append('attachments', file));
    const endpoint = this.isAdmin ? '/admin/support/tickets' : '/restaurant/tickets';
    this.saving = true;
    this.http.post<{ message: SupportMessage }>(
      `${this.api}${endpoint}/${this.selectedTicket.id}/messages`, body, { headers: this.headers() }
    ).pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.replyText = '';
        this.internalReply = false;
        this.ticketFiles = [];
        this.showToast('success', 'Reply sent.');
        this.analytics.trackEvent(this.isAdmin ? 'support_ticket_replied_admin' : 'support_ticket_replied_restaurant');
        this.loadTickets();
        const selectedTicket = this.selectedTicket;
        if (selectedTicket) this.openTicket(selectedTicket);
        if (this.isAdmin) this.loadSupportMetrics();
      },
      error: (error) => this.handleError(error)
    });
  }

  updateTicket(ticket: SupportTicket, update: Record<string, string | null>): void {
    if (this.saving) return;
    this.saving = true;
    this.http.patch<{ ticket: SupportTicket }>(`${this.api}/admin/support/tickets/${ticket.id}`, update, { headers: this.headers() })
      .pipe(finalize(() => this.saving = false)).subscribe({
      next: ({ ticket: updated }) => {
        Object.assign(ticket, updated);
        if (this.selectedTicket?.id === ticket.id) this.selectedTicket = updated;
        this.showToast('success', 'Ticket updated.');
        if ('status' in update && ['Resolved', 'Closed'].includes(String(update['status']))) {
          this.analytics.trackEvent('support_ticket_resolved', { status: String(update['status']) });
        }
        this.loadTickets();
        this.loadSupportMetrics();
      },
      error: (error) => this.handleError(error)
    });
  }

  reopenTicket(ticket: SupportTicket): void {
    if (this.saving) return;
    const endpoint = this.isAdmin ? '/admin/support/tickets' : '/restaurant/tickets';
    this.saving = true;
    this.http.post<{ ticket: SupportTicket }>(`${this.api}${endpoint}/${ticket.id}/reopen`, {}, { headers: this.headers() })
      .pipe(finalize(() => this.saving = false)).subscribe({
      next: ({ ticket: updated }) => {
        this.selectedTicket = updated;
        this.showToast('success', 'Ticket reopened.');
        this.loadTickets();
        if (this.isAdmin) this.loadSupportMetrics();
      },
      error: (error) => this.handleError(error)
    });
  }

  private loadNotifications(): void {
    this.http.get<{ notifications: PortalNotification[]; unreadCount: number }>(`${this.api}/portal-notifications?limit=8`, { headers: this.headers() }).subscribe({
      next: (result) => {
        this.notifications = result.notifications;
        this.unreadCount = result.unreadCount;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.handleError(error)
    });
  }

  openNotification(notification: PortalNotification): void {
    this.http.patch<{ unreadCount: number }>(`${this.api}/portal-notifications/${notification._id}/read`, {}, { headers: this.headers() }).subscribe({
      next: ({ unreadCount }) => {
        notification.isRead = true;
        this.unreadCount = unreadCount;
        const destination = notification.resourceType === 'POLICY' ? 'policies' : 'support';
        const path = this.isAdmin ? `/admin/${destination}` : `/partner/${destination}`;
        window.history.pushState(null, '', path);
        window.dispatchEvent(new PopStateEvent('popstate'));
      },
      error: (error) => this.handleError(error)
    });
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename.replace(/[\r\n"]/g, '_');
    anchor.click();
    URL.revokeObjectURL(url);
  }

  downloadAttachment(attachment: SupportMessage['attachments'][number]): void {
    this.http.get(`${this.api}/support/attachments/${attachment.id}`, { headers: this.headers(), responseType: 'blob' }).subscribe({
      next: (blob) => this.downloadBlob(blob, attachment.filename),
      error: (error) => this.handleError(error)
    });
  }

  duration(value: number | null): string {
    if (value === null) return '—';
    const minutes = Math.round(value / 60000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    return remaining ? `${hours}h ${remaining}m` : `${hours}h`;
  }

  bytes(value: number): string {
    return value < 1024 * 1024 ? `${Math.max(1, Math.round(value / 1024))} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;
  }

  openAdminSection(section: 'notes'): void {
    window.history.pushState(null, '', `/admin/${section}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
}
