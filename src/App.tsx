import { useEffect, useState } from 'react';
import {
  CompanyProfile,
  InventoryItem,
  ProjectRecipient,
  ReceiptRecord,
  SignedReceiptAttachment,
  TransportDriver,
  WorkspaceTab,
} from './types/warehouse';
import {
  createInventoryItem,
  createProject,
  createReceipt,
  createTransport,
  deleteInventoryItem,
  deleteProject,
  deleteReceipt,
  deleteTransport,
  fetchBootstrap,
  updateCompanyProfile,
  updateInventoryItem,
  updateProject,
  updateReceipt,
  updateReceiptSignedDoc,
  updateTransport,
} from './utils/api';
import {
  DEFAULT_RECEIPT_COLUMNS,
  generateNextReceiptNumber,
  getTodayPersianDate,
} from './utils/dateAndFormat';
import { ReceiptDraftState, ReceiptFormView } from './components/ReceiptFormView';
import { ReceiptsArchiveView } from './components/ReceiptsArchiveView';
import { InventoryDbView } from './components/InventoryDbView';
import { ProjectsDbView } from './components/ProjectsDbView';
import { TransportDbView } from './components/TransportDbView';
import { CompanySettingsModal } from './components/CompanySettingsModal';
import { ImagePreviewModal } from './components/ImagePreviewModal';

const DEFAULT_COMPANY: CompanyProfile = {
  name: 'شرکت توسعه و تولید شیرهای صنعتی رستا گروه',
  economicCode: '411118954321',
  nationalId: '10102159777',
  phone: '021-88865031',
  address: 'تهران، خیابان مطهری، خیابان شهید سلیمان خاطر، پلاک ۹۵',
  warehouseName: 'انبار مرکزی رستا گروه',
  storekeeperName: 'مهندس رضا کریمی',
  logoUrl: '/src/assets/images/rasta_group_logo.png',
};

function createBlankDraft(existingReceipts: ReceiptRecord[]): ReceiptDraftState {
  return {
    receiptNumber: generateNextReceiptNumber(existingReceipts.map((r) => r.receiptNumber)),
    issueDate: getTodayPersianDate(),
    projectCode: '',
    projectName: '',
    clientName: '',
    recipientName: '',
    recipientRole: '',
    recipientPhone: '',
    recipientNationalId: '',
    deliveryAddress: '',
    driverName: '',
    driverPhone: '',
    driverNationalId: '',
    vehicleType: '',
    plateNumber: '',
    transportCompany: '',
    waybillNumber: '',
    driverDocuments: [],
    columns: DEFAULT_RECEIPT_COLUMNS.map((c) => ({ ...c })),
    rows: [],
    notes: '',
    signedAttachment: null,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('receipt-form');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [company, setCompany] = useState<CompanyProfile>(DEFAULT_COMPANY);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [projects, setProjects] = useState<ProjectRecipient[]>([]);
  const [transports, setTransports] = useState<TransportDriver[]>([]);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);

  const [draft, setDraft] = useState<ReceiptDraftState>(() => createBlankDraft([]));
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string; mimeType?: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchBootstrap();
      setCompany(data.company);
      setItems(data.items);
      setProjects(data.projects);
      setTransports(data.transports);
      setReceipts(data.receipts);
      setDraft((prev) => {
        if (prev.rows.length > 0 || prev.id) return prev;
        return createBlankDraft(data.receipts);
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveCompany = async (updated: CompanyProfile) => {
    const saved = await updateCompanyProfile(updated);
    setCompany(saved);
  };

  // Inventory CRUD
  const handleCreateItem = async (item: Omit<InventoryItem, 'id' | 'updatedAt'>) => {
    const created = await createInventoryItem(item);
    setItems((prev) => [created, ...prev]);
  };
  const handleUpdateItem = async (id: string, item: Partial<InventoryItem>) => {
    const updated = await updateInventoryItem(id, item);
    setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
  };
  const handleDeleteItem = async (id: string) => {
    await deleteInventoryItem(id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  // Projects CRUD
  const handleCreateProject = async (project: Omit<ProjectRecipient, 'id'>) => {
    const created = await createProject(project);
    setProjects((prev) => [created, ...prev]);
  };
  const handleUpdateProject = async (id: string, project: Partial<ProjectRecipient>) => {
    const updated = await updateProject(id, project);
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
  };
  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  // Transports CRUD
  const handleCreateTransport = async (t: Omit<TransportDriver, 'id'>) => {
    const created = await createTransport(t);
    setTransports((prev) => [created, ...prev]);
  };
  const handleUpdateTransport = async (id: string, t: Partial<TransportDriver>) => {
    const updated = await updateTransport(id, t);
    setTransports((prev) => prev.map((tr) => (tr.id === id ? updated : tr)));
  };
  const handleDeleteTransport = async (id: string) => {
    await deleteTransport(id);
    setTransports((prev) => prev.filter((tr) => tr.id !== id));
  };

  // Receipt Save / Update / Signed Doc / Delete
  const handleSaveReceipt = async (deductStock: boolean): Promise<string | undefined> => {
    if (draft.id) {
      const res = await updateReceipt(draft.id, {
        ...draft,
        company,
      });
      setReceipts((prev) => prev.map((r) => (r.id === res.receipt.id ? res.receipt : r)));
      setItems(res.items);
      setTransports(res.transports);
      return res.receipt.id;
    } else {
      const res = await createReceipt({
        ...draft,
        company,
        deductStock,
      });
      setReceipts((prev) => [res.receipt, ...prev]);
      setItems(res.items);
      setTransports(res.transports);
      setDraft((prev) => ({
        ...prev,
        id: res.receipt.id,
        stockDeducted: res.receipt.stockDeducted,
      }));
      return res.receipt.id;
    }
  };

  const handleAttachSignedDoc = async (receiptId: string, attachment: SignedReceiptAttachment | null) => {
    const updated = await updateReceiptSignedDoc(receiptId, attachment);
    setReceipts((prev) => prev.map((r) => (r.id === receiptId ? updated : r)));
    setDraft((prev) =>
      prev.id === receiptId ? { ...prev, signedAttachment: updated.signedAttachment } : prev
    );
  };

  const handleDeleteReceipt = async (receiptId: string) => {
    await deleteReceipt(receiptId);
    setReceipts((prev) => prev.filter((r) => r.id !== receiptId));
    if (draft.id === receiptId) {
      setDraft(createBlankDraft(receipts.filter((r) => r.id !== receiptId)));
    }
  };

  const handleOpenReceiptInForm = (rec: ReceiptRecord) => {
    setDraft({
      id: rec.id,
      receiptNumber: rec.receiptNumber,
      issueDate: rec.issueDate,
      projectId: rec.projectId,
      projectCode: rec.projectCode,
      projectName: rec.projectName,
      clientName: rec.clientName,
      recipientName: rec.recipientName,
      recipientRole: rec.recipientRole,
      recipientPhone: rec.recipientPhone,
      recipientNationalId: rec.recipientNationalId,
      deliveryAddress: rec.deliveryAddress,
      transportId: rec.transportId,
      driverName: rec.driverName,
      driverPhone: rec.driverPhone,
      driverNationalId: rec.driverNationalId,
      vehicleType: rec.vehicleType,
      plateNumber: rec.plateNumber,
      transportCompany: rec.transportCompany,
      waybillNumber: rec.waybillNumber,
      driverDocuments: rec.driverDocuments || [],
      columns: rec.columns?.length ? rec.columns : DEFAULT_RECEIPT_COLUMNS.map((c) => ({ ...c })),
      rows: rec.rows || [],
      notes: rec.notes || '',
      signedAttachment: rec.signedAttachment || null,
      stockDeducted: rec.stockDeducted,
    });
    setActiveTab('receipt-form');
  };

  const handleAddItemToCurrentReceipt = (item: InventoryItem) => {
    setDraft((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        {
          id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          itemId: item.id,
          rowNumber: String(prev.rows.length + 1),
          partCode: item.partCode,
          partName: item.partName,
          tagNumber: item.tagNumber || '',
          description: item.description || '',
          quantity: '1',
          unit: item.unit || 'عدد',
          boxNumber: item.boxNumber || '',
          packingListNumber: item.packingListNumber || '',
        },
      ],
    }));
    setActiveTab('receipt-form');
  };

  const handleSelectProjectForReceipt = (p: ProjectRecipient) => {
    setDraft((prev) => ({
      ...prev,
      projectId: p.id,
      projectCode: p.projectCode,
      projectName: p.projectName,
      clientName: p.clientName,
      recipientName: p.recipientName,
      recipientRole: p.recipientRole,
      recipientPhone: p.recipientPhone,
      recipientNationalId: p.recipientNationalId,
      deliveryAddress: p.deliveryAddress,
    }));
    setActiveTab('receipt-form');
  };

  const handleSelectTransportForReceipt = (t: TransportDriver) => {
    setDraft((prev) => ({
      ...prev,
      transportId: t.id,
      driverName: t.driverName,
      driverPhone: t.driverPhone,
      driverNationalId: t.driverNationalId,
      vehicleType: t.vehicleType,
      plateNumber: t.plateNumber,
      transportCompany: t.transportCompany,
      waybillNumber: t.waybillNumber,
      driverDocuments: [...(t.documents || [])],
    }));
    setActiveTab('receipt-form');
  };

  const handleSaveNewProjectFromDraft = async () => {
    const created = await createProject({
      projectCode: draft.projectCode,
      projectName: draft.projectName,
      clientName: draft.clientName,
      recipientName: draft.recipientName,
      recipientRole: draft.recipientRole,
      recipientPhone: draft.recipientPhone,
      recipientNationalId: draft.recipientNationalId,
      deliveryAddress: draft.deliveryAddress,
      notes: '',
    });
    setProjects((prev) => [created, ...prev]);
    setDraft((prev) => ({ ...prev, projectId: created.id }));
  };

  const handleSaveNewTransportFromDraft = async () => {
    const created = await createTransport({
      driverName: draft.driverName,
      driverPhone: draft.driverPhone,
      driverNationalId: draft.driverNationalId,
      vehicleType: draft.vehicleType,
      plateNumber: draft.plateNumber,
      transportCompany: draft.transportCompany,
      waybillNumber: draft.waybillNumber,
      documents: draft.driverDocuments,
    });
    setTransports((prev) => [created, ...prev]);
    setDraft((prev) => ({ ...prev, transportId: created.id }));
  };

  const navItems: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'receipt-form', label: 'صدور رسید انبار' },
    { id: 'receipts-archive', label: 'بایگانی رسیدها' },
    { id: 'inventory-db', label: 'بانک کالاها' },
    { id: 'projects-db', label: 'پروژه‌ها و تحویل‌گیرنده' },
    { id: 'transport-db', label: 'حمل و مدارک راننده' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('receipt-form')}
            className="text-base font-bold tracking-tight text-[#0F3D66] whitespace-nowrap shrink-0 cursor-pointer"
          >
            سامانه رسید انبار رستا گروه
          </button>

          {/* Zone 2: Concise Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 overflow-x-auto text-sm font-medium">
            {navItems.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#0F3D66] font-semibold text-[#0F3D66]'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setCompanyModalOpen(true)}
              className="rounded-lg bg-[#0F3D66] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0B2E4E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              تنظیمات شرکت
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="flex items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {navItems.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 pb-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                  isActive ? 'border-[#0F3D66] text-[#0F3D66]' : 'border-transparent text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {loading ? (
          <div className="space-y-4">
            <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
            <div className="text-sm font-bold text-red-700">{loadError}</div>
            <button
              type="button"
              onClick={loadData}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              تلاش مجدد
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'receipt-form' && (
              <ReceiptFormView
                draft={draft}
                setDraft={setDraft}
                company={company}
                items={items}
                projects={projects}
                transports={transports}
                onOpenCompanySettings={() => setCompanyModalOpen(true)}
                onNewReceipt={() => setDraft(createBlankDraft(receipts))}
                onSaveReceipt={handleSaveReceipt}
                onAttachSignedDocDirect={handleAttachSignedDoc}
                onSaveNewProjectFromDraft={handleSaveNewProjectFromDraft}
                onSaveNewTransportFromDraft={handleSaveNewTransportFromDraft}
                onPreviewDocument={(doc) => setPreviewDoc(doc)}
              />
            )}

            {activeTab === 'receipts-archive' && (
              <ReceiptsArchiveView
                receipts={receipts}
                onOpenInForm={handleOpenReceiptInForm}
                onAttachSignedDoc={handleAttachSignedDoc}
                onDelete={handleDeleteReceipt}
                onPreviewDocument={(doc) => setPreviewDoc(doc)}
              />
            )}

            {activeTab === 'inventory-db' && (
              <InventoryDbView
                items={items}
                onCreate={handleCreateItem}
                onUpdate={handleUpdateItem}
                onDelete={handleDeleteItem}
                onAddToReceipt={handleAddItemToCurrentReceipt}
              />
            )}

            {activeTab === 'projects-db' && (
              <ProjectsDbView
                projects={projects}
                onCreate={handleCreateProject}
                onUpdate={handleUpdateProject}
                onDelete={handleDeleteProject}
                onSelectForReceipt={handleSelectProjectForReceipt}
              />
            )}

            {activeTab === 'transport-db' && (
              <TransportDbView
                transports={transports}
                onCreate={handleCreateTransport}
                onUpdate={handleUpdateTransport}
                onDelete={handleDeleteTransport}
                onSelectForReceipt={handleSelectTransportForReceipt}
                onPreviewDocument={(doc) => setPreviewDoc(doc)}
              />
            )}
          </>
        )}
      </main>

      <CompanySettingsModal
        open={companyModalOpen}
        company={company}
        onClose={() => setCompanyModalOpen(false)}
        onSave={handleSaveCompany}
      />

      <ImagePreviewModal
        open={Boolean(previewDoc)}
        title={previewDoc?.title || ''}
        url={previewDoc?.url || ''}
        mimeType={previewDoc?.mimeType}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
