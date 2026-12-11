import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

/** A `SymbolView` name: an SF Symbol on iOS, a Material Symbol on Android and web. */
export type IconName = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };

export const icon = (ios: SFSymbol, material: AndroidSymbol): IconName => ({
  ios,
  android: material,
  web: material,
});
