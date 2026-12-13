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
import { apiUpload } from '../lib/apiClient';

const MAX_RECORDING_SECONDS = 60;

interface SpeechToTextMicProps {
  onTranscription?: (transcript: string) => void;
  size?: number;
  backgroundColor?: string;
}

function formatElapsed(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function SpeechToTextMic({ onTranscription, size = 32, backgroundColor }: SpeechToTextMicProps) {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const recordingRef = useRef<Audio.Recording | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopRecordingRef = useRef<() => void>(() => {});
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

  const clearTimers = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (autoStopRef.current) {
      clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      const rec = recordingRef.current;
      recordingRef.current = null;
      if (rec) {
        rec.stopAndUnloadAsync().catch(() => undefined);
      }
    };
  }, []);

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
      setElapsed(0);

      intervalRef.current = setInterval(() => {
        setElapsed(previous => Math.min(previous + 1, MAX_RECORDING_SECONDS));
      }, 1000);
      // Hard cap so a monologue can never turn into a huge upload.
      autoStopRef.current = setTimeout(() => {
        stopRecordingRef.current();
      }, MAX_RECORDING_SECONDS * 1000);
    } catch (err) {
      setError('Could not start recording.');
    }
  };

  const sendForTranscription = async (uri: string) => {
    try {
      const name = uri.split('/').pop() || 'recording.m4a';
      const extension = name.split('.').pop()?.toLowerCase();
      const type =
        extension === 'caf'
          ? 'audio/x-caf'
          : extension === '3gp'
            ? 'audio/3gpp'
            : 'audio/mp4';

      const formData = new FormData();
      // React Native's FormData accepts this file descriptor shape.
      formData.append('audio', { uri, name, type } as any);

      const result = await apiUpload<{ transcript?: string }>(
        '/api/speech/transcribe',
        formData
      );
      const transcript = (result.transcript || '').trim();
      if (!transcript) {
        setError('No speech detected. Please try again.');
        return;
      }
      if (onTranscription) onTranscription(transcript);
    } catch (err: any) {
      setError(err?.message || 'Transcription failed.');
    }
  };

  const stopRecording = async () => {
    const rec = recordingRef.current;
    if (!rec) return;

    recordingRef.current = null;
    clearTimers();
    setIsLoading(true);
    setRecording(null);

    try {
      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      if (uri) {
        await sendForTranscription(uri);
      }
    } catch (err) {
      setError('Could not stop recording.');
    } finally {
      setIsLoading(false);
    }
  };

  stopRecordingRef.current = stopRecording;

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
            {isLoading ? 'Transcribing…' : `Stop · ${formatElapsed(elapsed)}`}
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
