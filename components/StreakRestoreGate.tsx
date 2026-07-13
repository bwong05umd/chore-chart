import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { useShop } from '@/hooks/useShop';
import { useStreakRestore } from '@/hooks/useStreakRestore';
import { PRODUCTS } from '@/lib/products';
import StreakRestoreModal from '@/components/StreakRestoreModal';

// Mounted once for the signed-in app: when a player returns after a streak
// loss, prompt them (once per loss) to buy it back. A short delay lets the app
// settle so the modal doesn't slam in mid-navigation; a module-level guard keeps
// it to once per app session even across screen remounts.

const SHOW_DELAY_MS = 1200;
let shownThisSession = false;

export default function StreakRestoreGate() {
  const restore = useStreakRestore();
  const shop = useShop();
  const [visible, setVisible] = useState(false);

  // Read the latest values from inside the single fixed timer.
  const ref = useRef({ shouldPrompt: restore.shouldPrompt });
  ref.current = { shouldPrompt: restore.shouldPrompt };

  useEffect(() => {
    if (shownThisSession) return;
    const t = setTimeout(() => {
      if (!shownThisSession && ref.current.shouldPrompt) {
        shownThisSession = true;
        setVisible(true);
      }
    }, SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  const busy = shop.purchasing === PRODUCTS.streakRestore.id;

  const onRestore = async () => {
    const result = await shop.buyStreakRestore(restore.confirmRestored);
    if (result.status === 'success') {
      setVisible(false);
      restore.reload();
    } else if (result.status === 'error') {
      Alert.alert('Restore failed', result.message);
    }
    // 'cancelled' / 'unavailable' leave the modal open for another try.
  };

  const onClose = () => {
    restore.dismiss(); // suppress this loss until a new one happens
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <StreakRestoreModal
      visible={visible}
      streak={restore.streak}
      price={shop.restorePrice}
      busy={busy}
      disabled={!shop.available}
      onRestore={onRestore}
      onClose={onClose}
    />
  );
}
