import { Component } from '@angular/core';
import { CommunityCategory, CommunityPost, CommunityService } from '../../services/community.service';

type ExploreFilter = 'latest' | 'high-impact';

@Component({
  selector: 'app-explore',
  templateUrl: './explore.page.html',
  styleUrls: ['./explore.page.scss'],
  standalone: false,
})
export class ExplorePage {
  posts: CommunityPost[] = [];
  selectedFilter: ExploreFilter = 'latest';
  isLoading = false;
  loadError: string | null = null;
  private readonly failedPhotos = new Set<string>();

  constructor(private readonly community: CommunityService) {}

  ionViewWillEnter(): void {
    void this.loadPosts();
  }

  get visiblePosts(): CommunityPost[] {
    if (this.selectedFilter === 'high-impact') {
      return this.posts.filter((post) => post.severity === 'severe' || post.severity === 'alarming');
    }
    return this.posts;
  }

  async loadPosts(): Promise<void> {
    this.isLoading = true;
    this.loadError = null;
    try {
      const response = await this.community.getFeed();
      this.posts = response.posts;
      this.failedPhotos.clear();
    } catch (error) {
      this.loadError = error instanceof Error ? error.message : 'Road updates could not be loaded.';
    } finally {
      this.isLoading = false;
    }
  }

  categoryLabel(category?: CommunityCategory): string {
    return (category ?? 'other').replace('-', ' ');
  }

  photoUrl(post: CommunityPost): string {
    return post.photoKey ? this.community.getPhotoUrl(post.photoKey) : '';
  }

  hasPhotoFailed(postId: string): boolean {
    return this.failedPhotos.has(postId);
  }

  onPhotoError(postId: string): void {
    this.failedPhotos.add(postId);
  }

  openMap(post: CommunityPost): void {
    const url = `https://www.google.com/maps/search/?api=1&query=${post.latitude},${post.longitude}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
