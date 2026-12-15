import { handleSchedule } from '@vercel/schedules';

const REPO = 'krish-shahh/ai-intel';
// A run delivered long after its slot (say, after an outage) would only refresh the
// sweep at a random time, so it is skipped.
const MAX_LATE_MS = 45 * 60 * 1000;

// Use the nominal New York slot even when GitHub queues the job past midnight.
export const POST = handleSchedule(async (metadata) => {
  if (Date.now() - metadata.scheduledAt.getTime() > MAX_LATE_MS) {
    console.log(`skip ${metadata.executionId}: scheduled for ${metadata.scheduledAt.toISOString()}`);
    return;
  }
  const heartbeat = metadata.name === 'check-after-briefs';
  const workflow = heartbeat ? 'heartbeat.yml' : 'sweep.yml';
  const slot = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(metadata.scheduledAt);
  const parts = Object.fromEntries(slot.map(({ type, value }) => [type, value]));
  const inputs = heartbeat ? {
    brief_date: `${parts.year}-${parts.month}-${parts.day}`,
    session: parts.hour === '09' ? 'morning' : 'evening',
  } : undefined;
  const token = process.env.GITHUB_DISPATCH_TOKEN;
  if (!token) throw new Error('GITHUB_DISPATCH_TOKEN is not set');
  const response = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ai-intel-schedule',
    },
    body: JSON.stringify({ ref: 'main', inputs }),
  });
  if (!response.ok) throw new Error(`GitHub dispatch failed: ${response.status} ${await response.text()}`);
  console.log(`dispatched ${workflow} for ${metadata.name} (${metadata.executionId})`);
});
