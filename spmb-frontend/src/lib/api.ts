const API_URLS_ENV = process.env.NEXT_PUBLIC_API_URLS || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
export const API_URLS = API_URLS_ENV.split(",").map(url => url.trim());
export let CURRENT_API_INDEX = 0;

export const getBaseUrl = () => API_URLS[CURRENT_API_INDEX];

/**
 * Get full API URL for a given endpoint
 * @param endpoint - The API endpoint (e.g., "/api/v1/admin/auth/login")
 * @returns Full API URL
 */
export function getApiUrl(endpoint: string, baseUrl?: string): string {
  if (endpoint.startsWith("http://") || endpoint.startsWith("https://")) {
    return endpoint;
  }
  const currentBase = baseUrl || getBaseUrl();
  // Remove leading slash if present
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint.slice(1) : endpoint;
  // Add slash between base URL and endpoint if needed
  const separator = currentBase.endsWith("/") || cleanEndpoint.startsWith("/") ? "" : "/";
  return `${currentBase}${separator}${cleanEndpoint}`;
}

/**
 * Helper function to make authenticated API requests
 * @param endpoint - The API endpoint
 * @param options - Fetch options
 * @param token - JWT token for authentication
 * @returns Fetch response
 */
export async function authenticatedFetch(
  endpoint: string,
  options: RequestInit = {},
  token?: string
): Promise<Response> {
  let lastError: any;

  // Try each API URL in sequence
  for (let i = 0; i < API_URLS.length; i++) {
    // Start from the current "good" index, wrap around
    const index = (CURRENT_API_INDEX + i) % API_URLS.length;
    const url = getApiUrl(endpoint, API_URLS[index]);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      // If we got a response (even a 404 or 500), consider this URL reachable
      // Only network errors (fetch throwing) trigger failover
      if (index !== CURRENT_API_INDEX) {
        console.log(`🌐 Switched API to: ${API_URLS[index]}`);
        CURRENT_API_INDEX = index;
      }
      return response;
    } catch (error) {
      console.warn(`⚠️ API ${API_URLS[index]} failed, trying next...`, error);
      lastError = error;
    }
  }

  throw lastError || new Error("All API endpoints failed");
}

/**
 * Safely parse JSON response from API
 * @param response - Fetch response object
 * @returns Parsed JSON data or null if parsing fails
 */
export async function safeJsonParse<T = any>(response: Response): Promise<T | null> {
  const contentType = response.headers.get("content-type");

  // Check if response is JSON
  if (!contentType || !contentType.includes("application/json")) {
    const text = await response.text();
    console.error(`Expected JSON but got ${contentType || "unknown"}:`, text.substring(0, 200));
    return null;
  }

  try {
    return await response.json();
  } catch (error) {
    console.error("Failed to parse JSON:", error);
    return null;
  }
}
