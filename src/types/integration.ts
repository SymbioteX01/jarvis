import { SyncableEntity } from './common';

export type IntegrationProvider = 'github' | 'leetcode' | 'ai_provider';

export interface IntegrationRecord extends SyncableEntity {
  provider: IntegrationProvider;
  external_username: string;
  config_json: Record<string, unknown>;
  is_connected: boolean;
  last_synced_at: string | null;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  pushed_at: string;
  language: string | null;
  open_issues_count: number;
}

export interface GitHubContributionSummary {
  username: string;
  public_repos: number;
  recent_commits_7d: number;
  repos: GitHubRepoSummary[];
  fetched_at: string;
}

export interface LeetCodeStats {
  username: string;
  daily_target: number;
  solved_today: number;
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  current_streak: number;
  source: 'manual' | 'api';
  updated_at: string;
}
