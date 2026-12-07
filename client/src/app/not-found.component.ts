import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarketplaceSeoService } from './marketplace/seo.service';

@Component({
  selector: 'kahbi-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="not-found">
      <a class="brand" routerLink="/">KABHI</a>
      <p>404 · PAGE NOT FOUND</p>
      <h1>That page<br>got lost.</h1>
      <a class="home-link" routerLink="/">Back to KABHI <span>↗</span></a>
    </main>
  `,
  styles: [`
    :host{display:block;min-height:100vh;background:#17181d;color:#fff;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
    .not-found{display:flex;min-height:100vh;align-items:flex-start;justify-content:center;flex-direction:column;box-sizing:border-box;padding:10vw}
    .brand{color:#fff;font-size:13px;font-weight:800;letter-spacing:.18em;text-decoration:none}
    p{margin:55px 0 15px;color:#efa07d;font-size:9px;font-weight:800;letter-spacing:.16em}
    h1{margin:0;font-size:clamp(55px,10vw,110px);font-weight:550;letter-spacing:-.08em;line-height:.9}
    .home-link{margin-top:30px;color:#f4a17d;font-size:12px;text-decoration:none}
    .home-link span{margin-left:8px}
  `]
})
export class NotFoundComponent implements OnInit {
  private readonly seo = inject(MarketplaceSeoService);

  ngOnInit(): void {
    this.seo.update({ title: 'Page not found | KABHI', description: 'This KABHI page could not be found.', path: '404' });
  }
}
