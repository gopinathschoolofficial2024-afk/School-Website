import { SCHOOL_LOGO } from '../../config/branding';
import { SAMPLE_SCHOOL_INFO } from './mockContentSample';
import type {
  AdmissionConfig,
  AdmitCardData,
  CertificateRequestRecord,
  MarksheetData,
  StudentFeesData,
  StudentNoticeItem,
  StudentProfileData,
  StudentResultData,
  SubmittedApplication,
} from './types';

/**
 * Single centralized mock configuration for Phase 2 (VITE_API_MODE=mock).
 * No school details, classes, seats, amounts, or sample records are hardcoded inside UI components.
 * When VITE_API_MODE=rest is connected to the Hostinger PHP backend, these values will come from the server.
 */
export const MOCK_ADMISSION_CONFIG: AdmissionConfig = {
  schoolNameEn: 'Gopinath Bordoloi Senior Secondary School',
  schoolNameAs: 'গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল',
  schoolPlaceSuffix: ', PAGLAHAT',
  addressEn: SAMPLE_SCHOOL_INFO.addressEn,
  addressAs: SAMPLE_SCHOOL_INFO.addressAs,
  udiseCode: SAMPLE_SCHOOL_INFO.udiseCode,
  affiliationText: SAMPLE_SCHOOL_INFO.boardAffiliation,
  logoUrl: SCHOOL_LOGO,
  session: SAMPLE_SCHOOL_INFO.session,
  status: 'Open',
  closedMessageEn:
    'Online admissions are currently closed for this session. Please check back later or contact the school office during working hours.',
  closedMessageAs:
    'বৰ্তমান এই শিক্ষাবৰ্ষৰ বাবে অনলাইন নামভৰ্তি বন্ধ আছে। অনুগ্ৰহ কৰি পাছত পুনৰ চাওক অথবা বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।',
  lastDate: '2026-05-31',
  instructions: [
    {
      en: 'Ensure all student particulars match the official Birth Certificate or previous school Transfer Certificate (TC).',
      as: 'ছাত্ৰ-ছাত্ৰীৰ সকলো তথ্য জন্মৰ প্ৰমাণপত্ৰ বা পূৰ্বৰ বিদ্যালয়ৰ বদলি প্ৰমাণপত্ৰ (TC) ৰ সৈতে মিল থকাটো নিশ্চিত কৰক।',
    },
    {
      en: 'Keep a recent passport-size photograph (max 100 KB) and scanned documents (images max 300 KB, PDF max 500 KB) ready before starting.',
      as: 'আবেদন আৰম্ভ কৰাৰ পূৰ্বে পাছপ’ৰ্ট আকাৰৰ ফটো (সৰ্বাধিক ১০০ KB) আৰু নথিপত্ৰ (ছবি ৩০০ KB, PDF ৫০০ KB) সাজু ৰাখক।',
    },
    {
      en: 'Your progress is saved automatically in this browser. Submitting generates an Application No. — save it safely for tracking.',
      as: 'আপোনাৰ আবেদন স্বয়ংক্ৰিয়ভাৱে এই ব্ৰাউজাৰত সংৰক্ষিত হ’ব। দাখিল কৰাৰ পাছত লাভ কৰা আবেদন নম্বৰটো সুৰক্ষিতভাৱে ৰাখক।',
    },
    {
      en: 'Submission of the online form does not guarantee admission. Original documents must be produced at the school office during verification.',
      as: 'অনলাইন আবেদন দাখিল কৰিলেই নামভৰ্তি নিশ্চিত নহয়। সত্যাপনৰ সময়ত মূল নথিপত্ৰসমূহ বিদ্যালয়ৰ কাৰ্যালয়ত দেখুৱাব লাগিব।',
    },
  ],
  classes: [
    {
      id: 'ankur',
      name: 'Ankur',
      nameEn: 'Ankur',
      nameAs: 'অংকুৰ',
      stageEn: 'Pre-Primary',
      stageAs: 'প্ৰাক্-প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 3,
      maxAgeYears: 5,
    },
    {
      id: 'pp',
      name: 'P.P',
      nameEn: 'P.P',
      nameAs: 'পি.পি',
      stageEn: 'Pre-Primary',
      stageAs: 'প্ৰাক্-প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 4,
      maxAgeYears: 6,
    },
    {
      id: 'class-1',
      name: 'One',
      nameEn: 'One',
      nameAs: 'প্ৰথম শ্ৰেণী',
      stageEn: 'Primary',
      stageAs: 'প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 5,
      maxAgeYears: 8,
    },
    {
      id: 'class-2',
      name: 'Two',
      nameEn: 'Two',
      nameAs: 'দ্বিতীয় শ্ৰেণী',
      stageEn: 'Primary',
      stageAs: 'প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 6,
      maxAgeYears: 9,
    },
    {
      id: 'class-3',
      name: 'Three',
      nameEn: 'Three',
      nameAs: 'তৃতীয় শ্ৰেণী',
      stageEn: 'Primary',
      stageAs: 'প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 7,
      maxAgeYears: 10,
    },
    {
      id: 'class-4',
      name: 'Four',
      nameEn: 'Four',
      nameAs: 'চতুৰ্থ শ্ৰেণী',
      stageEn: 'Primary',
      stageAs: 'প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 8,
      maxAgeYears: 11,
    },
    {
      id: 'class-5',
      name: 'Five',
      nameEn: 'Five',
      nameAs: 'পঞ্চম শ্ৰেণী',
      stageEn: 'Upper Primary',
      stageAs: 'উচ্চ প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 9,
      maxAgeYears: 12,
    },
    {
      id: 'class-6',
      name: 'Six',
      nameEn: 'Six',
      nameAs: 'ষষ্ঠ শ্ৰেণী',
      stageEn: 'Upper Primary',
      stageAs: 'উচ্চ প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 10,
      maxAgeYears: 13,
    },
    {
      id: 'class-7',
      name: 'Seven',
      nameEn: 'Seven',
      nameAs: 'সপ্তম শ্ৰেণী',
      stageEn: 'Upper Primary',
      stageAs: 'উচ্চ প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 11,
      maxAgeYears: 14,
    },
    {
      id: 'class-8',
      name: 'Eight',
      nameEn: 'Eight',
      nameAs: 'অষ্টম শ্ৰেণী',
      stageEn: 'Upper Primary',
      stageAs: 'উচ্চ প্ৰাথমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 12,
      maxAgeYears: 15,
    },
    {
      id: 'class-9',
      name: 'Nine',
      nameEn: 'Nine',
      nameAs: 'নৱম শ্ৰেণী',
      stageEn: 'Secondary',
      stageAs: 'মাধ্যমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 13,
      maxAgeYears: 16,
    },
    {
      id: 'class-10',
      name: 'Ten',
      nameEn: 'Ten',
      nameAs: 'দশম শ্ৰেণী',
      stageEn: 'Secondary',
      stageAs: 'মাধ্যমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: false,
      minAgeYears: 14,
      maxAgeYears: 17,
    },
    {
      id: 'hs-1',
      name: 'HS 1st Year',
      nameEn: 'HS 1st Year',
      nameAs: 'উচ্চতৰ মাধ্যমিক ১ম বৰ্ষ',
      stageEn: 'Senior Secondary',
      stageAs: 'উচ্চতৰ মাধ্যমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: true,
      streams: ['Arts', 'Science', 'Commerce'],
      minAgeYears: 15,
      maxAgeYears: 19,
    },
    {
      id: 'hs-2',
      name: 'HS 2nd Year',
      nameEn: 'HS 2nd Year',
      nameAs: 'উচ্চতৰ মাধ্যমিক ২য় বৰ্ষ',
      stageEn: 'Senior Secondary',
      stageAs: 'উচ্চতৰ মাধ্যমিক',
      open: true,
      seatsFull: false,
      status: 'Open',
      requiresStream: true,
      streams: ['Arts', 'Science', 'Commerce'],
      minAgeYears: 16,
      maxAgeYears: 20,
    },
  ],
  requiredDocuments: [
    {
      id: 'birth_cert',
      labelEn: 'Birth Certificate',
      labelAs: 'জন্মৰ প্ৰমাণপত্ৰ',
      required: true,
      acceptTypes: ['image', 'pdf'],
      hintEn: 'Clear scan/photo issued by competent authority',
      hintAs: 'সক্ষম কৰ্তৃপক্ষই প্ৰদান কৰা স্পষ্ট কপি',
    },
    {
      id: 'prev_tc',
      labelEn: 'Previous School Transfer Certificate (TC)',
      labelAs: 'পূৰ্বৰ বিদ্যালয়ৰ বদলি প্ৰমাণপত্ৰ (TC)',
      required: false,
      acceptTypes: ['image', 'pdf'],
      hintEn: 'Required for transfer admissions (Two and above)',
      hintAs: 'দ্বিতীয় শ্ৰেণী আৰু তাৰ ওপৰৰ নামভৰ্তিৰ বাবে প্ৰযোজ্য',
    },
    {
      id: 'prev_marksheet',
      labelEn: 'Previous Class Marksheet / Report Card',
      labelAs: 'পূৰ্বৰ শ্ৰেণীৰ নম্বৰপত্ৰ',
      required: false,
      acceptTypes: ['image', 'pdf'],
      hintEn: 'Mandatory for HS 1st Year / HS 2nd Year',
      hintAs: 'উচ্চতৰ মাধ্যমিক ১ম আৰু ২য় বৰ্ষৰ বাবে বাধ্যতামূলক',
    },
    {
      id: 'student_id',
      labelEn: 'Student / Guardian ID Proof (Aadhaar / Voter ID)',
      labelAs: 'পৰিচয়পত্ৰ (আধাৰ / ভোটাৰ আইডি)',
      required: true,
      acceptTypes: ['image', 'pdf'],
      hintEn: 'Any valid government identity document',
      hintAs: 'বৈধ চৰকাৰী পৰিচয়পত্ৰ',
    },
    {
      id: 'caste_cert',
      labelEn: 'Caste / Category Certificate (if applicable)',
      labelAs: 'জাতিগত প্ৰমাণপত্ৰ (প্ৰযোজ্য হ’লে)',
      required: false,
      acceptTypes: ['image', 'pdf'],
    },
  ],
  districtSuggestions: [
    'Dhubri',
    'South Salmara-Mankachar',
    'Kokrajhar',
    'Goalpara',
    'Bongaigaon',
    'Chirang',
    'Barpeta',
    'Bajali',
    'Nalbari',
    'Kamrup',
    'Kamrup Metropolitan',
    'Baksa',
    'Tamulpur',
    'Darrang',
    'Udalguri',
    'Sonitpur',
    'Biswanath',
    'Nagaon',
    'Morigaon',
    'Hojai',
    'Golaghat',
    'Jorhat',
    'Majuli',
    'Sivasagar',
    'Charaideo',
    'Dibrugarh',
    'Tinsukia',
    'Lakhimpur',
    'Dhemaji',
    'Karbi Anglong',
    'West Karbi Anglong',
    'Dima Hasao',
    'Cachar',
    'Hailakandi',
    'Sribhumi',
    'Cooch Behar',
    'Alipurduar',
  ],
  helpline: {
    email: 'gopinathschoolofficial2024@gmail.com',
    phones: ['+91 60000 00000'],
    timingsEn: 'Monday – Saturday, 9:00 AM to 3:00 PM (School hours only)',
    timingsAs: 'সোমবাৰ – শনিবাৰ, পুৱা ৯:০০ বজাৰ পৰা আবেলি ৩:০০ বজালৈ',
  },
  fileLimits: {
    photoMaxBytes: 100 * 1024, // 100 KB
    imageMaxBytes: 300 * 1024, // 300 KB
    pdfMaxBytes: 500 * 1024, // 500 KB
  },
};

export interface MockStudentAccount {
  admissionNo: string;
  defaultPassword: string;
  profile: StudentProfileData;
  fees: StudentFeesData;
  admitCard: AdmitCardData;
  result: StudentResultData;
  marksheet: MarksheetData;
  notices: StudentNoticeItem[];
}

/**
 * Sample mock student account used ONLY when VITE_API_MODE=mock so the dashboard UI can be tested.
 */
export const MOCK_SAMPLE_STUDENT: MockStudentAccount = {
  admissionNo: 'DEMO-2026-001',
  defaultPassword: 'Student@2026',
  profile: {
    admissionNo: 'DEMO-2026-001',
    studentName: 'Sample Student (Demo)',
    className: 'Class IX',
    section: 'A',
    rollNo: '12',
    session: '2026-27',
    dob: '2012-04-15',
    gender: 'Male',
    bloodGroup: 'O+',
    category: 'General',
    fatherName: 'Guardian Name (Demo)',
    motherName: 'Mother Name (Demo)',
    guardianMobile: '9876543210',
    email: 'demo.student@example.invalid',
    address: 'Paglahat, Dhubri, Assam - 783332',
    photoUrl: SCHOOL_LOGO,
  },
  fees: {
    published: true,
    currency: 'INR',
    totalDue: 0,
    totalPaid: 0,
    paymentNoteEn:
      'Pay at the school office counter or submit your UPI reference number below after school fee amounts are published.',
    paymentNoteAs:
      'বিদ্যালয়ৰ কাৰ্যালয়ত মাচুল জমা দিয়ক অথবা বিদ্যালয়ে মাচুল প্ৰকাশ কৰাৰ পাছত তলত UPI ৰেফাৰেন্স নম্বৰ দাখিল কৰক।',
    items: [],
  },
  admitCard: {
    published: false,
  },
  result: {
    published: false,
  },
  marksheet: {
    published: false,
  },
  notices: [
    {
      id: 'notice-demo-1',
      titleEn: 'Welcome to the Student Portal Shell (Mock Mode)',
      titleAs: 'ছাত্ৰ পৰ্টেললৈ স্বাগতম (মক ম’ড)',
      bodyEn:
        'Live fee dues, admit cards, exam results, and printable marksheets will appear automatically once the school publishes them.',
      bodyAs:
        'বিদ্যালয়ে প্ৰকাশ কৰাৰ পাছত মাচুল, প্ৰৱেশ-পত্ৰ, ফলাফল আৰু নম্বৰপত্ৰ ইয়াত স্বয়ংক্ৰিয়ভাৱে উপলব্ধ হ’ব।',
      date: '2026-04-01',
      category: 'General',
    },
  ],
};

/**
 * Sample pre-seeded applications in mock mode? Kept empty by default;
 * developers/testers create real applications via /admission/apply.
 */
export const MOCK_INITIAL_APPLICATIONS: SubmittedApplication[] = [];

/**
 * SAMPLE / MOCK DATA ONLY (VITE_API_MODE=mock).
 * Pre-seeded certificate requests for MOCK_SAMPLE_STUDENT so status badges,
 * reject reason, issued certificate number, and conditional PDF download can be tested.
 * None start as 'Pending' so testers can apply for all 4 types immediately.
 */
export const SAMPLE_CERTIFICATE_REQUESTS: CertificateRequestRecord[] = [
  {
    id: 'sample-cert-bon-1',
    requestNo: 'CERT-2026-0001',
    admissionNo: 'DEMO-2026-001',
    type: 'Bonafide',
    purpose: 'Scholarship application verification (Sample)',
    copies: 1,
    requestedAt: '2026-03-10T05:30:00.000Z',
    updatedAt: '2026-03-14T08:00:00.000Z',
    status: 'Issued',
    certificateNo: 'BON-2026-014',
    downloadAllowed: true,
    officeMessage: 'Collect from school office',
    isSample: true,
  },
  {
    id: 'sample-cert-char-2',
    requestNo: 'CERT-2026-0002',
    admissionNo: 'DEMO-2026-001',
    type: 'Character',
    purpose: 'District youth sports competition registration (Sample)',
    copies: 1,
    requestedAt: '2026-03-22T06:15:00.000Z',
    updatedAt: '2026-03-25T09:10:00.000Z',
    status: 'Approved',
    downloadAllowed: false,
    officeMessage: 'Collect from school office',
    isSample: true,
  },
  {
    id: 'sample-cert-id-3',
    requestNo: 'CERT-2026-0003',
    admissionNo: 'DEMO-2026-001',
    type: 'ID Card duplicate',
    purpose: 'Misplaced previous school ID card (Sample)',
    copies: 1,
    requestedAt: '2026-02-18T04:45:00.000Z',
    updatedAt: '2026-02-20T07:20:00.000Z',
    status: 'Rejected',
    rejectReason: 'Please submit one recent passport-size photograph at the school office before re-applying.',
    downloadAllowed: false,
    officeMessage: 'Collect from school office',
    isSample: true,
  },
];

function relativeIsoDate(offsetDays: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

/**
 * SAMPLE / MOCK STUDENT ISSUED BOOKS (VITE_API_MODE=mock).
 * Includes 1 overdue book, 1 due soon, and 1 upcoming so all status badges can be tested.
 */
export const SAMPLE_STUDENT_ISSUED_BOOKS = [
  {
    id: 'iss-demo-1',
    admissionNo: 'DEMO-2026-001',
    bookTitle: 'Concepts of Physics Vol. 2 (Sample)',
    author: 'H. C. Verma',
    accessionNo: 'LIB-1042',
    issueDate: relativeIsoDate(-18),
    dueDate: relativeIsoDate(-4), // 4 days overdue
    isSample: true,
  },
  {
    id: 'iss-demo-2',
    admissionNo: 'DEMO-2026-001',
    bookTitle: 'Burhi Aair Sadhu (Sample)',
    author: 'Lakshminath Bezbaroa',
    accessionNo: 'LIB-2085',
    issueDate: relativeIsoDate(-11),
    dueDate: relativeIsoDate(3), // 3 days left
    isSample: true,
  },
  {
    id: 'iss-demo-3',
    admissionNo: 'DEMO-2026-001',
    bookTitle: 'Wings of Fire — Autobiography (Sample)',
    author: 'A. P. J. Abdul Kalam',
    accessionNo: 'LIB-3119',
    issueDate: relativeIsoDate(-3),
    dueDate: relativeIsoDate(11), // 11 days left
    isSample: true,
  },
];

/**
 * SAMPLE / MOCK STUDENT LIBRARY FINES (VITE_API_MODE=mock).
 */
export const SAMPLE_STUDENT_LIBRARY_FINES = {
  currency: 'INR',
  pendingAmount: 20,
  noteEn: 'Pay at school office',
  noteAs: 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক',
  items: [
    {
      id: 'fine-demo-1',
      bookTitle: 'Concepts of Physics Vol. 2 (Sample)',
      reason: 'Late return (overdue sample fine)',
      overdueDays: 4,
      amount: 20,
      status: 'Pending' as const,
      isSample: true,
    },
  ],
  isSample: true,
};

/**
 * SAMPLE / MOCK STUDENT TRANSPORT ASSIGNMENT (VITE_API_MODE=mock).
 * Clear localStorage key `gbss_transport_mock_student_v1` to `[]` to test "Transport not assigned".
 */
export const SAMPLE_STUDENT_TRANSPORT = [
  {
    admissionNo: 'DEMO-2026-001',
    routeNo: 'R-01',
    routeName: 'Paglahat – Golakganj Corridor (Sample)',
    stopName: 'Golakganj Bazar',
    pickupTime: '07:35 AM',
    dropTime: '02:55 PM',
    vehicleNumber: 'AS-17-SC-0101 (Sample)',
    status: 'Active' as const,
    feeDueAmount: 0,
    feeCurrency: 'INR',
    feeNoteEn: 'Pay at school office',
    feeNoteAs: 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক',
    isSample: true,
  },
];

/**
 * SAMPLE / MOCK STUDENT HOSTEL ASSIGNMENT (VITE_API_MODE=mock).
 * Clear localStorage key `gbss_hostel_mock_student_v1` to `[]` to test "Hostel not assigned".
 */
export const SAMPLE_STUDENT_HOSTEL = [
  {
    admissionNo: 'DEMO-2026-001',
    building: 'Boys Hostel Wing — Block A (Sample)',
    roomNo: 'A-204',
    bedNo: 'Bed 02',
    fromDate: '2026-04-06',
    status: 'Active' as const,
    feeDueAmount: 0,
    feeCurrency: 'INR',
    feeNoteEn: 'Pay at school office',
    feeNoteAs: 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক',
    leaves: [
      {
        id: 'hlv-demo-1',
        fromDate: relativeIsoDate(-20),
        toDate: relativeIsoDate(-18),
        reason: 'Family function (Guardian approved — Sample)',
        status: 'Approved' as const,
        appliedOn: relativeIsoDate(-23),
        remark: 'Returned on time',
      },
      {
        id: 'hlv-demo-2',
        fromDate: relativeIsoDate(6),
        toDate: relativeIsoDate(8),
        reason: 'Weekend home visit (Sample)',
        status: 'Pending' as const,
        appliedOn: relativeIsoDate(-1),
        remark: 'Awaiting office verification',
      },
    ],
    isSample: true,
  },
];




