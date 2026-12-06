import { SCHOOL_LOGO } from '../../config/branding';
import type {
  CalendarEventRecord,
  DownloadFileRecord,
  ExamRoutineRecord,
  FacultyCardRecord,
  GalleryAlbumDetail,
  HolidayRecord,
  PublicNoticeRecord,
  SchoolInfoRecord,
  SliderImageRecord,
} from './contentApi';

/**
 * ============================================================================
 * SAMPLE MOCK CONTENT DATA (PHASE 3 — VITE_API_MODE=mock ONLY)
 * ============================================================================
 * Clearly marked sample records used solely to preview the UI when no REST
 * backend is connected. Replace with live PHP API responses on Hostinger.
 * Never hardcode school names, staff details, or amounts inside React pages.
 */

function makeSampleBannerSvg(
  label: string,
  subtitle: string,
  bgStart: string,
  bgEnd: string,
  accent: string
): string {
  const safeLabel = label.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const safeSub = subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 720" width="1600" height="720">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgStart}"/>
        <stop offset="100%" stop-color="${bgEnd}"/>
      </linearGradient>
      <pattern id="p" width="48" height="48" patternUnits="userSpaceOnUse">
        <path d="M24 0L48 24L24 48L0 24Z" fill="none" stroke="${accent}" stroke-opacity="0.12" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="1600" height="720" fill="url(#g)"/>
    <rect width="1600" height="720" fill="url(#p)"/>
    <rect x="64" y="64" width="1472" height="592" rx="20" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/>
    <rect x="660" y="210" width="280" height="36" rx="6" fill="${accent}" fill-opacity="0.2" stroke="${accent}" stroke-width="1.2"/>
    <text x="800" y="234" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="${accent}" text-anchor="middle" letter-spacing="2">SAMPLE PLACEHOLDER</text>
    <text x="800" y="340" font-family="Georgia,serif" font-size="54" font-weight="700" fill="#FFFFFF" text-anchor="middle">${safeLabel}</text>
    <text x="800" y="405" font-family="system-ui,sans-serif" font-size="25" fill="#E2E8F0" text-anchor="middle">${safeSub}</text>
    <line x1="680" y1="455" x2="920" y2="455" stroke="${accent}" stroke-width="3"/>
    <text x="800" y="505" font-family="system-ui,sans-serif" font-size="18" fill="#CBD5E1" text-anchor="middle">Upload official school photography via Admin CMS</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function makeSampleAvatarSvg(initials: string, bg: string): string {
  const safe = initials.slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280" width="240" height="280">
    <rect width="240" height="280" fill="${bg}"/>
    <circle cx="120" cy="108" r="46" fill="#FFFFFF" fill-opacity="0.18"/>
    <path d="M44 252c10-48 44-76 76-76s66 28 76 76" fill="#FFFFFF" fill-opacity="0.18"/>
    <text x="120" y="122" font-family="Georgia,serif" font-size="38" font-weight="700" fill="#F6DF92" text-anchor="middle">${safe}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function daysAgoIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export const SAMPLE_SCHOOL_INFO: SchoolInfoRecord = {
  isSample: true,
  schoolNameEn: 'Gopinath Bordoloi Sr. Sec. School, Paglahat',
  schoolNameAs: 'গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাট',
  taglineEn: 'Govt. Recognized Private Sr. Sec. School',
  taglineAs: 'চৰকাৰ অনুমোদিত বেচৰকাৰী ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল',
  addressEn: 'Bahakati, Paglahat, Dhubri (Assam) 783332',
  addressAs: 'বাহাকাটি, পাগলাহাট, ধুবুৰী (অসম) ৭৮৩৩৩২',
  udiseCode: '18020112202',
  boardAffiliation: 'ASSEB (SEBA & AHSEC)',
  establishedYear: 'Sample — To be updated by school',
  session: '2026-27',
  logoUrl: SCHOOL_LOGO,
  phones: ['+91 60000 00000'],
  email: 'gopinathschoolofficial2024@gmail.com',
  officeHoursEn: 'Monday – Saturday, 9:00 AM to 3:00 PM',
  officeHoursAs: 'সোমবাৰ – শনিবাৰ, পুৱা ৯:০০ বজাৰ পৰা আবেলি ৩:০০ বজালৈ',
  mapLink: 'https://maps.google.com/?q=Paglahat,Dhubri,Assam,783332',
  about: {
    overview:
      '[Sample] Welcome to the institution serving learners from Pre-Primary (Ankur) through Senior Secondary (H.S. Arts, Science & Commerce) in Dhubri district, Assam. Official school history and profile will appear here once entered by the administration.',
    history:
      '[Sample] Established with the vision of accessible, disciplined, and value-driven education for rural and semi-urban families around Paglahat and neighbouring areas.',
    vision:
      '[Sample] To nurture confident, ethical, and curious learners prepared for higher studies and responsible citizenship.',
    mission:
      '[Sample] To provide structured academic mentoring, bilingual fluency, safe classrooms, and holistic co-curricular exposure.',
  },
  principal: {
    name: 'Principal (Sample — Update in Admin)',
    qualification: 'M.A., B.Ed. (Sample)',
    photoUrl: makeSampleAvatarSvg('PR', '#0B1F4A'),
    message:
      '[Sample] Dear Students and Parents, education is a shared journey of discipline, curiosity, and character. Our team is dedicated to maintaining a safe, encouraging environment where every learner discovers their strengths. Official message will be published by the Principal.',
  },
  managingCommittee: [
    {
      id: 'mc-1',
      name: 'Committee President (Sample)',
      role: 'President',
      note: 'School Managing Committee',
    },
    {
      id: 'mc-2',
      name: 'Committee Secretary (Sample)',
      role: 'Secretary',
      note: 'Administration & Planning',
    },
    {
      id: 'mc-3',
      name: 'Academic Representative (Sample)',
      role: 'Member',
      note: 'Academic Oversight',
    },
  ],
  rules: [
    {
      id: 'rule-1',
      title: 'Attendance & Punctuality (Sample)',
      detail:
        'Students should arrive at least 10 minutes before the morning assembly. Regular attendance as per board norms is required to appear in terminal examinations.',
    },
    {
      id: 'rule-2',
      title: 'Uniform & Discipline (Sample)',
      detail:
        'Clean, prescribed school uniform and student ID card are mandatory on all working days and official school events.',
    },
    {
      id: 'rule-3',
      title: 'Campus Care & Conduct (Sample)',
      detail:
        'Respect teachers, classmates, and school property. Electronic gadgets including mobile phones are not permitted inside classrooms.',
    },
    {
      id: 'rule-4',
      title: 'Leave Applications (Sample)',
      detail:
        'Absence due to illness or family urgency must be supported by a written note signed by the parent or guardian.',
    },
  ],
  transport: {
    summary:
      '[Sample] School transport route details and timings are published by the office before each academic session. Official fare and stop updates will appear here.',
    routes: [
      {
        id: 'tr-1',
        routeName: 'Route A — Paglahat Bazaar Loop (Sample)',
        stops: 'Paglahat Chowk · Main Bazaar · Station Road · Campus',
        pickupTime: '08:00 AM',
        dropTime: '02:45 PM',
      },
      {
        id: 'tr-2',
        routeName: 'Route B — Bahakati – Golakganj Link (Sample)',
        stops: 'Golakganj Point · NH Crossing · Bahakati · Campus',
        pickupTime: '07:45 AM',
        dropTime: '03:00 PM',
      },
    ],
  },
  activities: [
    {
      id: 'act-1',
      title: 'Morning Assembly & Literary Club (Sample)',
      category: 'Literary & Cultural',
      description:
        'Daily prayers, news reading, Assamese & English recitation, quiz, and debate competitions.',
    },
    {
      id: 'act-2',
      title: 'Science & Mathematics Exhibition (Sample)',
      category: 'STEM',
      description:
        'Annual hands-on model showcase encouraging inquiry-based learning across upper primary and secondary wings.',
    },
    {
      id: 'act-3',
      title: 'Annual Sports & Yoga (Sample)',
      category: 'Sports & Wellness',
      description:
        'Track events, kabaddi, volleyball, badminton, and guided yoga sessions.',
    },
    {
      id: 'act-4',
      title: 'Eco & Community Awareness (Sample)',
      category: 'Citizenship',
      description:
        'Tree plantation drives, Swachhata activities, and cultural observance days.',
    },
  ],
  importantLinks: [
    {
      id: 'imp-1',
      labelEn: 'Online Admission 2026-27',
      labelAs: 'অনলাইন নামভৰ্তি ২০২৬-২৭',
      url: '/admission',
      isExternal: false,
    },
    {
      id: 'imp-2',
      labelEn: 'Track Admission Application',
      labelAs: 'আবেদনৰ অৱস্থা চাওক',
      url: '/admission/track',
      isExternal: false,
    },
    {
      id: 'imp-3',
      labelEn: 'Student Portal Login',
      labelAs: 'ছাত্ৰ পৰ্টেল লগইন',
      url: '/student/login',
      isExternal: false,
    },
    {
      id: 'imp-4',
      labelEn: 'Academic Calendar',
      labelAs: 'শৈক্ষিক পঞ্জিকা',
      url: '/academic-calendar',
      isExternal: false,
    },
    {
      id: 'imp-5',
      labelEn: 'Exam Routine',
      labelAs: 'পৰীক্ষাৰ সূচী',
      url: '/exam-routine',
      isExternal: false,
    },
    {
      id: 'imp-6',
      labelEn: 'ASSEB Official Portal',
      labelAs: 'ASSEB আনুষ্ঠানিক পৰ্টেল',
      url: 'https://sebaonline.org',
      isExternal: true,
    },
  ],
};

export const SAMPLE_SLIDER_IMAGES: SliderImageRecord[] = [
  {
    id: 'sample-slide-1',
    imageUrl: makeSampleBannerSvg(
      'Academic Session 2026-27',
      'Sample Campus Banner · Admissions Open Online',
      '#0B1F4A',
      '#163A7A',
      '#C9A227'
    ),
    title: 'Welcome to Academic Session 2026-27 (Sample)',
    caption: 'Sample slide — replace with real campus photographs from Admin CMS.',
    alt: 'Sample campus banner for academic session',
    order: 0,
  },
  {
    id: 'sample-slide-2',
    imageUrl: makeSampleBannerSvg(
      'Holistic Learning & Discipline',
      'Sample Banner · Pre-Primary to Senior Secondary',
      '#0F4C5C',
      '#0B1F4A',
      '#E2BB4B'
    ),
    title: 'Ankur to H.S. 2nd Year (Sample)',
    caption: 'Arts, Science & Commerce streams under ASSEB affiliation.',
    alt: 'Sample academic learning banner',
    order: 1,
  },
  {
    id: 'sample-slide-3',
    imageUrl: makeSampleBannerSvg(
      'Sports, Science & Culture',
      'Sample Banner · Co-Curricular Excellence',
      '#1E293B',
      '#0B1F4A',
      '#C9A227'
    ),
    title: 'Vibrant Student Activities (Sample)',
    caption: 'Annual sports meet, science exhibition, and literary clubs.',
    alt: 'Sample student activities banner',
    order: 2,
  },
];

export const SAMPLE_NOTICES: PublicNoticeRecord[] = [
  {
    id: 'nt-2026-01',
    title: '[Sample] Online Admission Open for Session 2026-27 (Ankur to H.S. 1st Year)',
    type: 'Admission',
    date: daysAgoIso(1),
    pinned: true,
    summary:
      'Parents and guardians can now submit online admission applications for open classes via the Admission page.',
    body: 'This is a sample notice entry. Applications for the 2026-27 session are accepted online through /admission/apply. Keep scanned passport photo (max 100 KB) and supporting documents ready. Original documents must be produced at the school office during verification.',
    attachmentLabel: 'Go to Online Admission Page',
    attachmentUrl: '/admission',
  },
  {
    id: 'nt-2026-02',
    title: '[Sample] First Unit Test Timetable Published for Classes I to X',
    type: 'Notice',
    date: daysAgoIso(2),
    pinned: true,
    summary: 'Class-wise examination schedule has been published on the Exam Routine page.',
    body: 'This is a sample notice entry. Students are advised to review their class-wise subject dates and report 15 minutes prior to the start of each paper.',
    attachmentLabel: 'View Exam Routine',
    attachmentUrl: '/exam-routine',
  },
  {
    id: 'nt-2026-03',
    title: '[Sample] Bohag Bihu Vacation Schedule Announced',
    type: 'Holiday',
    date: daysAgoIso(3),
    pinned: false,
    summary: 'School remains closed during the scheduled festive vacation; see Holiday List for exact dates.',
    body: 'This is a sample holiday circular. Refer to the official Holiday List for all gazetted and academic breaks observed during the session.',
    attachmentLabel: 'Open Holiday List',
    attachmentUrl: '/holiday-list',
  },
  {
    id: 'nt-2026-04',
    title: '[Sample] Annual Science & Model Exhibition Registration',
    type: 'Event',
    date: daysAgoIso(4),
    pinned: false,
    summary: 'Students of Classes V to XII may submit project ideas to their science teachers.',
    body: 'This is a sample event notice. Teams of up to 3 students may register models under environment, renewable energy, or everyday mathematics themes.',
    imageUrl: makeSampleBannerSvg(
      'Science Exhibition 2026',
      'Sample Event Poster Attachment',
      '#0F766E',
      '#0B1F4A',
      '#E2BB4B'
    ),
  },
  {
    id: 'nt-2026-05',
    title: '[Sample] Updated School Bus Timings for Morning Session',
    type: 'Update',
    date: daysAgoIso(6),
    pinned: false,
    summary: 'Minor pickup adjustments on Route A & Route B effective Monday.',
    body: 'This is a sample transport update. Please arrive at your designated stop 5 minutes prior to scheduled pickup time.',
    attachmentLabel: 'View Transport Routes',
    attachmentUrl: '/transport',
  },
  {
    id: 'nt-2026-06',
    title: '[Sample] Previous Session Annual Result Summary Available at Office',
    type: 'Result',
    date: daysAgoIso(12),
    pinned: false,
    summary: 'Published student results and marksheets are accessible via the Student Portal once enabled.',
    body: 'This is a sample result notification. Students can sign in to /student/login with their Admission No. once individual results are published.',
    attachmentLabel: 'Student Login',
    attachmentUrl: '/student/login',
  },
  {
    id: 'nt-2026-07',
    title: '[Sample] Parent-Teacher Interaction Day Schedule',
    type: 'Event',
    date: daysAgoIso(16),
    pinned: false,
    summary: 'Section-wise interaction slots for reviewing student progress.',
    body: 'This is a sample circular inviting parents to meet class teachers during designated morning hours.',
  },
  {
    id: 'nt-2026-08',
    title: '[Sample] Student ID Card & Uniform Reminder',
    type: 'Notice',
    date: daysAgoIso(20),
    pinned: false,
    summary: 'All students are requested to wear the prescribed uniform and carry ID cards daily.',
    body: 'This is a sample general discipline reminder issued by the school office.',
  },
  {
    id: 'nt-2026-09',
    title: '[Sample] H.S. 1st Year Stream Counselling Notice',
    type: 'Admission',
    date: daysAgoIso(25),
    pinned: false,
    summary: 'Guidance desk open for Arts, Science & Commerce applicants.',
    body: 'This is a sample notice regarding subject combination guidance for incoming Senior Secondary students.',
  },
  {
    id: 'nt-2026-10',
    title: '[Sample] Library Book Return & Renewal Circular',
    type: 'Update',
    date: daysAgoIso(30),
    pinned: false,
    summary: 'Return borrowed books prior to terminal assessment week.',
    body: 'This is a sample library circular.',
  },
  {
    id: 'nt-2026-11',
    title: '[Sample] Independence Day Flag Hoisting & Cultural Programme',
    type: 'Event',
    date: daysAgoIso(36),
    pinned: false,
    summary: 'Students to assemble in full uniform at 7:30 AM.',
    body: 'This is a sample event announcement.',
  },
  {
    id: 'nt-2026-12',
    title: '[Sample] Academic Calendar 2026-27 Released',
    type: 'Notice',
    date: daysAgoIso(42),
    pinned: false,
    summary: 'Download or review key term dates, examinations, and activity weeks.',
    body: 'This is a sample notice pointing to the academic calendar.',
    attachmentLabel: 'Open Academic Calendar',
    attachmentUrl: '/academic-calendar',
  },
];

export const SAMPLE_ALBUMS: GalleryAlbumDetail[] = [
  {
    id: 'alb-campus',
    title: 'School Campus & Classrooms (Sample)',
    date: '2026-03-10',
    description: '[Sample] Representative placeholders for main building, classrooms, and library.',
    coverUrl: makeSampleBannerSvg('Campus View', 'Sample Album Cover', '#0B1F4A', '#1E3A8A', '#C9A227'),
    photoCount: 3,
    photos: [
      {
        id: 'p-c1',
        url: makeSampleBannerSvg('Main Building', 'Sample Photo 1 of 3', '#0B1F4A', '#1D3E8A', '#C9A227'),
        caption: '[Sample] Main academic block facade',
      },
      {
        id: 'p-c2',
        url: makeSampleBannerSvg('Smart Classroom', 'Sample Photo 2 of 3', '#163473', '#0B1F4A', '#E2BB4B'),
        caption: '[Sample] Well-ventilated classroom environment',
      },
      {
        id: 'p-c3',
        url: makeSampleBannerSvg('Library & Reading Room', 'Sample Photo 3 of 3', '#0F4C5C', '#0B1F4A', '#C9A227'),
        caption: '[Sample] Reference books and reading desks',
      },
    ],
  },
  {
    id: 'alb-sports',
    title: 'Annual Sports Meet (Sample)',
    date: '2026-02-18',
    description: '[Sample] Track events, march past, and prize distribution.',
    coverUrl: makeSampleBannerSvg('Annual Sports Meet', 'Sample Album Cover', '#0F766E', '#0B1F4A', '#E2BB4B'),
    photoCount: 2,
    photos: [
      {
        id: 'p-s1',
        url: makeSampleBannerSvg('Morning March Past', 'Sample Photo 1 of 2', '#0F766E', '#115E59', '#E2BB4B'),
        caption: '[Sample] House-wise march past ceremony',
      },
      {
        id: 'p-s2',
        url: makeSampleBannerSvg('Track & Field Finals', 'Sample Photo 2 of 2', '#0B1F4A', '#0F766E', '#C9A227'),
        caption: '[Sample] Athletics and prize distribution',
      },
    ],
  },
  {
    id: 'alb-culture',
    title: 'Cultural & Observance Days (Sample)',
    date: '2026-01-26',
    description: '[Sample] Republic Day, Saraswati Puja, and cultural performances.',
    coverUrl: makeSampleBannerSvg('Cultural Day', 'Sample Album Cover', '#312E81', '#0B1F4A', '#E2BB4B'),
    photoCount: 2,
    photos: [
      {
        id: 'p-k1',
        url: makeSampleBannerSvg('Flag Hoisting Ceremony', 'Sample Photo 1 of 2', '#1E3A8A', '#0B1F4A', '#E2BB4B'),
        caption: '[Sample] Republic Day morning assembly',
      },
      {
        id: 'p-k2',
        url: makeSampleBannerSvg('Traditional Dance & Song', 'Sample Photo 2 of 2', '#4C1D95', '#0B1F4A', '#C9A227'),
        caption: '[Sample] Student cultural presentation',
      },
    ],
  },
];

// STRICT PRIVACY: photo, name, designation, qualification ONLY (NO phone/email/personal data).
export const SAMPLE_FACULTY: FacultyCardRecord[] = [
  {
    id: 'fac-1',
    name: 'Faculty Member 1 (Sample)',
    designation: 'Principal',
    qualification: 'M.A., B.Ed.',
    photoUrl: makeSampleAvatarSvg('F1', '#0B1F4A'),
  },
  {
    id: 'fac-2',
    name: 'Faculty Member 2 (Sample)',
    designation: 'Vice Principal / Senior Teacher',
    qualification: 'M.Sc., B.Ed.',
    photoUrl: makeSampleAvatarSvg('F2', '#163473'),
  },
  {
    id: 'fac-3',
    name: 'Faculty Member 3 (Sample)',
    designation: 'Subject Teacher (Mathematics)',
    qualification: 'M.Sc. (Mathematics)',
    photoUrl: makeSampleAvatarSvg('F3', '#0F766E'),
  },
  {
    id: 'fac-4',
    name: 'Faculty Member 4 (Sample)',
    designation: 'Subject Teacher (Assamese)',
    qualification: 'M.A. (Assamese), B.Ed.',
    photoUrl: makeSampleAvatarSvg('F4', '#1E3A8A'),
  },
  {
    id: 'fac-5',
    name: 'Faculty Member 5 (Sample)',
    designation: 'Subject Teacher (English)',
    qualification: 'M.A. (English)',
    photoUrl: makeSampleAvatarSvg('F5', '#334155'),
  },
  {
    id: 'fac-6',
    name: 'Faculty Member 6 (Sample)',
    designation: 'Assistant Teacher (Primary Wing)',
    qualification: 'B.A., D.El.Ed.',
    photoUrl: makeSampleAvatarSvg('F6', '#0F4C5C'),
  },
];

export const SAMPLE_DOWNLOADS: DownloadFileRecord[] = [
  {
    id: 'dl-1',
    title: 'School Prospectus 2026-27 (Sample)',
    category: 'Prospectus',
    sizeLabel: '420 KB · PDF',
    updatedAt: '2026-03-01',
    downloadUrl: '',
    description: 'Overview of academic wings, streams, uniform, and admission guidelines.',
  },
  {
    id: 'dl-2',
    title: 'Secondary & H.S. Syllabus Overview (Sample)',
    category: 'Syllabus',
    sizeLabel: '310 KB · PDF',
    updatedAt: '2026-03-05',
    downloadUrl: '',
    description: 'Term-wise syllabus reference aligned with ASSEB curriculum.',
  },
  {
    id: 'dl-3',
    title: 'Student Leave Application Form (Sample)',
    category: 'Forms',
    sizeLabel: '95 KB · PDF',
    updatedAt: '2026-02-15',
    downloadUrl: '',
    description: 'Printable parent/guardian leave request format.',
  },
  {
    id: 'dl-4',
    title: 'Transfer Certificate (TC) Request Form (Sample)',
    category: 'Forms',
    sizeLabel: '110 KB · PDF',
    updatedAt: '2026-02-20',
    downloadUrl: '',
    description: 'Application format for requesting Transfer / Bonafide Certificate.',
  },
];

export const SAMPLE_CALENDAR_EVENTS: CalendarEventRecord[] = [
  {
    id: 'cal-1',
    date: '2026-04-01',
    title: 'Commencement of Academic Session 2026-27 (Sample)',
    category: 'Academic',
    description: 'Orientation and textbook distribution for all classes.',
  },
  {
    id: 'cal-2',
    date: '2026-05-18',
    title: 'First Unit Test Begins (Sample)',
    category: 'Examination',
    description: 'Unit assessments for Classes I to X.',
  },
  {
    id: 'cal-3',
    date: '2026-07-01',
    title: 'Summer Vacation Begins (Sample)',
    category: 'Vacation',
    description: 'Dates subject to official board/district circulars.',
  },
  {
    id: 'cal-4',
    date: '2026-09-14',
    title: 'Half-Yearly Examinations (Sample)',
    category: 'Examination',
    description: 'Detailed routine will be published on /exam-routine.',
  },
  {
    id: 'cal-5',
    date: '2026-11-20',
    title: 'Annual Science Exhibition & Sports Week (Sample)',
    category: 'Activity',
    description: 'Inter-house athletics and model showcase.',
  },
];

export const SAMPLE_HOLIDAYS: HolidayRecord[] = [
  { id: 'hol-1', date: '2026-01-14', day: 'Wednesday', occasion: 'Magh Bihu (Sample)', type: 'Festival' },
  { id: 'hol-2', date: '2026-01-26', day: 'Monday', occasion: 'Republic Day (Sample)', type: 'National' },
  { id: 'hol-3', date: '2026-04-14', day: 'Tuesday', occasion: 'Bohag Bihu / Rongali Bihu (Sample)', type: 'Festival' },
  { id: 'hol-4', date: '2026-05-01', day: 'Friday', occasion: 'May Day (Sample)', type: 'Gazetted' },
  { id: 'hol-5', date: '2026-08-15', day: 'Saturday', occasion: 'Independence Day (Observance) (Sample)', type: 'National' },
  { id: 'hol-6', date: '2026-10-02', day: 'Friday', occasion: 'Gandhi Jayanti (Sample)', type: 'National' },
];

export const SAMPLE_EXAM_ROUTINES: ExamRoutineRecord[] = [
  {
    className: 'Class IX',
    examTitle: 'First Unit Test 2026-27 (Sample)',
    published: true,
    rows: [
      { date: '2026-05-18', day: 'Monday', time: '09:30 AM – 11:30 AM', subject: 'English' },
      { date: '2026-05-19', day: 'Tuesday', time: '09:30 AM – 11:30 AM', subject: 'Assamese (MIL)' },
      { date: '2026-05-20', day: 'Wednesday', time: '09:30 AM – 11:30 AM', subject: 'General Mathematics' },
      { date: '2026-05-21', day: 'Thursday', time: '09:30 AM – 11:30 AM', subject: 'General Science' },
      { date: '2026-05-22', day: 'Friday', time: '09:30 AM – 11:30 AM', subject: 'Social Science' },
    ],
  },
  {
    className: 'Class X',
    examTitle: 'First Unit Test 2026-27 (Sample)',
    published: true,
    rows: [
      { date: '2026-05-18', day: 'Monday', time: '09:30 AM – 12:00 PM', subject: 'General Mathematics' },
      { date: '2026-05-19', day: 'Tuesday', time: '09:30 AM – 12:00 PM', subject: 'English' },
      { date: '2026-05-20', day: 'Wednesday', time: '09:30 AM – 12:00 PM', subject: 'General Science' },
      { date: '2026-05-21', day: 'Thursday', time: '09:30 AM – 12:00 PM', subject: 'Social Science' },
      { date: '2026-05-22', day: 'Friday', time: '09:30 AM – 12:00 PM', subject: 'Assamese (MIL)' },
    ],
  },
  {
    className: 'H.S. 1st Year',
    examTitle: 'First Terminal Assessment 2026-27 (Sample)',
    published: true,
    rows: [
      { date: '2026-05-25', day: 'Monday', time: '10:00 AM – 12:30 PM', subject: 'English (Core)' },
      { date: '2026-05-26', day: 'Tuesday', time: '10:00 AM – 12:30 PM', subject: 'MIL (Assamese) / Alt. English' },
      { date: '2026-05-27', day: 'Wednesday', time: '10:00 AM – 12:30 PM', subject: 'Physics / Political Science / Accountancy' },
    ],
  },
];
