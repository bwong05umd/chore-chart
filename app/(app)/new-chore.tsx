import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';
import { CHORE_ICON_KEYS, choreIcon } from '@/lib/choreIcons';
import { periodStartFor } from '@/lib/period';
import type { AssignmentType, Cadence } from '@/types';
import Button from '@/components/Button';
import PaperBackground from '@/components/PaperBackground';
import TextField from '@/components/TextField';

type Member = { id: string; name: string };

export default function NewChore() {
  const router = useRouter();
  const { user } = useAuth();
  const { householdId } = useHousehold();
  const meId = user?.id ?? '';

  const [members, setMembers] = useState<Member[]>([]);
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState<string | null>(null);
  const [cadence, setCadence] = useState<Cadence>('daily');
  const [assignment, setAssignment] = useState<AssignmentType>('fixed');
  const [fixedAssignee, setFixedAssignee] = useState<string | null>(meId || null);
  const [rotation, setRotation] = useState<string[]>([]); // ordered ids
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!householdId) return;
    supabase
      .from('household_members')
      .select('user_id, profiles(display_name)')
      .eq('household_id', householdId)
      .then(({ data }) => {
        const list: Member[] = (data ?? []).map((r) => {
          const prof = r.profiles as { display_name: string | null } | null;
          return { id: r.user_id, name: prof?.display_name ?? 'Member' };
        });
        setMembers(list);
        if (!fixedAssignee && list.length) setFixedAssignee(list[0].id);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [householdId]);

  const toggleRotation = (id: string) => {
    setRotation((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const cadenceWord = cadence === 'daily' ? 'day' : 'week';
  const ASSIGN_HELP: Record<AssignmentType, string> = {
    fixed: 'Always the same person until you change it.',
    rotating: `Cycles through these people, one each ${cadenceWord}.`,
    claimable: 'Up for grabs — any housemate can claim it.',
  };

  const canSubmit =
    title.trim().length > 0 &&
    (assignment === 'claimable' ||
      (assignment === 'fixed' && !!fixedAssignee) ||
      (assignment === 'rotating' && rotation.length >= 1));

  const create = async () => {
    if (!householdId) return;
    setError(null);
    setBusy(true);

    const base = {
      household_id: householdId,
      title: title.trim(),
      icon,
      cadence,
      assignment_type: assignment,
      created_by: meId,
      current_period_start: periodStartFor(cadence),
    };

    let payload;
    if (assignment === 'fixed') {
      payload = { ...base, current_assignee: fixedAssignee };
    } else if (assignment === 'rotating') {
      payload = {
        ...base,
        rotation_order: rotation,
        rotation_index: 0,
        current_assignee: rotation[0],
      };
    } else {
      payload = { ...base, current_assignee: null };
    }

    const { error: insertError } = await supabase.from('chores').insert(payload);
    setBusy(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    router.back();
  };

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>New chore</Text>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.close}>
            <MaterialCommunityIcons name="close" size={24} color={colors.inkSoft} />
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <TextField
              label="What needs doing?"
              placeholder="e.g. Take out the trash"
              value={title}
              onChangeText={setTitle}
              autoCapitalize="sentences"
              maxLength={120}
            />

            {/* Icon */}
            <Text style={styles.fieldLabel}>Icon</Text>
            <View style={styles.iconGrid}>
              {CHORE_ICON_KEYS.map((key) => {
                const active = icon === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setIcon(active ? null : key)}
                    style={[styles.iconChip, active && styles.iconChipActive]}
                  >
                    <MaterialCommunityIcons
                      name={choreIcon(key)}
                      size={22}
                      color={active ? colors.onClay : colors.ink}
                    />
                  </Pressable>
                );
              })}
            </View>

            {/* Cadence */}
            <Text style={styles.fieldLabel}>How often?</Text>
            <Segmented
              options={[
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
              ]}
              value={cadence}
              onChange={setCadence}
            />

            {/* Assignment type */}
            <Text style={styles.fieldLabel}>Who does it?</Text>
            <Segmented
              options={[
                { value: 'fixed', label: 'Fixed' },
                { value: 'rotating', label: 'Rotating' },
                { value: 'claimable', label: 'Claimable' },
              ]}
              value={assignment}
              onChange={setAssignment}
            />
            <Text style={styles.help}>{ASSIGN_HELP[assignment]}</Text>

            {/* Assignee picker */}
            {assignment === 'fixed' && (
              <View style={styles.memberList}>
                {members.map((m) => (
                  <MemberRow
                    key={m.id}
                    name={m.id === meId ? `${m.name} (me)` : m.name}
                    selected={fixedAssignee === m.id}
                    onPress={() => setFixedAssignee(m.id)}
                  />
                ))}
              </View>
            )}

            {assignment === 'rotating' && (
              <View style={styles.memberList}>
                {members.map((m) => {
                  const order = rotation.indexOf(m.id);
                  return (
                    <MemberRow
                      key={m.id}
                      name={m.id === meId ? `${m.name} (me)` : m.name}
                      selected={order >= 0}
                      badge={order >= 0 ? String(order + 1) : undefined}
                      onPress={() => toggleRotation(m.id)}
                    />
                  );
                })}
                <Text style={styles.help}>
                  Tap to add people in rotation order. It cycles each {cadenceWord}.
                </Text>
              </View>
            )}

            {error && <Text style={styles.error}>{error}</Text>}

            <View style={{ marginTop: space.xl }}>
              <Button label="Add chore" onPress={create} loading={busy} disabled={!canSubmit} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PaperBackground>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={seg.wrap}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[seg.item, active && seg.itemActive]}
          >
            <Text style={[seg.label, active && seg.labelActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function MemberRow({
  name,
  selected,
  badge,
  onPress,
}: {
  name: string;
  selected: boolean;
  badge?: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.memberRow, selected && styles.memberRowActive]}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={styles.memberName}>{name}</Text>
      <View style={{ flex: 1 }} />
      {selected &&
        (badge ? (
          <View style={styles.orderBadge}>
            <Text style={styles.orderText}>{badge}</Text>
          </View>
        ) : (
          <MaterialCommunityIcons name="check-circle" size={22} color={colors.pine} />
        ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: space.xl },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.md,
    marginBottom: space.sm,
  },
  title: { ...type.display, fontSize: 28 },
  close: { width: 40, height: 40, alignItems: 'flex-end', justifyContent: 'center' },
  scroll: { paddingBottom: space.xxxl, gap: space.sm },
  fieldLabel: { ...type.label, color: colors.inkSoft, marginTop: space.lg, marginBottom: space.sm },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  iconChip: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.paperSunken,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChipActive: { backgroundColor: colors.clay, borderColor: colors.clay },
  help: { ...type.caption, color: colors.inkSoft, marginTop: space.sm },
  memberList: { gap: space.sm, marginTop: space.sm },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.line,
    padding: space.md,
  },
  memberRowActive: { borderColor: colors.pine },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.clayTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...type.label, color: colors.clayDeep, fontFamily: type.bodyStrong.fontFamily },
  memberName: { ...type.body },
  orderBadge: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.pine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderText: { ...type.caption, color: colors.onPine, fontFamily: type.bodyStrong.fontFamily },
  error: { ...type.caption, color: colors.clay, marginTop: space.md },
});

const seg = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.paperSunken,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: 4,
    gap: 4,
  },
  item: { flex: 1, paddingVertical: 10, borderRadius: radius.sm, alignItems: 'center' },
  itemActive: { backgroundColor: colors.paperRaised, ...shadow.press },
  label: { ...type.label, color: colors.inkSoft },
  labelActive: { color: colors.ink, fontFamily: type.bodyStrong.fontFamily },
});
