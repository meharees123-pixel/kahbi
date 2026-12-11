import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { finalize } from 'rxjs';
import { MARKETPLACE_API_BASE_URL } from '../marketplace/marketplace-api.service';

interface HistoryPage {
  rows: Record<string, unknown>[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface MonitoringData {
  cards: Record<string, number>;
  charts: Record<string, { _id: string; count: number }[]>;
  topQuestions: { _id: string; count: number }[];
  failedQuestions: { userQuestion: string; feature: string; timestamp: string }[];
  noResultQuestions: { _id: string; count: number }[];
  popularSearches: { _id: string; count: number }[];
}

const HISTORY_TITLES: Record<string, string> = {
  'audit-logs': 'Audit logs',
  'error-logs': 'Error logs',
  'email-history': 'Email history',
  'ai-history': 'AI history',
  'security-logs': 'Security logs',
  'user-activity': 'User activity'
};

const HISTORY_TYPES: Record<string, string> = {
  'audit-logs': 'audit',
  'error-logs': 'errors',
  'email-history': 'emails',
  'ai-history': 'ai',
  'security-logs': 'security',
  'user-activity': 'activity'
};

const HISTORY_COLUMNS: Record<string, string[]> = {
  audit: ['createdAt', 'userName', 'userRole', 'actionType', 'module', 'description', 'status', 'severity'],
  errors: ['timestamp', 'errorMessage', 'module', 'endpoint', 'statusCode', 'severity', 'fixed'],
  emails: ['timestamp', 'recipient', 'subject', 'templateName', 'status', 'smtpResponse', 'errorMessage'],
  ai: ['timestamp', 'feature', 'userQuestion', 'aiResponse', 'intent', 'responseTime', 'resultCount', 'success', 'tokensUsed'],
  security: ['timestamp', 'eventType', 'userRole', 'endpoint', 'ipAddress', 'statusCode'],
  activity: ['timestamp', 'userName', 'userRole', 'action', 'module', 'status', 'requestUrl']
};

@Component({
  selector: 'kahbi-admin-history',
  standalone: true,
  imports: [CommonModule, FormsModule, MatTableModule, RouterLink],
  template: `
    <main class="history-page">
      <header class="history-header">
        <div>
          <a routerLink="/admin/dashboard">Admin portal</a>
          <h1>{{ title }}</h1>
          <p>Search, filter, sort, and export platform history.</p>
        </div>
        <button type="button" (click)="load()" [disabled]="loading">{{ loading ? 'Loading…' : 'Refresh' }}</button>
      </header>

      <nav class="history-nav" aria-label="Administration history">
        <a *ngFor="let link of links" [routerLink]="link.path" [class.active]="link.path === routePath">{{ link.label }}</a>
      </nav>

      <section class="history-filters">
        <label>Search<input [(ngModel)]="query" (keyup.enter)="load(1)" placeholder="Search events, people, recipient, or subject"></label>
        <label>From<input type="date" [(ngModel)]="from"></label>
        <label>To<input type="date" [(ngModel)]="to"></label>
        <label *ngIf="type === 'emails'">Recipient<input [(ngModel)]="recipient" placeholder="Email address"></label>
        <label *ngIf="type === 'emails'">Subject<input [(ngModel)]="subject" placeholder="Subject"></label>
        <label>Module<input [(ngModel)]="module" placeholder="Module"></label>
        <label *ngIf="type !== 'ai'">Status<input [(ngModel)]="status" [placeholder]="type === 'errors' || type === 'security' ? 'HTTP code' : 'Status'"></label>
        <label *ngIf="type === 'ai'">Result<select [(ngModel)]="success"><option value="">All</option><option value="true">Successful</option><option value="false">Failed</option></select></label>
        <label *ngIf="type === 'errors'">Severity<input [(ngModel)]="severity" placeholder="Severity"></label>
        <button type="button" (click)="load(1)" [disabled]="loading">Apply filters</button>
      </section>

      <section class="history-actions">
        <span>{{ total }} record(s)</span>
        <label>Rows
          <select [(ngModel)]="pageSize" (ngModelChange)="load(1)">
            <option [ngValue]="10">10</option><option [ngValue]="25">25</option>
            <option [ngValue]="50">50</option><option [ngValue]="100">100</option>
          </select>
        </label>
        <label>Sort
          <select [(ngModel)]="sortBy" (ngModelChange)="load(1)">
            <option *ngFor="let column of columns" [value]="column">{{ column }}</option>
          </select>
        </label>
        <select [(ngModel)]="sort" aria-label="Sort direction" (ngModelChange)="load(1)">
          <option value="desc">Newest first</option><option value="asc">Oldest first</option>
        </select>
        <button type="button" class="secondary" (click)="export('csv')">Export CSV</button>
        <button type="button" class="secondary" (click)="export('xlsx')">Export Excel</button>
      </section>

      <p *ngIf="error" class="history-error" role="alert">{{ error }}</p>
      <div class="history-table-wrap" [attr.aria-busy]="loading">
        <table mat-table [dataSource]="rows" class="history-material-table">
          <ng-container *ngFor="let column of columns" [matColumnDef]="column">
            <th mat-header-cell *matHeaderCellDef>{{ column }}</th>
            <td mat-cell *matCellDef="let row" [title]="display(row[column])">{{ display(row[column]) }}</td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
          <tr class="mat-row" *ngIf="!loading && !rows.length">
            <td class="mat-cell" [attr.colspan]="columns.length">No history records match these filters.</td>
          </tr>
        </table>
      </div>
      <footer class="history-pagination">
        <button type="button" class="secondary" (click)="load(page - 1)" [disabled]="loading || page <= 1">Previous</button>
        <span>Page {{ page }} of {{ totalPages || 1 }}</span>
        <button type="button" class="secondary" (click)="load(page + 1)" [disabled]="loading || page >= totalPages">Next</button>
      </footer>
    </main>
  `,
  styles: [`
    :host { display:block; min-width:0; color:#28232a; }
    .history-page { display:grid; gap:16px; max-width:1440px; margin:auto; padding:24px; }
    .history-header,.history-actions,.history-pagination { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
    h1 { margin:8px 0 4px; color:#491226; font-size:clamp(24px,4vw,36px); }
    p { margin:0; color:#716a70; }
    a { color:#751638; font-weight:650; text-decoration:none; }
    button,select,input { min-height:40px; border:1px solid #ded5da; border-radius:8px; padding:8px 11px; background:#fff; color:#302a30; font:inherit; }
    button { border-color:#811638; background:#811638; color:white; cursor:pointer; font-weight:650; }
    button.secondary { background:white; color:#6f1533; }
    button:disabled { opacity:.55; cursor:wait; }
    .history-nav { display:flex; flex-wrap:wrap; gap:8px; }
    .history-nav a { padding:9px 12px; border:1px solid #eadfe4; border-radius:99px; font-size:13px; }
    .history-nav a.active { background:#811638; border-color:#811638; color:white; }
    .history-filters { display:flex; align-items:end; flex-wrap:wrap; gap:10px; padding:15px; border:1px solid #ebe4e8; border-radius:14px; background:white; }
    .history-filters label { display:grid; gap:5px; flex:1 1 155px; color:#625a61; font-size:12px; font-weight:650; }
    .history-actions { justify-content:flex-start; padding:4px 0; color:#655e64; font-size:13px; }
    .history-actions label { display:flex; align-items:center; gap:7px; }
    .history-table-wrap { overflow:auto; border:1px solid #ebe4e8; border-radius:13px; background:white; }
    .history-material-table { width:100%; min-width:800px; }
    .history-material-table th,.history-material-table td { max-width:320px; padding:12px; border-bottom:1px solid #f0ecee; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12px; }
    .history-material-table th { background:#faf6f8; color:#5d172e; text-transform:capitalize; }
    .history-pagination { justify-content:center; padding:6px; }
    .history-error { padding:12px; border-radius:8px; background:#fff0f0; color:#8d1c2b; }
    @media (max-width:640px) { .history-page { padding:14px; } .history-header { align-items:flex-start; } }
  `]
})
export class AdminHistoryComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(MARKETPLACE_API_BASE_URL);
  readonly links = [
    ...Object.entries(HISTORY_TITLES).map(([path, label]) => ({ path: `/admin/${path}`, label })),
    { path: '/admin/monitoring', label: 'Monitoring' }
  ];
  routePath = '';
  title = 'History';
  type = 'audit';
  columns: string[] = [];
  rows: Record<string, unknown>[] = [];
  query = '';
  from = '';
  to = '';
  status = '';
  severity = '';
  module = '';
  recipient = '';
  subject = '';
  success = '';
  sortBy = 'timestamp';
  sort = 'desc';
  page = 1;
  pageSize = 25;
  total = 0;
  totalPages = 0;
  loading = false;
  error = '';

  ngOnInit(): void {
    this.routePath = `/admin/${this.route.snapshot.url[0]?.path || ''}`;
    this.title = HISTORY_TITLES[this.route.snapshot.url[0]?.path || ''] || 'History';
    this.type = HISTORY_TYPES[this.route.snapshot.url[0]?.path || ''] || 'audit';
    this.columns = HISTORY_COLUMNS[this.type];
    this.sortBy = this.type === 'audit' ? 'createdAt' : 'timestamp';
    this.load();
  }

  load(page = this.page): void {
    this.page = Math.max(1, page);
    this.loading = true;
    this.error = '';
    let params = new HttpParams()
      .set('page', this.page)
      .set('pageSize', this.pageSize)
      .set('sortBy', this.sortBy)
      .set('sort', this.sort);
    if (this.query.trim()) params = params.set('q', this.query.trim());
    if (this.from) params = params.set('from', this.from);
    if (this.to) params = params.set('to', this.to);
    if (this.status.trim()) params = params.set('status', this.status.trim());
    if (this.severity.trim()) params = params.set('severity', this.severity.trim());
    if (this.module.trim()) params = params.set('module', this.module.trim());
    if (this.recipient.trim()) params = params.set('recipient', this.recipient.trim());
    if (this.subject.trim()) params = params.set('subject', this.subject.trim());
    if (this.success) params = params.set('success', this.success);
    this.http.get<HistoryPage>(`${this.api}/admin/history/${this.type}`, { params, headers: this.headers() })
      .pipe(finalize(() => this.loading = false))
      .subscribe({
        next: (result) => {
          this.rows = result.rows;
          this.page = result.page;
          this.total = result.total;
          this.totalPages = result.totalPages;
        },
        error: (error: { error?: { error?: string }; message?: string }) => {
          this.error = error.error?.error || error.message || 'History could not be loaded.';
        }
      });
  }

  export(format: 'csv' | 'xlsx'): void {
    let params = new HttpParams().set('format', format).set('sortBy', this.sortBy).set('sort', this.sort);
    if (this.query.trim()) params = params.set('q', this.query.trim());
    if (this.from) params = params.set('from', this.from);
    if (this.to) params = params.set('to', this.to);
    if (this.status.trim()) params = params.set('status', this.status.trim());
    if (this.severity.trim()) params = params.set('severity', this.severity.trim());
    if (this.module.trim()) params = params.set('module', this.module.trim());
    if (this.recipient.trim()) params = params.set('recipient', this.recipient.trim());
    if (this.subject.trim()) params = params.set('subject', this.subject.trim());
    if (this.success) params = params.set('success', this.success);
    this.http.get(`${this.api}/admin/history/${this.type}`, {
      params, headers: this.headers(), responseType: 'blob'
    }).subscribe({
      next: (file) => {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${this.type}-history.${format}`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: () => { this.error = 'History export failed. Please try again.'; }
    });
  }

  display(value: unknown): string {
    if (value === null || value === undefined) return '—';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  private headers(): HttpHeaders {
    const token = typeof localStorage === 'undefined' ? null : localStorage.getItem('kahbi.session');
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}

@Component({
  selector: 'kahbi-admin-monitoring',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="monitoring-page">
      <header><a routerLink="/admin/dashboard">Admin portal</a><h1>System monitoring</h1><p>Current totals and the latest two weeks of platform activity.</p></header>
      <p *ngIf="error" role="alert">{{ error }}</p>
      <section class="monitoring-cards">
        <article *ngFor="let card of cardEntries"><span>{{ label(card[0]) }}</span><strong>{{ card[1] }}</strong></article>
      </section>
      <section class="monitoring-charts">
        <article *ngFor="let chart of chartEntries"><h2>{{ label(chart[0]) }}</h2><p *ngIf="!chart[1].length">No records in this period.</p><div *ngFor="let point of chart[1]"><span>{{ point._id }}</span><strong>{{ point.count }}</strong></div></article>
      </section>
      <section class="monitoring-charts question-charts">
        <article><h2>Top questions</h2><div *ngFor="let item of data.topQuestions"><span>{{ item._id }}</span><strong>{{ item.count }}</strong></div><p *ngIf="!data.topQuestions.length">No questions today.</p></article>
        <article><h2>No-result questions</h2><div *ngFor="let item of data.noResultQuestions"><span>{{ item._id }}</span><strong>{{ item.count }}</strong></div><p *ngIf="!data.noResultQuestions.length">No no-result questions today.</p></article>
        <article><h2>Popular searches</h2><div *ngFor="let item of data.popularSearches"><span>{{ item._id }}</span><strong>{{ item.count }}</strong></div><p *ngIf="!data.popularSearches.length">No search records today.</p></article>
        <article><h2>Failed questions</h2><div *ngFor="let item of data.failedQuestions"><span>{{ item.userQuestion }} · {{ item.feature }}</span></div><p *ngIf="!data.failedQuestions.length">No failed questions today.</p></article>
      </section>
    </main>
  `,
  styles: [`
    :host { display:block; color:#28232a; }
    .monitoring-page { display:grid; gap:18px; max-width:1300px; margin:auto; padding:24px; }
    h1 { margin:8px 0 4px; color:#491226; font-size:clamp(24px,4vw,36px); }
    p { color:#716a70; }
    a { color:#751638; font-weight:650; text-decoration:none; }
    .monitoring-cards,.monitoring-charts { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:12px; }
    article { padding:18px; border:1px solid #ebe4e8; border-radius:13px; background:white; }
    .monitoring-cards article { display:grid; gap:8px; }
    .monitoring-cards span { color:#625a61; font-size:13px; }
    .monitoring-cards strong { color:#811638; font-size:28px; }
    .monitoring-charts article { min-width:0; }
    h2 { margin:0 0 12px; color:#5d172e; font-size:16px; }
    .monitoring-charts article div { display:flex; justify-content:space-between; gap:10px; padding:7px 0; border-top:1px solid #f0ecee; font-size:12px; }
    .question-charts article div { overflow-wrap:anywhere; }
  `]
})
export class AdminMonitoringComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly api = inject(MARKETPLACE_API_BASE_URL);
  data: MonitoringData = { cards: {}, charts: {}, topQuestions: [], failedQuestions: [], noResultQuestions: [], popularSearches: [] };
  error = '';

  get cardEntries(): [string, number][] { return Object.entries(this.data.cards); }
  get chartEntries(): [string, { _id: string; count: number }[]][] { return Object.entries(this.data.charts); }

  ngOnInit(): void {
    const token = typeof localStorage === 'undefined' ? null : localStorage.getItem('kahbi.session');
    const headers = token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
    this.http.get<MonitoringData>(`${this.api}/admin/monitoring`, { headers }).subscribe({
      next: (result) => this.data = result,
      error: () => this.error = 'Monitoring data could not be loaded.'
    });
  }

  label(key: string): string {
    return key.replace(/([A-Z])/g, ' $1').replace(/By/g, ' by ').replace(/^./, (letter) => letter.toUpperCase());
  }
}
