const BASE =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export function getToken() {
  return localStorage.getItem("agrigrid_token");
}

export function setSession(data) {
  localStorage.setItem("agrigrid_token", data.token);
  localStorage.setItem(
    "agrigrid_user",
    JSON.stringify(data.user)
  );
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

  if (getToken()) {
    headers.Authorization = `Bearer ${getToken()}`;
  }

  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Something went wrong.");
  }

  return data;
}