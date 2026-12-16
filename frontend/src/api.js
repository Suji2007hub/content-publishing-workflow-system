const API_URL = (() => {
  const configuredUrl = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:3000`;
  const apiUrl = new URL(configuredUrl);
  const localHosts = ['localhost', '127.0.0.1'];

  if (
    import.meta.env.DEV &&
    localHosts.includes(window.location.hostname) &&
    localHosts.includes(apiUrl.hostname)
  ) {
    apiUrl.hostname = window.location.hostname;
  }

  return apiUrl.href.replace(/\/$/, '');
})();
export async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Cannot reach the API at ${API_URL}. Check that the backend is running and VITE_API_URL is correct.`);
    }
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }
  return data;
}
