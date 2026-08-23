const BASE = '/api/v1';

async function request(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    throw new Error(`request failed: ${res.status}`);
  }
  return res.json();
}

export function getLatestWorkflow() {
  return request('/workflows/latest');
}

export function getDashboardData(workflowId) {
  return request(`/dashboard/data/${workflowId}`);
}

export function retryTask(workflowId, taskId) {
  return request(`/workflows/${workflowId}/tasks/${taskId}/retry`, { method: 'POST' });
}

export function getTaskHistory(workflowId, taskId) {
  return request(`/workflows/${workflowId}/tasks/${taskId}/history`);
}
