import { Image } from 'expo-image';
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';

// Third-party components need to be told to map `className` to `style`.
cssInterop(Image, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });
