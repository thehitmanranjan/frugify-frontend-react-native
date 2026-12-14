import { DeviceEventEmitter, NativeModules } from 'react-native';

export type SharedContent =
  | { type: 'text'; text: string }
  | { type: 'image'; imageUri: string };

const ShareIntent = NativeModules.ShareIntent;

export function isShareIntentAvailable(): boolean {
  return !!ShareIntent;
}

export async function getInitialShare(): Promise<SharedContent | null> {
  if (!ShareIntent?.getSharedContent) return null;
  try {
    return await ShareIntent.getSharedContent();
  } catch (error) {
    console.warn('Could not read shared content:', error);
    return null;
  }
}

export async function getClipboardText(): Promise<string | null> {
  if (!ShareIntent?.getClipboardText) return null;
  try {
    return await ShareIntent.getClipboardText();
  } catch (error) {
    console.warn('Could not read clipboard:', error);
    return null;
  }
}

export async function getClipboardContent(): Promise<SharedContent | null> {
  if (ShareIntent?.getClipboardContent) {
    try {
      return await ShareIntent.getClipboardContent();
    } catch (error) {
      console.warn('Could not read clipboard content:', error);
    }
  }

  const text = await getClipboardText();
  return text ? { type: 'text', text } : null;
}

export async function recognizeSharedImage(imageUri: string): Promise<string | null> {
  if (!ShareIntent?.recognizeText) return null;

  // Old native builds expect a filesystem path, not a file:// URI.
  const normalized = imageUri.startsWith('file://')
    ? decodeURIComponent(imageUri.replace('file://', ''))
    : imageUri;

  try {
    return await ShareIntent.recognizeText(normalized);
  } catch (error) {
    console.warn('Could not read text from shared image:', error);
    return null;
  }
}

export function subscribeToShares(handler: (content: SharedContent) => void) {
  const subscription = DeviceEventEmitter.addListener('ShareIntent', handler);
  return () => subscription.remove();
}
