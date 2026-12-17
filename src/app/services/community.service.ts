import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from './api-endpoint';
import { AuthService } from './auth.service';
import { HazardSeverity } from '../models/pothole-report.model';

export type CommunityCategory = 'pothole' | 'rough-road' | 'speed-bump' | 'debris' | 'flooding' | 'other';

export interface CommunityPost {
  id: string;
  authorUsername: string;
  caption: string;
  category?: CommunityCategory;
  latitude: number;
  longitude: number;
  timestamp: number;
  severity: HazardSeverity;
  gForce: number;
  photoKey: string | null;
  createdAt: string;
}

export interface CommunityPostDraft {
  caption: string;
  category?: CommunityCategory;
  latitude: number;
  longitude: number;
  timestamp: number;
  severity: HazardSeverity;
  gForce: number;
  photoDataUrl?: string;
}

interface CommunityFeedResponse {
  page: number;
  limit: number;
  total: number;
  posts: CommunityPost[];
}

@Injectable({ providedIn: 'root' })
export class CommunityService {
  constructor(
    private readonly http: HttpClient,
    private readonly auth: AuthService,
  ) {}

  async getFeed(page = 1): Promise<CommunityFeedResponse> {
    const params = new HttpParams().set('page', page).set('limit', 20);
    return firstValueFrom(
      this.http.get<CommunityFeedResponse>(`${API_BASE_URL}/community/feed`, { params }),
    );
  }

  async publishPost(draft: CommunityPostDraft): Promise<CommunityPost> {
    const token = this.auth.accessToken;
    if (!token) {
      throw new Error('Sign in before posting a road update to the community.');
    }

    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    const response = await firstValueFrom(
      this.http.post<{ post: CommunityPost }>(`${API_BASE_URL}/community/posts`, draft, { headers }),
    );
    return response.post;
  }

  getPhotoUrl(photoKey: string): string {
    return `${API_BASE_URL}/community/images/${encodeURIComponent(photoKey)}`;
  }
}
