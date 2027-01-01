import { Platform, useWindowDimensions } from 'react-native';

/** True on a computer-sized web or desktop window, where the side menu replaces the bottom tabs. */
export function useWide(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 1000;
}
