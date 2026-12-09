import React, { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Returns the Android keyboard height as a simple inset. iOS keeps native
 * KeyboardAvoidingView behavior, so this stays at 0 on iOS.
 */
export function useKeyboardHeight() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const showListener = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates?.height || 0);
    });
    const hideListener = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, []);

  return keyboardHeight;
}
