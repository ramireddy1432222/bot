/**
 * The typed choices of a Dropdown field: an input box, with the choices added
 * so far shown below it as a row of chips, each with an ✕ to remove it.
 * Enter adds what's typed as the next chip; leaving the box adds it too, so
 * nothing typed is lost. Backspace in the empty box removes the last chip.
 */
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { BP_BORDER, BP_PRIMARY } from '@/components/kpi/kpi-helpers';
import { icon } from '@/components/ui/icon';

const CLOSE = icon('xmark', 'close');
const CHIP_TEXT = '#124b82';
const CHIP_BG = '#e8f1fb';

export default function ChoicesInput({
  value,
  onChange,
  placeholder = 'Type a choice and press Enter',
}: {
  value: string[];
  onChange: (choices: string[]) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);

  const add = () => {
    const choice = text.trim();
    setText('');
    if (!choice || value.some((v) => v.toLowerCase() === choice.toLowerCase())) return;
    onChange([...value, choice]);
  };
  const remove = (choice: string) => onChange(value.filter((v) => v !== choice));

  return (
    <View>
      <View
        className="h-10 flex-row items-center rounded-lg border bg-white px-3"
        style={{ borderColor: focused ? BP_PRIMARY : BP_BORDER }}>
        <TextInput
          accessibilityLabel="Add a choice"
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          submitBehavior="submit"
          returnKeyType="done"
          autoCapitalize="sentences"
          onKeyPress={(e) => {
            if (e.nativeEvent.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            add();
          }}
          placeholder={value.length ? 'Add another choice…' : placeholder}
          placeholderTextColor="#94a3b8"
          className="flex-1 self-stretch text-[14px] text-[#0f172a] web:outline-none"
        />
      </View>

      {value.length > 0 && (
        <View className="flex-row flex-wrap" style={{ gap: 6, marginTop: 10 }}>
          {value.map((choice) => (
            <View
              key={choice}
              className="flex-row items-center"
              style={{ height: 26, borderRadius: 13, paddingLeft: 10, paddingRight: 4, gap: 2, backgroundColor: CHIP_BG }}>
              <Text className="font-semibold" style={{ fontSize: 12.5, color: CHIP_TEXT }}>
                {choice}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${choice}`}
                hitSlop={6}
                onPress={() => remove(choice)}
                className="items-center justify-center rounded-full hover:bg-black/10"
                style={{ width: 20, height: 20 }}>
                <SymbolView name={CLOSE} size={12} tintColor={CHIP_TEXT} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
