import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

const DEEPGRAM_API_KEY = '47246cbc117731cfd2833b78c6c70c62527597a7'; // Replace with your Deepgram API Key

interface SpeechToTextMicProps {
  onTranscription?: (transcript: string) => void;
  size?: number;
  backgroundColor?: string;
}

export default function SpeechToTextMic({ onTranscription, size = 32, backgroundColor }: SpeechToTextMicProps) {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const recordingRef = useRef<Audio.Recording | null>(null);
  const pulse = useRef(new Animated.Value(0)).current;
  const { theme } = useTheme();
  const isRecording = recording !== null;
  const isActive = isRecording || isLoading;
  const buttonSize = Math.max(size + 20, 52);
  const foregroundColor = isRecording
    ? (theme.dark ? theme.colors.dangerSoft : '#FFFFFF')
    : theme.colors.onPrimary;

  useEffect(() => {
    if (!isRecording) {
      pulse.setValue(0);
      return;
    }

    const animation = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [isRecording, pulse]);

  const startRecording = async () => {
    try {
      setError('');
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
      recordingRef.current = recording;
    } catch (err) {
      setError('Could not start recording.');
    }
  };

  const stopRecording = async () => {
    setIsLoading(true);
    try {
      const rec = recordingRef.current;
      if (!rec) return;
      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      setRecording(null);
      recordingRef.current = null;
      await sendToDeepgram(uri!);
    } catch (err) {
      setError('Could not stop recording.');
    }
    setIsLoading(false);
  };

  const sendToDeepgram = async (uri: string) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      // Use Deepgram's 'nova' model (latest) with 'en-IN' (English, Indian accent)
      const deepgramRes = await fetch('https://api.deepgram.com/v1/listen?language=en-IN&model=nova', {
        method: 'POST',
        headers: {
          'Authorization': `Token ${DEEPGRAM_API_KEY}`,
          'Content-Type': 'audio/wav',
        },
        body: blob,
      });
      const result = await deepgramRes.json();
      const transcript = result.results?.channels?.[0]?.alternatives?.[0]?.transcript || '';
      if (onTranscription) onTranscription(transcript);
    } catch (err) {
      setError('Transcription failed.');
    }
  };

  const accessibilityLabel = isLoading
    ? 'Transcribing recording'
    : isRecording
      ? 'Stop recording'
      : 'Start voice recording';

  return (
    <View style={styles.container}>
      <Pressable
        onPress={recording ? stopRecording : startRecording}
        style={({ pressed }) => [
          styles.micButton,
          {
            backgroundColor: isRecording ? theme.colors.danger : (backgroundColor || theme.colors.primary),
            minWidth: buttonSize,
            height: buttonSize,
            borderRadius: buttonSize / 2,
            paddingHorizontal: isActive ? 16 : 0,
          },
          pressed && !isLoading && styles.pressed,
        ]}
        disabled={isLoading}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={
          isRecording
            ? 'Stops recording and starts transcription'
            : isLoading
              ? 'Please wait while your speech is transcribed'
              : 'Starts recording your voice'
        }
        accessibilityState={{ disabled: isLoading, busy: isLoading }}
      >
        {isRecording && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.recordingPulse,
              {
                borderColor: theme.colors.danger,
                borderRadius: buttonSize / 2,
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
                transform: [{
                  scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] }),
                }],
              },
            ]}
          />
        )}
        {isLoading ? (
          <ActivityIndicator size="small" color={foregroundColor} />
        ) : (
          <MaterialCommunityIcons
            name={isRecording ? 'stop' : 'microphone'}
            size={size}
            color={foregroundColor}
          />
        )}
        {isActive && (
          <Text
            style={[styles.statusText, { color: foregroundColor }]}
            accessibilityLiveRegion="polite"
          >
            {isLoading ? 'Transcribing…' : 'Stop'}
          </Text>
        )}
      </Pressable>
      {!!error && (
        <Text
          style={[styles.error, { color: theme.colors.danger }]}
          accessibilityLiveRegion="polite"
        >
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    maxWidth: '100%',
  },
  micButton: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    overflow: 'visible',
  },
  recordingPulse: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 2,
  },
  statusText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }],
  },
  error: {
    marginLeft: 10,
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
});
