import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { AppButton, TextField, type TextFieldProps } from './form-controls';
import { icon } from './icon';

const SPARKLES = icon('sparkles', 'auto_awesome');

/**
 * STAND-IN for the web app's AiAssistTextField. Typing goes straight into the
 * field; only the ✨ button opens the writing assistant. The assistant itself
 * isn't connected in the app yet, so the button explains what it will draw on.
 */
export default function AiAssistTextField({
  context,
  subjectKey,
  ...fieldProps
}: TextFieldProps & {
  /** Which assistant prompt to use on the server, e.g. 'kpi_description'. */
  fieldType: string;
  /** The only facts the assistant may use; it never invents beyond these. */
  context: Record<string, string>;
  /** The context entry that must be filled before the assistant can help. */
  subjectKey: string;
  fieldLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  // `fieldType` is for the real assistant call; keep it out of the TextInput props.
  const { fieldType: _fieldType, fieldLabel: _fieldLabel, ...inputProps } = fieldProps;
  const filled = Object.entries(context).filter(([, v]) => v?.trim());
  const hasSubject = Boolean(context[subjectKey]?.trim());

  return (
    <View>
      <TextField {...inputProps} endPadding={32} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open writing assistant"
        onPress={() => setOpen(true)}
        className="absolute right-1.5 top-1.5 h-8 w-8 items-center justify-center rounded-full hover:bg-[#7c3aed]/10">
        <SymbolView name={SPARKLES} size={17} tintColor="#7c3aed" />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 items-center justify-center px-6">
          <Pressable accessibilityLabel="Close" onPress={() => setOpen(false)} className="absolute inset-0 bg-black/40" />
          <View className="w-full max-w-[420px] rounded-2xl bg-white p-6 shadow-menu">
            <View className="mb-2 flex-row items-center gap-2">
              <SymbolView name={SPARKLES} size={18} tintColor="#7c3aed" />
              <Text className="text-[18px] font-bold text-[#16223f]">Writing assistant</Text>
            </View>
            {hasSubject ? (
              <Text className="text-[14px] leading-[20px] text-[#64748b]">
                It will write only from what you&apos;ve filled in: {filled.map(([k]) => k).join(', ')}.
              </Text>
            ) : (
              <Text className="text-[14px] leading-[20px] text-[#64748b]">
                Add a {subjectKey} first. The assistant writes only from what you&apos;ve filled in.
              </Text>
            )}
            <Text className="mb-6 mt-3 text-[13px] text-[#94a3b8]">
              The assistant isn&apos;t connected in the app yet.
            </Text>
            <View className="flex-row justify-end">
              <AppButton label="Close" variant="text" onPress={() => setOpen(false)} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
