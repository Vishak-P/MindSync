// MindSync App Configuration

// Unified API URL fallback resolving to the local IPv4 network address of the dev host.
// Matches the primary IP found on the active host Ethernet connection interface.
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';
