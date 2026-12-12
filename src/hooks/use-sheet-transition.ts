import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, useWindowDimensions } from 'react-native';

import { Motion } from '@/constants/theme';

export type SheetTransition = {
  /** 0 → 1 while opening; use as the backdrop's opacity. */
  readonly backdropOpacity: Animated.Value;
  /** Window height → 0 while opening; use as the sheet's `translateY`. */
  readonly sheetTranslateY: Animated.AnimatedInterpolation<number>;
  /** Slides the sheet down, fades the backdrop, then calls `onClosed`. Safe to call twice. */
  readonly close: () => void;
};

/**
 * Bottom-sheet enter/exit animation for a screen presented as a transparent
 * modal with no native animation: the backdrop fades while the sheet slides up
 * from the bottom, and the reverse on close. Android back plays the same exit.
 * Runs on the native driver (UI thread).
 *
 * `onClosed` should be stable (e.g. defined at module scope).
 */
export function useSheetTransition(onClosed: () => void): SheetTransition {
  const { height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  const closing = useRef(false);

  useEffect(() => {
    const enter = Animated.timing(progress, {
      toValue: 1,
      duration: Motion.sheetMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    enter.start();
    return () => enter.stop();
  }, [progress]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(progress, {
      toValue: 0,
      duration: Motion.sheetMs,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onClosed());
  }, [progress, onClosed]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true; // Handled: the exit animation pops the screen when it finishes.
    });
    return () => subscription.remove();
  }, [close]);

  const sheetTranslateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [height, 0],
  });

  return { backdropOpacity: progress, sheetTranslateY, close };
}
