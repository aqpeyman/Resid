export interface CompanyProfile {
  name: string;
  economicCode: string;
  nationalId: string;
  phone: string;
  address: string;
  warehouseName: string;
  storekeeperName: string;
  logoUrl: string;
}

export interface InventoryItem {
  id: string;
  partCode: string;
  partName: string;
  tagNumber: string;
  description: string;
  quantity: number;
  unit: string;
  boxNumber: string;
  packingListNumber: string;
  location: string;
  category: string;
  updatedAt: string;
}

export interface ProjectRecipient {
  id: string;
  projectCode: string;
  projectName: string;
  clientName: string;
  recipientName: string;
  recipientRole: string;
  recipientPhone: string;
  recipientNationalId: string;
  deliveryAddress: string;
  notes: string;
}

export interface DriverDocument {
  id: string;
  title: string;
  url: string;
  mimeType: string;
  uploadedAt: string;
}

export interface TransportDriver {
  id: string;
  driverName: string;
  driverPhone: string;
  driverNationalId: string;
  vehicleType: string;
  plateNumber: string;
  transportCompany: string;
  waybillNumber: string;
  documents: DriverDocument[];
}

export interface ReceiptColumn {
  id: string;
  key: string;
  label: string;
  visible: boolean;
  isSystem?: boolean;
  align?: 'right' | 'center' | 'left';
  widthClass?: string;
}

export interface ReceiptRow {
  id: string;
  itemId?: string;
  rowNumber: string;
  partCode: string;
  partName: string;
  tagNumber: string;
  description: string;
  quantity: string;
  unit: string;
  boxNumber: string;
  packingListNumber: string;
  [customKey: string]: string | undefined;
}

export interface SignedReceiptAttachment {
  url: string;
  fileName: string;
  mimeType: string;
  uploadedAt: string;
  notes?: string;
}

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  issueDate: string;
  company: CompanyProfile;
  projectId?: string;
  projectCode: string;
  projectName: string;
  clientName: string;
  recipientName: string;
  recipientRole: string;
  recipientPhone: string;
  recipientNationalId: string;
  deliveryAddress: string;
  transportId?: string;
  driverName: string;
  driverPhone: string;
  driverNationalId: string;
  vehicleType: string;
  plateNumber: string;
  transportCompany: string;
  waybillNumber: string;
  driverDocuments: DriverDocument[];
  columns: ReceiptColumn[];
  rows: ReceiptRow[];
  notes: string;
  signedAttachment: SignedReceiptAttachment | null;
  status: 'pending_signature' | 'signed';
  stockDeducted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BootstrapPayload {
  company: CompanyProfile;
  items: InventoryItem[];
  projects: ProjectRecipient[];
  transports: TransportDriver[];
  receipts: ReceiptRecord[];
}

export type WorkspaceTab =
  | 'receipt-form'
  | 'receipts-archive'
  | 'inventory-db'
  | 'projects-db'
  | 'transport-db';
