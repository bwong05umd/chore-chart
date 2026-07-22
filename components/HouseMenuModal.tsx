import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import { dialogPop } from '@/lib/animations';
import { buildInviteLink, buildInviteMessage } from '@/lib/invite';

/**
 * The house menu behind the Chart's "···" button. A Choart-style popup (matching
 * SpinReminderModal / StreakRestoreModal) rather than an OS action sheet, so it
 * can give the invite code a friendly, tappable treatment and keep sign-out in
 * the same warm-paper language.
 *
 * Sign-out follows the common mobile pattern: tucked at the bottom, muted, and
 * gated behind an inline "are you sure?" step so it's never a one-tap accident.
 */
export default function HouseMenuModal({
  visible,
  houseName,
  joinCode,
  memberCount,
  onSignOut,
  onClose,
}: {
  visible: boolean;
  houseName: string;
  joinCode: string;
  memberCount: number;
  onSignOut: () => void;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset transient UI each time the sheet re-opens.
  useEffect(() => {
    if (!visible) {
      setCopied(false);
      setConfirmingSignOut(false);
      if (copyTimer.current) clearTimeout(copyTimer.current);
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(joinCode);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: buildInviteMessage(houseName, joinCode),
        // iOS surfaces `url` as a rich, tappable link preview; Android ignores
        // it and relies on the link embedded in the message text.
        ...(Platform.OS === 'ios' ? { url: buildInviteLink(joinCode) } : null),
      });
    } catch {
      // User dismissed the share sheet — nothing to do.
    }
  };

  const membersLine =
    memberCount <= 1
      ? 'Just you so far — invite your housemates'
      : `${memberCount} in the house`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Animated.View
          entering={reduceMotion ? undefined : dialogPop}
          style={styles.card}
          // Swallow taps on the card so the backdrop press doesn't close it.
          onStartShouldSetResponder={() => true}
        >
          <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={10}>
            <MaterialCommunityIcons name="close" size={20} color={colors.inkSoft} />
          </Pressable>

          <View style={styles.iconWrap}>
            <MaterialCommunityIcons name="home-heart" size={30} color={colors.clay} />
          </View>
          <Text style={styles.kicker}>Your house</Text>
          <Text style={styles.title} numberOfLines={1}>
            {houseName}
          </Text>
          <View style={styles.membersRow}>
            <MaterialCommunityIcons name="account-group" size={14} color={colors.inkSoft} />
            <Text style={styles.membersText}>{membersLine}</Text>
          </View>

          {/* Invite code — the friendly centerpiece */}
          <Text style={styles.inviteLabel}>Invite code</Text>
          <Pressable
            style={({ pressed }) => [styles.codeWell, pressed && styles.codeWellPressed]}
            onPress={handleCopy}
            accessibilityRole="button"
            accessibilityLabel={`Invite code ${joinCode.split('').join(' ')}. Tap to copy.`}
          >
            <View style={styles.codeChars}>
              {joinCode.split('').map((ch, i) => (
                <Text key={i} style={styles.codeChar}>
                  {ch}
                </Text>
              ))}
            </View>
            <View style={styles.copyHint}>
              <MaterialCommunityIcons
                name={copied ? 'check-circle' : 'content-copy'}
                size={14}
                color={copied ? colors.pine : colors.inkFaint}
              />
              <Text style={[styles.copyHintText, copied && styles.copyHintDone]}>
                {copied ? 'Copied!' : 'Tap to copy'}
              </Text>
            </View>
          </Pressable>

          <Pressable style={styles.shareBtn} onPress={handleShare}>
            <MaterialCommunityIcons name="share-variant" size={18} color={colors.onClay} />
            <Text style={styles.shareText}>Share invite</Text>
          </Pressable>

          <View style={styles.divider} />

          {/* Sign out — muted, at the bottom, with an inline confirm step */}
          {confirmingSignOut ? (
            <View style={styles.confirmBlock}>
              <Text style={styles.confirmText}>Sign out of Choart?</Text>
              <View style={styles.confirmRow}>
                <Pressable
                  style={styles.confirmCancel}
                  onPress={() => setConfirmingSignOut(false)}
                >
                  <Text style={styles.confirmCancelText}>Stay</Text>
                </Pressable>
                <Pressable style={styles.confirmSignOut} onPress={onSignOut}>
                  <Text style={styles.confirmSignOutText}>Sign out</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              style={styles.signOutBtn}
              onPress={() => setConfirmingSignOut(true)}
              hitSlop={6}
            >
              <MaterialCommunityIcons name="logout-variant" size={18} color={colors.clay} />
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          )}
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(46, 42, 35, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.xl,
    alignItems: 'center',
    gap: space.sm,
    ...shadow.raised,
  },
  closeBtn: {
    position: 'absolute',
    top: space.md,
    right: space.md,
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: colors.clayTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  kicker: { ...type.overline, color: colors.clay },
  title: { ...type.h1, textAlign: 'center' },
  membersRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  membersText: { ...type.caption },
  inviteLabel: {
    ...type.overline,
    color: colors.inkSoft,
    alignSelf: 'center',
    marginTop: space.md,
  },
  codeWell: {
    alignSelf: 'stretch',
    backgroundColor: colors.paperSunken,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    gap: space.sm,
  },
  codeWellPressed: { backgroundColor: colors.line, opacity: 0.9 },
  codeChars: { flexDirection: 'row', gap: space.sm },
  codeChar: {
    ...type.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: 1,
    color: colors.clay,
  },
  copyHint: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  copyHintText: { ...type.caption, color: colors.inkFaint },
  copyHintDone: { color: colors.pine, fontFamily: type.bodyStrong.fontFamily },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.clay,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    marginTop: space.sm,
    alignSelf: 'stretch',
  },
  shareText: { ...type.label, color: colors.onClay, fontFamily: type.bodyStrong.fontFamily },
  divider: { height: 1, alignSelf: 'stretch', backgroundColor: colors.line, marginTop: space.md },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: space.sm,
    marginTop: space.xs,
  },
  signOutText: { ...type.label, color: colors.clay, fontFamily: type.bodyStrong.fontFamily },
  confirmBlock: { alignSelf: 'stretch', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  confirmText: { ...type.caption, color: colors.inkSoft },
  confirmRow: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' },
  confirmCancel: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancelText: { ...type.label, color: colors.ink, fontFamily: type.bodyStrong.fontFamily },
  confirmSignOut: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.clay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmSignOutText: { ...type.label, color: colors.onClay, fontFamily: type.bodyStrong.fontFamily },
});
