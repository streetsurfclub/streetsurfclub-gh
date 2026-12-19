import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { injectContentFiles } from '@analogjs/content';

import { PostAttributes } from '../post.model';
import { PageAttributes } from '../page.model';
import { injectSiteSettings } from '../site-settings';
import { PostList } from '../post-list';
import { PostSearch, filterPostsByQuery, filterPostsByTag } from '../post-search';

@Component({
  selector: 'app-home',
  imports: [RouterLink, PostList, PostSearch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="hero">
      <div class="container">
        <h1 class="hero-title">
          @if (settings?.logoFull) {
            <picture>
              @if (settings?.logoFullDark) {
                <source [srcset]="settings?.logoFull" media="(prefers-color-scheme: dark)" />
              }
              <img
                class="hero-logo"
                [src]="settings?.logoFull"
                [alt]="settings?.title ?? 'StreetSurfClub'"
                width="1874"
                height="1068"
              />
            </picture>
          } @else {
            {{ settings?.title ?? 'StreetSurfClub' }}
          }
        </h1>
                <!--p>{{ settings?.tagline }}</p-->

      </div>
    </header>

    <section class="section">
      <div class="container">
        <app-post-search />
        @if (results(); as results) {
          <p class="search-info">
            @if (tag(); as tag) {
              Beiträge mit <strong>#{{ tag }}</strong>
            } @else {
              {{ results.length }} Ergebnis{{ results.length === 1 ? '' : 'se' }} für
              &bdquo;{{ query() }}&rdquo;
            }
            &mdash; <a [routerLink]="[]" [queryParams]="{ tag: null, q: null }">zurücksetzen</a>
          </p>
        }
        <app-post-list [posts]="posts()" />


      </div>
    </section>
  `,
})
export default class HomePage {
  private readonly route = inject(ActivatedRoute);
  private readonly queryParamMap = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly settings = injectSiteSettings();
  readonly pages = injectContentFiles<PageAttributes>((file) =>
    file.filename.includes('src/content/pages/'),
  ).sort((a, b) => a.attributes.title.localeCompare(b.attributes.title));
  readonly allPosts = injectContentFiles<PostAttributes>((file) =>
    file.filename.includes('src/content/blog/'),
  ).sort(
    (a, b) =>
      new Date(b.attributes.publishedAt).getTime() -
      new Date(a.attributes.publishedAt).getTime(),
  );
  readonly query = computed(() => (this.queryParamMap().get('q') ?? '').trim());
  readonly tag = computed(() => (this.queryParamMap().get('tag') ?? '').trim());
  /** null = no active filter → normal latest-posts view. */
  readonly results = computed(() => {
    let r = this.allPosts;
    const t = this.tag();
    const q = this.query();
    if (t) r = filterPostsByTag(r, t);
    if (q) r = filterPostsByQuery(r, q);
    return t || q ? r : null;
  });
  readonly posts = computed(() => this.results() ?? this.allPosts);
}
