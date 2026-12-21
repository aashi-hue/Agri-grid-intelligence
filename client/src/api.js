
const BASE = import.meta.env.PROD
  ? ""
  : (import.meta.env.VITE_API_URL || "http://127.0.0.1:5001");

export function getToken() {
  return localStorage.getItem("agrigrid_token");
}

export function setSession(data) {
  localStorage.setItem("agrigrid_token", data.token);
  localStorage.setItem("agrigrid_user", JSON.stringify(data.user));
}

export function clearSession() {
  localStorage.removeItem("agrigrid_token");
  localStorage.removeItem("agrigrid_user");
}

export function getUser() {
  try {
    return JSON.parse(
      localStorage.getItem("agrigrid_user") || "null"
    );
  } catch {
    return null;
  }
}

export async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  const token = getToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(`${BASE}${path}`, {
      ...options,
      headers
    });
  } catch (error) {
    throw new Error(
      `Cannot connect to backend at ${BASE}. Check that the server is running.`
    );
  }

  const raw = await response.text();

  let data = {};

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { message: raw };
  }

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.error ||
      data.detail ||
      `Server error ${response.status}: ${response.statusText}`
    );
  }

  return data;
}
