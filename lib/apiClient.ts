import { QueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';

// const API_BASE_URL = 'http://192.168.29.53:3000'; // Use your computer's IP for local development
const API_BASE_URL = 'https://api.frugify.in'; // Production API

const AI_BASE_URL = 'https://frugify.in'; // Base URL for AI-related endpoints
// const AI_BASE_URL = 'http://localhost:8000'; // Uncomment for local development

// Log the selected API URL for debugging
console.log(`Using API base URL: ${API_BASE_URL || 'relative paths (same domain)'}`);

/**
 * Helper to throw errors for non-2xx responses
 */
async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorMessage;
    try {
      const data = await res.json();
      errorMessage = data.message || data.error || res.statusText;
    } catch (err) {
      errorMessage = res.statusText;
    }
    console.error(`API Error (${res.status}): ${errorMessage}`);
    throw new Error(errorMessage);
  }
}

/**
 * Retrieves the stored JWT, if any.
 */
async function getAuthToken(): Promise<string | null> {
  try {
    const tokenDataString = await AsyncStorage.getItem('userToken');
    if (!tokenDataString) return null;
    try {
      const tokenData = JSON.parse(tokenDataString);
      return typeof tokenData === 'string' ? tokenData : tokenData.token;
    } catch {
      return tokenDataString;
    }
  } catch (e) {
    console.error('Error retrieving token from AsyncStorage', e);
    return null;
  }
}

/**
 * Generic API request function
 */
export async function apiRequest<T>(
  method: string,
  endpoint: string,
  data?: any,
  options?: RequestInit,
  isAiEndpoint: boolean = false
): Promise<T> {
  // Determine API URL based on proxy setting
  const baseUrl = isAiEndpoint ? AI_BASE_URL : API_BASE_URL;
  const url = `${baseUrl}${endpoint}`;
  
  console.log(`API Request: ${method} ${url}`);

  const token = await getAuthToken();

  // Never let a stalled request leave the UI spinning forever.
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  const config: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    },
    // In web browsers, 'include' can cause CORS issues, 'same-origin' is safer
    credentials: 'same-origin',
    signal: controller.signal,
    // Don't set mode for default behavior
    ...options,
  };

  if (data) {
    config.body = JSON.stringify(data);
    console.log('Request data:', data);
  }

  try {
    const response = await fetch(url, config);
    
    // Log response status
    console.log(`API Response status: ${response.status} for ${method} ${endpoint}`);
    
    // Check for CORS or network issues (status will be 0)
    if (response.status === 0) {
      throw new Error('Network error - possible CORS issue');
    }
    
    await throwIfResNotOk(response);
    
    // For 204 No Content, return null
    if (response.status === 204) {
      return null as T;
    }

    try {
      const responseData = await response.json();
      console.log('Response data:', responseData);
      return responseData;
    } catch (jsonError: any) { // Using any for simplicity in error handling
      console.error('Error parsing JSON response:', jsonError);
      // If there's an error parsing JSON, throw a more descriptive error
      throw new Error(`Failed to parse API response from ${endpoint}: ${jsonError.message}`);
    }
  } catch (error: any) { // Using any for simplicity in error handling
    console.error(`Error in API request to ${endpoint}:`, error);

    if (error?.name === 'AbortError') {
      throw new Error('The server took too long to respond. Please try again.');
    }

    // Add more context for different error types
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      console.error('Network error - check internet connection');
      throw new Error(`Network error connecting to ${url}. Please check your internet connection and try again.`);
    } else if (error.message.includes('CORS')) {
      console.error('CORS error - API server may not allow requests from this origin');
      throw new Error(`CORS policy error. The API server at ${API_BASE_URL} doesn't allow requests from this origin.`);
    }
    
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Uploads multipart form data (e.g. a voice recording) with the stored JWT.
 * Content-Type is intentionally omitted so fetch sets the multipart boundary.
 */
export async function apiUpload<T>(endpoint: string, formData: FormData): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  console.log(`API Upload: POST ${url}`);

  const token = await getAuthToken();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
    credentials: 'same-origin',
  });

  if (response.status === 0) {
    throw new Error('Network error - possible CORS issue');
  }

  await throwIfResNotOk(response);
  return response.json();
}

/**
 * Configure the QueryClient with default options
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false
    },
    mutations: {
      retry: 1,
      onError: (error) => {
        console.error('Mutation error:', error);
      }
    }
  },
});