import {
  InvalidInviteUrlError,
  InviteRedeemError,
  ShareSyncService,
  parseInviteUrl,
  type InviteLink,
} from '@improvemess/lib-habits-share';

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

let link: InviteLink;
try {
  link = parseInviteUrl(inviteUrl);
} catch (error) {
  if (error instanceof InvalidInviteUrlError) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
  throw error;
}
const { serverBaseUrl, code, key } = link;

const credentials = await ShareSyncService.createInstance()
  .redeemInviteOrFail(serverBaseUrl, code, displayName)
  .catch((error: unknown) => {
    if (error instanceof InviteRedeemError) {
      console.error(`Error: the invite is ${error.reason}; ask the sharer for a new invite.`);
      process.exit(1);
    }
    throw error;
  });
const { shareId, readerToken } = credentials;

console.log('\nShare entry (add to a credentials file under "habitsShare.shares"):\n');
console.log(JSON.stringify({ shareId, label, serverBaseUrl, readerToken, key }, null, 2));
