import { ShareSyncService } from '@improvemess/lib-habits-share';

/**
 * Redeems an Improvemess Habits invite link and prints the resulting share entry, ready
 * to paste into a credentials file for `npm run generate-token`. This
 * server never stores it — the link's key fragment only ever touches this
 * one-off local process.
 */

const [inviteUrl, label, displayName] = process.argv.slice(2);

if (inviteUrl === undefined || label === undefined) {
  console.log('Usage: npm run redeem-invite -- "<invite-url>" "<label>" ["<display-name>"]');
  console.log('<invite-url> looks like: https://example.com/invite/<code>#k=<key>&v=1');
  process.exit(0);
}

const url = new URL(inviteUrl);
const fragment = new URLSearchParams(url.hash.replace(/^#/, ''));
const key = fragment.get('k');
const code = url.pathname.split('/').filter((segment) => segment !== '').pop();
const serverBaseUrl = `${url.protocol}//${url.host}`;

if (key === null || key === '' || code === undefined || code === '') {
  console.error('Error: could not parse "k" (key) and/or the invite code from the URL');
  process.exit(1);
}

const { shareId, readerToken } = await ShareSyncService.createInstance().redeemInviteOrFail(
  serverBaseUrl,
  code,
  displayName,
);

console.log('\nShare entry (add to a credentials file under "habitsShare.shares"):\n');
console.log(
  JSON.stringify({ shareId, label, serverBaseUrl, readerToken, key }, null, 2),
);
