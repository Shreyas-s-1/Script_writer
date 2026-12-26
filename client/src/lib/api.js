async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Cannot reach the server. Check that the API and MongoDB are running.');
  }

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error || `Request failed (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

export const api = {
  getScripts: () => request('/scripts'),
  createScript: () => request('/scripts', { method: 'POST', body: '{}' }),
  updateScript: (id, updates) =>
    request(`/scripts/${id}`, { method: 'PATCH', body: JSON.stringify(updates) }),
  deleteScript: (id) => request(`/scripts/${id}`, { method: 'DELETE' }),
  getFolders: () => request('/folders'),
  createFolder: (name) => request('/folders', { method: 'POST', body: JSON.stringify({ name }) }),
  deleteFolder: (id) => request(`/folders/${id}`, { method: 'DELETE' }),
};
