import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  linkedSignal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { DatePipe, NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ContentFile } from '@analogjs/content';

import { PostAttributes } from './post.model';
import { tagColorClass } from './tag-color';

const POST_BATCH_SIZE = 12;
const LOAD_MORE_ROOT_MARGIN = '800px 0px';
const MASONRY_ROW_HEIGHT = 8;

@Component({
  selector: 'app-post-list',
  imports: [RouterLink, DatePipe, NgOptimizedImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul #postList class="post-list" id="post-list">
      @for (post of visiblePosts(); track post.attributes.slug; let first = $first) {
        <li #masonryItem class="post-item">
          <article class="post-card">
            <a [routerLink]="['/blog', post.attributes.slug]">
              @if (
                post.attributes.coverImage &&
                post.attributes.coverImageWidth &&
                post.attributes.coverImageHeight
              ) {
                <img
                  [ngSrc]="post.attributes.coverImage"
                  [alt]="post.attributes.title"
                  [width]="post.attributes.coverImageWidth"
                  [height]="post.attributes.coverImageHeight"
                  sizes="(max-width: 767px) 94vw, (max-width: 991px) 40vw, (max-width: 1399px) 28vw, 27vw"
                  [priority]="first"
                  [attr.loading]="first ? null : 'lazy'"
                  [decoding]="first ? 'sync' : 'async'"
                />
              }
              <div class="post-card-body">
                <h2>{{ post.attributes.title }}</h2>
                <p class="meta">
                  <time [attr.datetime]="post.attributes.publishedAt">{{
                    post.attributes.publishedAt | date: 'mediumDate'
                  }}</time>
                </p>
                <p>{{ post.attributes.description }}</p>
              </div>
            </a>
            @if (post.attributes.tags?.length) {
              <ul class="tags">
                @for (tag of post.attributes.tags; track tag) {
                  <li [class]="tagColorClass(tag)">
                    <a [routerLink]="['/']" [queryParams]="{ tag: tag }">#{{ tag }}</a>
                  </li>
                }
              </ul>
            }
          </article>
        </li>
      } @empty {
        <li class="post-empty">Noch keine Beiträge.</li>
      }
    </ul>

    @if (hasMore()) {
      <div #loadMoreSentinel class="load-more">
        <button
          type="button"
          class="btn"
          aria-controls="post-list"
          (click)="loadMore()"
        >
          Mehr Beiträge laden
        </button>
      </div>
    }
  `,
})
export class PostList {
  readonly posts = input.required<ContentFile<PostAttributes>[]>();
  protected readonly tagColorClass = tagColorClass;

  private readonly postList =
    viewChild.required<ElementRef<HTMLUListElement>>('postList');
  private readonly masonryItems =
    viewChildren<ElementRef<HTMLLIElement>>('masonryItem');
  private readonly loadMoreSentinel =
    viewChild<ElementRef<HTMLElement>>('loadMoreSentinel');
  private readonly visibleCount = linkedSignal(() => {
    // Reset infinite scroll whenever search or tag filtering replaces the list.
    this.posts();
    return POST_BATCH_SIZE;
  });

  protected readonly visiblePosts = computed(() =>
    this.posts().slice(0, this.visibleCount()),
  );
  protected readonly hasMore = computed(
    () => this.visibleCount() < this.posts().length,
  );

  constructor() {
    afterRenderEffect({
      earlyRead: (onCleanup) => {
        const items = this.masonryItems().map(
          ({ nativeElement }) => nativeElement,
        );
        if (typeof ResizeObserver === 'undefined') return null;

        const list = this.postList().nativeElement;
        const styles = getComputedStyle(list);
        const rowHeight =
          Number.parseFloat(styles.getPropertyValue('--masonry-row-height')) ||
          MASONRY_ROW_HEIGHT;
        const gap =
          Number.parseFloat(styles.getPropertyValue('--masonry-gap')) || 0;
        const spans = this.measureMasonryItems(items, gap, rowHeight);
        const observer = new ResizeObserver((entries) => {
          const changedItems = entries.map(
            (entry) => entry.target as HTMLElement,
          );
          const changedSpans = this.measureMasonryItems(
            changedItems,
            gap,
            rowHeight,
          );
          this.applyMasonrySpans(changedItems, changedSpans);
        });
        items.forEach((item) => observer.observe(item));
        onCleanup(() => observer.disconnect());

        return { list, items, spans };
      },
      write: (layoutSignal) => {
        const layout = layoutSignal();
        if (!layout) return;
        this.applyMasonrySpans(layout.items, layout.spans);
        layout.list.classList.toggle(
          'masonry-ready',
          layout.items.length > 0,
        );
      },
    });

    afterRenderEffect((onCleanup) => {
      const sentinel = this.loadMoreSentinel();
      if (
        !sentinel ||
        !this.hasMore() ||
        typeof IntersectionObserver === 'undefined'
      ) {
        return;
      }

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) this.loadMore();
        },
        // Start rendering the next batch before mobile users reach the bottom.
        { rootMargin: LOAD_MORE_ROOT_MARGIN },
      );
      observer.observe(sentinel.nativeElement);
      onCleanup(() => observer.disconnect());
    });
  }

  private measureMasonryItems(
    items: readonly HTMLElement[],
    gap: number,
    rowHeight: number,
  ): number[] {
    return items.map((item) => {
      const card = item.firstElementChild;
      if (!(card instanceof HTMLElement)) return 1;

      // Measure the card itself so the gap is included exactly once in both
      // the CSS-columns fallback and the enhanced grid layout.
      const height = card.getBoundingClientRect().height + gap;
      return Math.max(1, Math.ceil(height / rowHeight));
    });
  }

  private applyMasonrySpans(
    items: readonly HTMLElement[],
    spans: readonly number[],
  ): void {
    items.forEach((item, index) => {
      item.style.setProperty('--masonry-rows', String(spans[index] ?? 1));
    });
  }

  protected loadMore(): void {
    this.visibleCount.update((count) =>
      Math.min(count + POST_BATCH_SIZE, this.posts().length),
    );
  }
}
