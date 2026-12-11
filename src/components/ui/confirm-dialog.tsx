/**
 * A confirm dialog ("Delete register?", "Unsaved changes", …).
 *
 * Styled with plain `style` objects rather than NativeWind classes, so the
 * buttons always render: NativeWind can drop a Pressable's style when it also
 * has a className, and new classes can be missing until the cache is cleared.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';

import { icon } from './icon';

type ConfirmColor = 'primary' | 'error';

/** Same call shape as the web app's `askConfirm(title, message, onConfirm, confirmLabel, color)`. */
export type AskConfirm = (
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
  confirmLabel?: string,
  color?: ConfirmColor,
  cancelLabel?: string,
) => void;

type Request = {
  title: string;
  message: string;
  onConfirm: () => void | Promise<void>;
  confirmLabel: string;
  color: ConfirmColor;
  cancelLabel: string;
};

/** Colours and badge icon for each kind of question. */
const TONES = {
  error: {
    solid: '#d92d20',
    pressed: '#b42318',
    tint: '#fef3f2',
    icon: icon('exclamationmark.triangle.fill', 'warning'),
  },
  primary: {
    solid: '#185FA5',
    pressed: '#124b82',
    tint: '#eef5fc',
    icon: icon('questionmark.circle.fill', 'help'),
  },
} as const;

/** Below this width the buttons stack, full width, with the main action on top. */
const STACK_BELOW = 480;

function DialogButton({
  label,
  onPress,
  disabled,
  loading,
  filled,
  color,
  pressedColor,
  stacked,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** Solid colour button (the main action); otherwise outlined. */
  filled?: boolean;
  color: string;
  pressedColor: string;
  stacked: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        flex: stacked ? undefined : 1,
        alignSelf: stacked ? 'stretch' : undefined,
        height: 48,
        borderRadius: 12,
        paddingHorizontal: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: filled ? (pressed ? pressedColor : color) : pressed ? '#f2f4f7' : '#ffffff',
        borderWidth: filled ? 0 : 1,
        borderColor: '#d0d5dd',
        opacity: disabled && !loading ? 0.6 : 1,
      }}>
      {loading ? (
        <ActivityIndicator color={filled ? '#ffffff' : color} />
      ) : (
        <Text
          numberOfLines={1}
          style={{ fontSize: 15, fontWeight: filled ? '700' : '600', color: filled ? '#ffffff' : '#344054' }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

function ConfirmCard({
  request,
  busy,
  onCancel,
  onConfirm,
}: {
  request: Request;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const tone = TONES[request.color];
  const { width } = useWindowDimensions();
  const stacked = width < STACK_BELOW;

  // A short pop-in: fade up from slightly smaller.
  const [appear] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(appear, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [appear]);

  const confirmButton = (
    <DialogButton
      filled
      label={request.confirmLabel}
      loading={busy}
      disabled={busy}
      onPress={onConfirm}
      color={tone.solid}
      pressedColor={tone.pressed}
      stacked={stacked}
    />
  );
  const cancelButton = (
    <DialogButton
      label={request.cancelLabel}
      disabled={busy}
      onPress={onCancel}
      color={tone.solid}
      pressedColor={tone.pressed}
      stacked={stacked}
    />
  );

  return (
    <Animated.View
      accessibilityViewIsModal
      accessibilityRole="alert"
      style={{
        width: '100%',
        maxWidth: 400,
        backgroundColor: '#ffffff',
        borderRadius: 20,
        paddingHorizontal: 24,
        paddingTop: 28,
        paddingBottom: 24,
        shadowColor: '#0f172a',
        shadowOpacity: 0.18,
        shadowRadius: 28,
        shadowOffset: { width: 0, height: 12 },
        elevation: 12,
        opacity: appear,
        transform: [
          { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
          { translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
        ],
      }}>
      {/* icon badge */}
      <View
        style={{
          alignSelf: 'center',
          width: 56,
          height: 56,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: tone.tint,
          marginBottom: 16,
        }}>
        <SymbolView name={tone.icon} size={28} tintColor={tone.solid} />
      </View>

      <Text
        style={{
          textAlign: 'center',
          fontSize: 19,
          lineHeight: 26,
          fontWeight: '700',
          color: '#101828',
          letterSpacing: -0.2,
          marginBottom: 8,
        }}>
        {request.title}
      </Text>
      <Text style={{ textAlign: 'center', fontSize: 14.5, lineHeight: 22, color: '#475467', marginBottom: 24 }}>
        {request.message}
      </Text>

      {/* Phones: stacked, main action on top. Wider screens: side by side, main action on the right. */}
      {stacked ? (
        <View style={{ gap: 10 }}>
          {confirmButton}
          {cancelButton}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {cancelButton}
          {confirmButton}
        </View>
      )}
    </Animated.View>
  );
}

/**
 * A confirm dialog. Returns `askConfirm` to open it, and the dialog element,
 * which the caller renders once.
 */
export function useConfirm(): [AskConfirm, ReactNode] {
  const [request, setRequest] = useState<Request | null>(null);
  const [busy, setBusy] = useState(false);

  const askConfirm = useCallback<AskConfirm>(
    (title, message, onConfirm, confirmLabel = 'Confirm', color = 'primary', cancelLabel = 'Cancel') => {
      setRequest({ title, message, onConfirm, confirmLabel, color, cancelLabel });
    },
    [],
  );

  const close = () => {
    if (!busy) setRequest(null);
  };

  const confirm = async () => {
    if (!request) return;
    setBusy(true);
    try {
      await request.onConfirm();
    } finally {
      setBusy(false);
      setRequest(null);
    }
  };

  const dialog = (
    <Modal visible={request !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
        {/* a light, soft dim behind the card; tap it to close */}
        <Pressable
          accessibilityLabel="Close"
          onPress={close}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.28)',
          }}
        />
        {request && <ConfirmCard request={request} busy={busy} onCancel={close} onConfirm={confirm} />}
      </View>
    </Modal>
  );

  return [askConfirm, dialog];
}
