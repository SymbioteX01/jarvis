import { GitHubContributionSummary, GitHubRepoSummary } from '@/types';

/**
 * Fetches real public repository and recent commit event data from GitHub's REST API.
 * Never fabricates statistics.
 */
export async function fetchGitHubSummary(
  username: string,
  token?: string
): Promise<GitHubContributionSummary> {
  const cleanUser = username.trim();
  if (!cleanUser) {
    throw new Error('GitHub username is required.');
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const [reposRes, eventsRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?sort=pushed&per_page=10`, {
      headers,
    }),
    fetch(`https://api.github.com/users/${encodeURIComponent(cleanUser)}/events/public?per_page=30`, {
      headers,
    }),
  ]);

  if (!reposRes.ok) {
    throw new Error(`GitHub API error (${reposRes.status}): could not load repositories for ${cleanUser}.`);
  }

  const repos = (await reposRes.json()) as GitHubRepoSummary[];
  let recentCommits = 0;

  if (eventsRes.ok) {
    const events = (await eventsRes.json()) as Array<{
      type: string;
      created_at: string;
      payload?: { commits?: unknown[] };
    }>;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    for (const ev of events) {
      if (ev.type === 'PushEvent' && new Date(ev.created_at).getTime() >= sevenDaysAgo) {
        recentCommits += ev.payload?.commits?.length ?? 1;
      }
    }
  }

  return {
    username: cleanUser,
    public_repos: repos.length,
    recent_commits_7d: recentCommits,
    repos: repos.slice(0, 5),
    fetched_at: new Date().toISOString(),
  };
}
