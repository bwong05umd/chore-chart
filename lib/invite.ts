import * as Linking from 'expo-linking';

/**
 * Everything about inviting someone to a house lives here so the copy, the link
 * format, and the code fallback stay consistent wherever we share (the create
 * screen, the house menu, and anywhere future).
 *
 * We build a `choart://join?code=…` deep link with expo-linking's createURL so
 * it resolves correctly in Expo Go (exp:// dev URLs) and in a standalone build
 * (the app's `choart` scheme). Opening it lands on `/join` with the code
 * pre-filled — see app/(onboarding)/join.tsx.
 *
 * Because this is a bare custom-scheme link (no associated web domain yet), some
 * messaging apps won't render it as tappable, so every share also spells out the
 * plain invite code as a fallback.
 */

export function buildInviteLink(code: string): string {
  return Linking.createURL('/join', { queryParams: { code } });
}

/**
 * The warm, human invite text that rides along with the link. Kept short enough
 * to survive SMS previews while still explaining what Choart is and giving the
 * code fallback.
 */
export function buildInviteMessage(houseName: string, code: string): string {
  const link = buildInviteLink(code);
  return (
    `Come join our house “${houseName}” on Choart 🧹 — where we split the ` +
    `chores and actually keep up with them.\n\n` +
    `Tap to hop in: ${link}\n\n` +
    `No app yet? Grab Choart, then enter invite code ${code}.`
  );
}
