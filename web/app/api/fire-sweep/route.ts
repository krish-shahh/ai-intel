import { handleSchedule } from '@vercel/schedules';

const REPO = 'krish-shahh/ai-intel';
const WORKFLOW = 'sweep.yml';
// A run delivered long after its slot (say, after an outage) would only refresh the
// sweep at a random time, so it is skipped.
const MAX_LATE_MS = 45 * 60 * 1000;

// Starts the GitHub sweep shortly before each brief. GitHub's own cron runs hours late,
// and the brief routine can't collect (no keys, blocked network), so this is what keeps
// briefs fed with fresh records.
export const POST = handleSchedule(async (metadata) => {
  if (Date.now() - metadata.scheduledAt.getTime() > MAX_LATE_MS) {
    console.log(`skip ${metadata.executionId}: scheduled for ${metadata.scheduledAt.toISOString()}`);
    return;
  }
  const token = process.env.GITHUB_DISPATCH_TOKEN;
  if (!token) throw new Error('GITHUB_DISPATCH_TOKEN is not set');
  const response = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ai-intel-schedule',
    },
    body: JSON.stringify({ ref: 'main' }),
  });
  if (!response.ok) throw new Error(`GitHub dispatch failed: ${response.status} ${await response.text()}`);
  console.log(`dispatched ${WORKFLOW} for ${metadata.name} (${metadata.executionId})`);
});
