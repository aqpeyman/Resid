import {
  BootstrapPayload,
  CompanyProfile,
  InventoryItem,
  ProjectRecipient,
  ReceiptRecord,
  SignedReceiptAttachment,
  TransportDriver,
} from '../types/warehouse';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `خطا در ارتباط با سرور (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function fetchBootstrap(): Promise<BootstrapPayload> {
  return request<BootstrapPayload>('/api/bootstrap');
}

export function updateCompanyProfile(data: Partial<CompanyProfile>): Promise<CompanyProfile> {
  return request<CompanyProfile>('/api/company', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function uploadFileToServer(file: File): Promise<{
  url: string;
  mimeType: string;
  fileName: string;
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود'));
    reader.readAsDataURL(file);
  });
  return request('/api/upload', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, dataUrl }),
  });
}

export function createInventoryItem(item: Omit<InventoryItem, 'id' | 'updatedAt'>): Promise<InventoryItem> {
  return request<InventoryItem>('/api/items', {
    method: 'POST',
    body: JSON.stringify(item),
  });
}

export function updateInventoryItem(id: string, item: Partial<InventoryItem>): Promise<InventoryItem> {
  return request<InventoryItem>(`/api/items/${id}`, {
    method: 'PUT',
    body: JSON.stringify(item),
  });
}

export function deleteInventoryItem(id: string): Promise<{ ok: boolean }> {
  return request(`/api/items/${id}`, { method: 'DELETE' });
}

export function createProject(project: Omit<ProjectRecipient, 'id'>): Promise<ProjectRecipient> {
  return request<ProjectRecipient>('/api/projects', {
    method: 'POST',
    body: JSON.stringify(project),
  });
}

export function updateProject(id: string, project: Partial<ProjectRecipient>): Promise<ProjectRecipient> {
  return request<ProjectRecipient>(`/api/projects/${id}`, {
    method: 'PUT',
    body: JSON.stringify(project),
  });
}

export function deleteProject(id: string): Promise<{ ok: boolean }> {
  return request(`/api/projects/${id}`, { method: 'DELETE' });
}

export function createTransport(transport: Omit<TransportDriver, 'id'>): Promise<TransportDriver> {
  return request<TransportDriver>('/api/transports', {
    method: 'POST',
    body: JSON.stringify(transport),
  });
}

export function updateTransport(id: string, transport: Partial<TransportDriver>): Promise<TransportDriver> {
  return request<TransportDriver>(`/api/transports/${id}`, {
    method: 'PUT',
    body: JSON.stringify(transport),
  });
}

export function deleteTransport(id: string): Promise<{ ok: boolean }> {
  return request(`/api/transports/${id}`, { method: 'DELETE' });
}

export function createReceipt(
  receipt: Omit<ReceiptRecord, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'stockDeducted'> & {
    deductStock?: boolean;
  }
): Promise<{ receipt: ReceiptRecord; items: InventoryItem[]; transports: TransportDriver[] }> {
  return request('/api/receipts', {
    method: 'POST',
    body: JSON.stringify(receipt),
  });
}

export function updateReceipt(
  id: string,
  receipt: Partial<ReceiptRecord>
): Promise<{ receipt: ReceiptRecord; items: InventoryItem[]; transports: TransportDriver[] }> {
  return request(`/api/receipts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(receipt),
  });
}

export function updateReceiptSignedDoc(
  id: string,
  signedAttachment: SignedReceiptAttachment | null
): Promise<ReceiptRecord> {
  return request(`/api/receipts/${id}/signed-doc`, {
    method: 'PATCH',
    body: JSON.stringify({ signedAttachment }),
  });
}

export function deleteReceipt(id: string): Promise<{ ok: boolean }> {
  return request(`/api/receipts/${id}`, { method: 'DELETE' });
}
