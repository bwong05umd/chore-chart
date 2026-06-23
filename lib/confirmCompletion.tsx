import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import Button from '@/components/Button';

const STORAGE_KEY = '@choart/skipCompletionConfirm';
const SHEET_HEIGHT = 320;

type Pending = { title: string; resolve: (ok: boolean) => void };

type ContextValue = {
  /** Resolves true if the chore should be completed. No-ops to true when skipped. */
  confirm: (title: string) => Promise<boolean>;
  skip: boolean;
  setSkip: (v: boolean) => void;
};

const ConfirmContext = createContext<ContextValue | undefined>(undefined);

export function ConfirmCompletionProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [skip, setSkipState] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [dontAsk, setDontAsk] = useState(false);

  const translateY = useSharedValue(SHEET_HEIGHT);
  const backdrop = useSharedValue(0);
  const skipRef = useRef(skip);
  skipRef.current = skip;

  // Load the persisted preference once.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((v) => setSkipState(v === 'true'));
  }, []);

  const setSkip = useCallback((v: boolean) => {
    setSkipState(v);
    AsyncStorage.setItem(STORAGE_KEY, v ? 'true' : 'false');
  }, []);

  // Animate the sheet in whenever a request opens.
  useEffect(() => {
    if (!pending) return;
    setDontAsk(false);
    if (reduceMotion) {
      translateY.value = 0;
      backdrop.value = 1;
    } else {
      translateY.value = SHEET_HEIGHT;
      backdrop.value = 0;
      translateY.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) });
      backdrop.value = withTiming(1, { duration: 200 });
    }
  }, [pending, reduceMotion, translateY, backdrop]);

  const finish = useCallback(
    (ok: boolean) => {
      const p = pending;
      const done = () => {
        p?.resolve(ok);
        setPending(null);
      };
      if (reduceMotion) {
        done();
        return;
      }
      backdrop.value = withTiming(0, { duration: 160 });
      translateY.value = withTiming(
        SHEET_HEIGHT,
        { duration: 200, easing: Easing.in(Easing.cubic) },
        (f) => {
          if (f) runOnJS(done)();
        }
      );
    },
    [pending, reduceMotion, backdrop, translateY]
  );

  const confirm = useCallback(
    (title: string) =>
      new Promise<boolean>((resolve) => {
        if (skipRef.current) {
          resolve(true);
          return;
        }
        setPending({ title, resolve });
      }),
    []
  );

  const onYes = () => {
    if (dontAsk) setSkip(true);
    finish(true);
  };

  const value = useMemo<ContextValue>(() => ({ confirm, skip, setSkip }), [confirm, skip, setSkip]);

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Modal
        visible={!!pending}
        transparent
        animationType="none"
        onRequestClose={() => finish(false)}
      >
        <View style={styles.root}>
          <AnimatedPressable
            style={[styles.backdrop, backdropStyle]}
            onPress={() => finish(false)}
            accessibilityLabel="Dismiss"
          />
          <Animated.View
            style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }, sheetStyle]}
          >
            <View style={styles.grabber} />

            <View style={styles.iconBadge}>
              <MaterialCommunityIcons name="check-decagram-outline" size={26} color={colors.clay} />
            </View>
            <Text style={styles.title}>Mark as done?</Text>
            <Text style={styles.subtitle} numberOfLines={2}>
              Did you finish “{pending?.title ?? ''}”?
            </Text>

            <View style={styles.actions}>
              <Button label="Yes, I did it" onPress={onYes} />
              <Button label="Not yet" variant="secondary" onPress={() => finish(false)} />
            </View>

            <Pressable
              style={styles.checkRow}
              onPress={() => setDontAsk((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: dontAsk }}
            >
              <MaterialCommunityIcons
                name={dontAsk ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={22}
                color={dontAsk ? colors.clay : colors.inkFaint}
              />
              <Text style={styles.checkLabel}>Don&apos;t ask me again</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </ConfirmContext.Provider>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function useConfirmCompletion(): ContextValue {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirmCompletion must be used within ConfirmCompletionProvider');
  return ctx;
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(43,39,35,0.45)',
  },
  sheet: {
    backgroundColor: colors.paperRaised,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    alignItems: 'center',
    ...shadow.raised,
  },
  grabber: {
    width: 40,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.line,
    marginBottom: space.lg,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.clayTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  title: { ...type.display, fontSize: 26, textAlign: 'center' },
  subtitle: {
    ...type.body,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: space.xl,
  },
  actions: { alignSelf: 'stretch', gap: space.sm },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.lg,
  },
  checkLabel: { ...type.body, color: colors.inkSoft },
});
