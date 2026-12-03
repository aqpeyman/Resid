import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'db.json');

interface DatabaseShape {
  company: Record<string, unknown>;
  items: Array<Record<string, any>>;
  projects: Array<Record<string, any>>;
  transports: Array<Record<string, any>>;
  receipts: Array<Record<string, any>>;
}

function ensureStorageDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createInitialSeed(): DatabaseShape {
  const now = new Date().toISOString();
  return {
    company: {
      name: 'شرکت توسعه و تولید شیرهای صنعتی رستا گروه',
      economicCode: '411118954321',
      nationalId: '10102159777',
      phone: '021-88865031',
      address: 'تهران، خیابان مطهری، خیابان شهید سلیمان خاطر، پلاک ۹۵ (کارخانه: شهرک صنعتی هشتگرد، فاز ۳، خیابان ۲۰، پلاک ۸)',
      warehouseName: 'انبار مرکزی رستا گروه',
      storekeeperName: 'مهندس رضا کریمی',
      logoUrl: '/src/assets/images/rasta_group_logo.png',
    },
    items: [
      {
        id: 'item-1',
        partCode: 'GV-DN100-PN40',
        partName: 'شیر کشویی فلنج‌دار ۴ اینچ کلاس ۳۰۰',
        tagNumber: 'TAG-VAL-1042',
        description: 'بدنه فولادی A216 WCB با تریم استنلس استیل 316، تست هیدرواستاتیک شده',
        quantity: 14,
        unit: 'دستگاه',
        boxNumber: 'BOX-101',
        packingListNumber: 'PL-2026-088',
        location: 'ردیف A · قفسه 02',
        category: 'تجهیزات پایپینگ',
        updatedAt: now,
      },
      {
        id: 'item-2',
        partCode: 'EM-SIE-15KW',
        partName: 'الکتروموتور سه فاز زیمنس ۱۵ کیلووات',
        tagNumber: 'TAG-MTR-2091',
        description: '۱۴۵۰ دور بر دقیقه، فریم 160L، IP55، کلاس عایقی F',
        quantity: 6,
        unit: 'دستگاه',
        boxNumber: 'BOX-104',
        packingListNumber: 'PL-2026-088',
        location: 'ردیف B · پالت 05',
        category: 'ماشین‌آلات دوار',
        updatedAt: now,
      },
      {
        id: 'item-3',
        partCode: 'PT-ROS-3051',
        partName: 'ترانسمیتر فشار هوشمند رزمونت 3051S',
        tagNumber: 'TAG-INS-4410',
        description: 'رنج 0 تا 40 بار، خروجی 4-20mA HART، ضد انفجار Ex ia',
        quantity: 22,
        unit: 'عدد',
        boxNumber: 'BOX-207',
        packingListNumber: 'PL-2026-091',
        location: 'قفسه ابزار دقیق · C1',
        category: 'ابزار دقیق',
        updatedAt: now,
      },
      {
        id: 'item-4',
        partCode: 'CBL-NYY-4X25',
        partName: 'کابل قدرت زرهی NYY 4×25 میلی‌متر مربع',
        tagNumber: 'TAG-ELC-7703',
        description: 'قرقره ۵۰۰ متری استاندارد VDE با غلاف PVC مقاوم در برابر UV',
        quantity: 1200,
        unit: 'متر',
        boxNumber: 'DRUM-09',
        packingListNumber: 'PL-2026-094',
        location: 'محوطه باز · بخش قرقره',
        category: 'برق و کابل',
        updatedAt: now,
      },
      {
        id: 'item-5',
        partCode: 'BRG-SKF-6312',
        partName: 'بلبرینگ شیار عمیق SKF 6312-2RS1',
        tagNumber: 'TAG-MEC-3308',
        description: 'دارای کاسه‌نمد دوطرفه لاستیکی، ساخت سوئد، پک اورجینال',
        quantity: 48,
        unit: 'عدد',
        boxNumber: 'BOX-019',
        packingListNumber: 'PL-2026-091',
        location: 'ردیف D · کشو 14',
        category: 'قطعات مکانیکی',
        updatedAt: now,
      },
      {
        id: 'item-6',
        partCode: 'JB-EX-ATEX8',
        partName: 'جعبه تقسیم ضد انفجار آلومینیومی ۸ ترمیناله',
        tagNumber: 'TAG-ELC-5520',
        description: 'گواهی ATEX Zone 1/2، دارای ۲ گلند PG21 برنجی نیکل‌اندود',
        quantity: 30,
        unit: 'عدد',
        boxNumber: 'BOX-112',
        packingListNumber: 'PL-2026-097',
        location: 'ردیف C · قفسه 06',
        category: 'تجهیزات برقی',
        updatedAt: now,
      },
      {
        id: 'item-7',
        partCode: 'FLG-WN-6-300',
        partName: 'فلنج گلودار جوشی ۶ اینچ کلاس ۳۰۰',
        tagNumber: 'TAG-PIP-6102',
        description: 'جنس ASTM A105، سطح آب‌بندی Raised Face مطابق ASME B16.5',
        quantity: 36,
        unit: 'عدد',
        boxNumber: 'PAL-04',
        packingListNumber: 'PL-2026-099',
        location: 'ردیف A · پالت 08',
        category: 'تجهیزات پایپینگ',
        updatedAt: now,
      },
      {
        id: 'item-8',
        partCode: 'RLY-ABB-SPAJ',
        partName: 'رله حفاظتی جریان زیاد و اتصال زمین',
        tagNumber: 'TAG-ELC-9015',
        description: 'تغذیه کمکی 110-240V AC/DC، با پورت ارتباطی Modbus RS485',
        quantity: 9,
        unit: 'دستگاه',
        boxNumber: 'BOX-303',
        packingListNumber: 'PL-2026-102',
        location: 'قفسه تابلو برق · E2',
        category: 'اتوماسیون و کنترل',
        updatedAt: now,
      },
    ],
    projects: [
      {
        id: 'proj-1',
        projectCode: 'PRJ-PG-14',
        projectName: 'پروژه توسعه تاسیسات فاز ۱۴ عسلویه',
        clientName: 'مجتمع پتروپالایش خلیج فارس',
        recipientName: 'مهندس امیرحسین محمدی',
        recipientRole: 'سرپرست انبار سایت و کنترل پروژه',
        recipientPhone: '09123456789',
        recipientNationalId: '0074521893',
        deliveryAddress: 'بوشهر، عسلویه، سایت ۲ پارس جنوبی، انبار کارگاهی پیمانکار',
        notes: 'تحویل فقط با هماهنگی سرپرست سایت انجام شود.',
      },
      {
        id: 'proj-2',
        projectCode: 'PRJ-PP-208',
        projectName: 'نیروگاه سیکل ترکیبی شرق اصفهان',
        clientName: 'شرکت توسعه نیروگاه‌های حرارتی',
        recipientName: 'حسین طاهری',
        recipientRole: 'مسئول تحویل کالا و لجستیک',
        recipientPhone: '09132094451',
        recipientNationalId: '1289403211',
        deliveryAddress: 'اصفهان، جاده نائین، کیلومتر ۲۵، سایت نیروگاه سیکل ترکیبی',
        notes: 'ارائه پکینگ لیست در گیت ورودی الزامی است.',
      },
      {
        id: 'proj-3',
        projectCode: 'PRJ-WL-312',
        projectName: 'خط انتقال و ایستگاه پمپاژ آب خوزستان',
        clientName: 'سازمان آب و برق منطقه‌ای',
        recipientName: 'مهندس سارا نادری',
        recipientRole: 'مدیر تدارکات پروژه',
        recipientPhone: '09163018874',
        recipientNationalId: '1754829014',
        deliveryAddress: 'اهواز، شهرک صنعتی شماره ۲، کارگاه مرکزی خط انتقال',
        notes: '',
      },
    ],
    transports: [
      {
        id: 'tr-1',
        driverName: 'علی‌رضا صادقی',
        driverPhone: '09125589012',
        driverNationalId: '0491284512',
        vehicleType: 'کامیونت ایسوزو ۶ تن مسقف',
        plateNumber: 'ایران ۱۱ - ۴۵۲ ع ۸۸',
        transportCompany: 'باربری سریع ترابر تهران',
        waybillNumber: 'WB-1405-7741',
        documents: [],
      },
      {
        id: 'tr-2',
        driverName: 'محمود جعفری',
        driverPhone: '09173201145',
        driverNationalId: '2291845091',
        vehicleType: 'تریلی کفی ۱۸ چرخ اسکانیا',
        plateNumber: 'ایران ۴۳ - ۷۱۸ ص ۲۴',
        transportCompany: 'حمل و نقل سنگین جنوب',
        waybillNumber: 'WB-1405-7812',
        documents: [],
      },
      {
        id: 'tr-3',
        driverName: 'بهرام قاسمی',
        driverPhone: '09127803329',
        driverNationalId: '0061294817',
        vehicleType: 'وانت نیسان کمپرسی',
        plateNumber: 'ایران ۶۸ - ۲۱۹ ب ۵۵',
        transportCompany: 'حمل مستقیم شرکتی',
        waybillNumber: 'WB-1405-7904',
        documents: [],
      },
    ],
    receipts: [
      {
        id: 'rec-seed-1',
        receiptNumber: 'WR-1405-0001',
        issueDate: '1405/09/08',
        company: {
          name: 'شرکت مهندسی و لجستیک پارس‌تجهیز',
          economicCode: '411398274512',
          nationalId: '10103482910',
          phone: '021-88451290',
          address: 'تهران، کیلومتر ۱۴ جاده مخصوص کرج، انبار مرکزی پارس‌تجهیز، سوله B3',
          warehouseName: 'انبار مرکزی تجهیزات صنعتی و برقی',
          storekeeperName: 'مهندس رضا کریمی',
          logoUrl: '/src/assets/images/company_logo_seal_1796227657670.jpg',
        },
        projectId: 'proj-1',
        projectCode: 'PRJ-PG-14',
        projectName: 'پروژه توسعه تاسیسات فاز ۱۴ عسلویه',
        clientName: 'مجتمع پتروپالایش خلیج فارس',
        recipientName: 'مهندس امیرحسین محمدی',
        recipientRole: 'سرپرست انبار سایت و کنترل پروژه',
        recipientPhone: '09123456789',
        recipientNationalId: '0074521893',
        deliveryAddress: 'بوشهر، عسلویه، سایت ۲ پارس جنوبی، انبار کارگاهی پیمانکار',
        transportId: 'tr-2',
        driverName: 'محمود جعفری',
        driverPhone: '09173201145',
        driverNationalId: '2291845091',
        vehicleType: 'تریلی کفی ۱۸ چرخ اسکانیا',
        plateNumber: 'ایران ۴۳ - ۷۱۸ ص ۲۴',
        transportCompany: 'حمل و نقل سنگین جنوب',
        waybillNumber: 'WB-1405-7812',
        driverDocuments: [],
        columns: [
          { id: 'col-row', key: 'rowNumber', label: 'ردیف', visible: true, isSystem: true, align: 'center' },
          { id: 'col-part-code', key: 'partCode', label: 'پارت کد', visible: true, isSystem: true, align: 'left' },
          { id: 'col-part-name', key: 'partName', label: 'پارت نیم', visible: true, isSystem: true, align: 'right' },
          { id: 'col-tag', key: 'tagNumber', label: 'تگ نامبر', visible: false, isSystem: false, align: 'left' },
          { id: 'col-desc', key: 'description', label: 'توضیحات', visible: true, isSystem: false, align: 'right' },
          { id: 'col-qty', key: 'quantity', label: 'تعداد', visible: true, isSystem: false, align: 'center' },
          { id: 'col-unit', key: 'unit', label: 'واحد', visible: false, isSystem: false, align: 'center' },
          { id: 'col-box', key: 'boxNumber', label: 'شماره جعبه', visible: true, isSystem: false, align: 'center' },
          { id: 'col-packing', key: 'packingListNumber', label: 'شماره پکینگ لیست', visible: true, isSystem: false, align: 'center' },
        ],
        rows: [
          {
            id: 'r1',
            itemId: 'item-1',
            rowNumber: '1',
            partCode: 'GV-DN100-PN40',
            partName: 'شیر کشویی فلنج‌دار ۴ اینچ کلاس ۳۰۰',
            tagNumber: 'TAG-VAL-1042',
            description: 'بدنه فولادی A216 WCB با تریم استنلس استیل 316',
            quantity: '4',
            unit: 'دستگاه',
            boxNumber: 'BOX-101',
            packingListNumber: 'PL-2026-088',
          },
          {
            id: 'r2',
            itemId: 'item-3',
            rowNumber: '2',
            partCode: 'PT-ROS-3051',
            partName: 'ترانسمیتر فشار هوشمند رزمونت 3051S',
            tagNumber: 'TAG-INS-4410',
            description: 'رنج 0 تا 40 بار، خروجی 4-20mA HART',
            quantity: '6',
            unit: 'عدد',
            boxNumber: 'BOX-207',
            packingListNumber: 'PL-2026-091',
          },
        ],
        notes: 'اقلام پس از کنترل سلامت فیزیکی و تطابق با پکینگ لیست تحویل راننده گردید.',
        signedAttachment: null,
        status: 'pending_signature',
        stockDeducted: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

function readDb(): DatabaseShape {
  ensureStorageDirs();
  if (!fs.existsSync(DB_PATH)) {
    const seed = createInitialSeed();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw) as DatabaseShape;
}

function writeDb(db: DatabaseShape) {
  ensureStorageDirs();
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

async function startServer() {
  ensureStorageDirs();
  readDb();

  const app = express();
  app.use(express.json({ limit: '25mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/bootstrap', (_req, res) => {
    const db = readDb();
    res.json(db);
  });

  app.put('/api/company', (req, res) => {
    const db = readDb();
    db.company = { ...db.company, ...req.body };
    writeDb(db);
    res.json(db.company);
  });

  app.post('/api/upload', (req, res) => {
    try {
      const { filename, dataUrl } = req.body as { filename?: string; dataUrl?: string };
      if (!dataUrl || typeof dataUrl !== 'string') {
        return res.status(400).json({ error: 'فایل نامعتبر است' });
      }
      const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ error: 'فرمت فایل پشتیبانی نمی‌شود' });
      }
      const mimeType = match[1];
      const base64Body = match[2];

      const allowedMimes: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/gif': '.gif',
        'application/pdf': '.pdf',
      };
      const ext = allowedMimes[mimeType];
      if (!ext) {
        return res.status(400).json({ error: 'فقط تصاویر (JPG, PNG, WEBP) یا PDF مجاز است' });
      }

      const buffer = Buffer.from(base64Body, 'base64');
      if (buffer.length > 15 * 1024 * 1024) {
        return res.status(413).json({ error: 'حجم فایل نباید بیشتر از ۱۵ مگابایت باشد' });
      }

      const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
      const targetPath = path.join(UPLOADS_DIR, uniqueName);
      fs.writeFileSync(targetPath, buffer);

      res.json({
        url: `/uploads/${uniqueName}`,
        mimeType,
        fileName: filename || uniqueName,
      });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'خطا در ذخیره‌سازی فایل' });
    }
  });

  // Inventory items CRUD
  app.post('/api/items', (req, res) => {
    const db = readDb();
    const item = {
      ...req.body,
      id: req.body.id || `item-${crypto.randomUUID().slice(0, 8)}`,
      quantity: Number(req.body.quantity) || 0,
      updatedAt: new Date().toISOString(),
    };
    db.items.unshift(item);
    writeDb(db);
    res.status(201).json(item);
  });

  app.put('/api/items/:id', (req, res) => {
    const db = readDb();
    const idx = db.items.findIndex((i) => i.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'کالا یافت نشد' });
    db.items[idx] = {
      ...db.items[idx],
      ...req.body,
      id: req.params.id,
      quantity: Number(req.body.quantity ?? db.items[idx].quantity) || 0,
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    res.json(db.items[idx]);
  });

  app.delete('/api/items/:id', (req, res) => {
    const db = readDb();
    db.items = db.items.filter((i) => i.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  // Projects CRUD
  app.post('/api/projects', (req, res) => {
    const db = readDb();
    const project = {
      ...req.body,
      id: req.body.id || `proj-${crypto.randomUUID().slice(0, 8)}`,
    };
    db.projects.unshift(project);
    writeDb(db);
    res.status(201).json(project);
  });

  app.put('/api/projects/:id', (req, res) => {
    const db = readDb();
    const idx = db.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'پروژه یافت نشد' });
    db.projects[idx] = { ...db.projects[idx], ...req.body, id: req.params.id };
    writeDb(db);
    res.json(db.projects[idx]);
  });

  app.delete('/api/projects/:id', (req, res) => {
    const db = readDb();
    db.projects = db.projects.filter((p) => p.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  // Transport / Drivers CRUD
  app.post('/api/transports', (req, res) => {
    const db = readDb();
    const transport = {
      ...req.body,
      id: req.body.id || `tr-${crypto.randomUUID().slice(0, 8)}`,
      documents: Array.isArray(req.body.documents) ? req.body.documents : [],
    };
    db.transports.unshift(transport);
    writeDb(db);
    res.status(201).json(transport);
  });

  app.put('/api/transports/:id', (req, res) => {
    const db = readDb();
    const idx = db.transports.findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'مشخصات حمل یافت نشد' });
    db.transports[idx] = {
      ...db.transports[idx],
      ...req.body,
      id: req.params.id,
      documents: Array.isArray(req.body.documents)
        ? req.body.documents
        : db.transports[idx].documents || [],
    };
    writeDb(db);
    res.json(db.transports[idx]);
  });

  app.delete('/api/transports/:id', (req, res) => {
    const db = readDb();
    db.transports = db.transports.filter((t) => t.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  // Receipts CRUD
  app.post('/api/receipts', (req, res) => {
    const db = readDb();
    const { deductStock, ...receiptBody } = req.body;
    const now = new Date().toISOString();

    const newReceipt = {
      ...receiptBody,
      id: receiptBody.id || `rec-${crypto.randomUUID().slice(0, 8)}`,
      status: receiptBody.signedAttachment ? 'signed' : 'pending_signature',
      stockDeducted: Boolean(deductStock),
      createdAt: now,
      updatedAt: now,
    };

    if (deductStock && Array.isArray(newReceipt.rows)) {
      for (const row of newReceipt.rows) {
        if (row.itemId) {
          const item = db.items.find((i) => i.id === row.itemId);
          if (item) {
            const qty = parseFloat(String(row.quantity || '0').replace(/,/g, ''));
            if (!Number.isNaN(qty) && qty > 0) {
              item.quantity = Math.max(0, Number(item.quantity) - qty);
              item.updatedAt = now;
            }
          }
        }
      }
    }

    // Also sync driver documents back to transport DB if transportId is linked
    if (newReceipt.transportId && Array.isArray(newReceipt.driverDocuments)) {
      const tr = db.transports.find((t) => t.id === newReceipt.transportId);
      if (tr) {
        tr.documents = newReceipt.driverDocuments;
      }
    }

    db.receipts.unshift(newReceipt);
    writeDb(db);
    res.status(201).json({ receipt: newReceipt, items: db.items, transports: db.transports });
  });

  app.put('/api/receipts/:id', (req, res) => {
    const db = readDb();
    const idx = db.receipts.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'رسید یافت نشد' });

    const { deductStock: _ignored, ...receiptBody } = req.body;
    const now = new Date().toISOString();
    const updated = {
      ...db.receipts[idx],
      ...receiptBody,
      id: req.params.id,
      status: receiptBody.signedAttachment ? 'signed' : 'pending_signature',
      updatedAt: now,
    };

    if (updated.transportId && Array.isArray(updated.driverDocuments)) {
      const tr = db.transports.find((t) => t.id === updated.transportId);
      if (tr) {
        tr.documents = updated.driverDocuments;
      }
    }

    db.receipts[idx] = updated;
    writeDb(db);
    res.json({ receipt: updated, items: db.items, transports: db.transports });
  });

  app.patch('/api/receipts/:id/signed-doc', (req, res) => {
    const db = readDb();
    const idx = db.receipts.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'رسید یافت نشد' });

    const { signedAttachment } = req.body;
    db.receipts[idx] = {
      ...db.receipts[idx],
      signedAttachment: signedAttachment ?? null,
      status: signedAttachment ? 'signed' : 'pending_signature',
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    res.json(db.receipts[idx]);
  });

  app.delete('/api/receipts/:id', (req, res) => {
    const db = readDb();
    db.receipts = db.receipts.filter((r) => r.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Warehouse Receipt Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
