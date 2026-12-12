import { SCHOOL_LOGO } from '../../config/branding';
import { ABOUT_CONTENT } from '../../config/aboutContent';
import type {
  CalendarEventRecord,
  DownloadFileRecord,
  ExamRoutineRecord,
  FacultyCardRecord,
  GalleryAlbumDetail,
  HolidayRecord,
  PublicNoticeRecord,
  SchoolInfoRecord,
  SchoolMottoRecord,
  SliderImageRecord,
  WeeklyOffSettings,
  WelcomeMessageRecord,
} from './contentApi';
import type { LibraryInfoRecord, PublicBookRecord } from './libraryApi';
import type {
  PublicTransportRouteRecord,
  TransportRuleItem,
} from './transportApi';
import type { HostelInfoRecord, MessMenuRecord } from './hostelApi';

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
  taglineEn: 'Govt. Recognized Private Senior Secondary School',
  taglineAs: 'চৰকাৰ অনুমোদিত বেচৰকাৰী উচ্চতৰ মাধ্যমিক বিদ্যালয়',
  addressEn: 'Vill- Bahakati, P.O-Paglahat, P.S-Tamarhat, Dist-Dhubri (Assam) 783332',
  addressAs: 'গাঁও- বাহাকাটি, ডাকঘৰ- পাগলাহাট, থানা- তামাৰহাট, জিলা- ধুবুৰী (অসম) ৭৮৩৩৩২',
  udiseCode: '18020200403',
  boardAffiliation: 'ASSEB (SEBA & AHSEC)',
  classRange: ABOUT_CONTENT.stats.classRange.en,
  classRangeAs: ABOUT_CONTENT.stats.classRange.as,
  streams: ABOUT_CONTENT.stats.streams.en,
  streamsAs: ABOUT_CONTENT.stats.streams.as,
  board: 'ASSEB',
  recognition: ABOUT_CONTENT.affiliationSection.recognitionValue.en,
  recognitionAs: ABOUT_CONTENT.affiliationSection.recognitionValue.as,
  admissionsOpen: true,
  establishedYear: String(ABOUT_CONTENT.stats.establishedYear),
  studentCount: String(ABOUT_CONTENT.stats.studentCount),
  teacherCount: String(ABOUT_CONTENT.stats.teacherCount),
  session: '2026-27',
  logoUrl: SCHOOL_LOGO,
  phones: ['+91 60000 00000'],
  email: 'gopinathschoolofficial2024@gmail.com',
  officeHoursEn: 'Monday – Saturday, 9:00 AM to 3:00 PM',
  officeHoursAs: 'সোমবাৰ – শনিবাৰ, পুৱা ৯:০০ বজাৰ পৰা আবেলি ৩:০০ বজালৈ',
  mapLink: 'https://maps.google.com/?q=Paglahat,Dhubri,Assam,783332',
  overview: ABOUT_CONTENT.overview.text.en,
  overviewAs: ABOUT_CONTENT.overview.text.as,
  overviewPhotoUrl: ABOUT_CONTENT.overview.photoUrl,
  vision: ABOUT_CONTENT.visionMission.vision.text.en,
  visionAs: ABOUT_CONTENT.visionMission.vision.text.as,
  mission: ABOUT_CONTENT.visionMission.mission.text.en,
  missionAs: ABOUT_CONTENT.visionMission.mission.text.as,
  history: ABOUT_CONTENT.history.items.map((item) => ({
    year: item.year,
    title: item.title.en,
    titleAs: item.title.as,
    text: item.text.en,
    textAs: item.text.as,
  })),
  facilities: ABOUT_CONTENT.facilitiesSection.items
    .filter((item) => item.enabled)
    .map((item) => ({
      icon: item.icon,
      title: item.title.en,
      titleAs: item.title.as,
      text: item.text.en,
      textAs: item.text.as,
    })),
  about: {
    overview: ABOUT_CONTENT.overview.text.en,
    overviewAs: ABOUT_CONTENT.overview.text.as,
    overviewPhotoUrl: ABOUT_CONTENT.overview.photoUrl,
    history: ABOUT_CONTENT.history.items[0]?.text.en || '',
    vision: ABOUT_CONTENT.visionMission.vision.text.en,
    visionAs: ABOUT_CONTENT.visionMission.vision.text.as,
    mission: ABOUT_CONTENT.visionMission.mission.text.en,
    missionAs: ABOUT_CONTENT.visionMission.mission.text.as,
  },
  principal: {
    name: 'Jagadish Chandra Roy',
    designation: 'Principal',
    designationAs: 'অধ্যক্ষ',
    qualification: 'Principal',
    photo: '/images/principal.png',
    photoUrl: '/images/principal.png',
    message:
      '[Sample] Dear Students, Parents, and Well-Wishers, education is a shared journey of discipline, intellectual curiosity, and moral character. At Gopinath Bordoloi Sr. Sec. School, Paglahat, our dedicated teachers work tirelessly to ensure that every child from Pre-Primary (Ankur) through Senior Secondary classes receives attentive academic mentoring in a safe and supportive environment. Beyond textbooks and board examinations under ASSEB, we encourage students to cultivate bilingual clarity in Assamese and English, respect for community values, and lifelong habits of inquiry, punctuality, and teamwork. Together with families, we aim to help each learner discover their strengths and step forward with confidence and integrity.',
    messageAs:
      '[নমুনা] মৰমৰ ছাত্ৰ-ছাত্ৰী, অভিভাৱক আৰু শুভাকাংক্ষীসকল, শিক্ষা হৈছে শৃংখলা, বৌদ্ধিক অনুসন্ধিৎসা আৰু নৈতিক চৰিত্ৰ গঠনৰ এক যৌথ যাত্ৰা। গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাটত আমাৰ শিক্ষকসকলে অংকুৰ শ্ৰেণীৰ পৰা উচ্চতৰ মাধ্যমিক পৰ্যায়লৈকে প্ৰতিগৰাকী শিক্ষাৰ্থীক এক সুৰক্ষিত আৰু অনুপ্ৰেৰণাদায়ক পৰিৱেশত যত্নসহকাৰে শৈক্ষিক মাৰ্গদৰ্শন আগবঢ়াবলৈ সদায় প্ৰতিশ্ৰুতিবদ্ধ। ASSEB-ৰ পাঠ্যক্ৰমৰ লগতে অসমীয়া আৰু ইংৰাজী ভাষাত দক্ষতা, সময়ানুৱৰ্তিতা, নৈতিক মূল্যবোধ আৰু সহ-পাঠ্যক্ৰমিক বিকাশৰ ওপৰত আমি সমানেই গুৰুত্ব আৰোপ কৰোঁ। অভিভাৱকসকলৰ সহযোগিতাৰে প্ৰতিজন শিক্ষাৰ্থীয়ে নিজৰ সুপ্ত প্ৰতিভা বিকাশ কৰি আত্মবিশ্বাসেৰে আগবাঢ়ি যোৱাই আমাৰ মূল লক্ষ্য।',
  },
  committee: [
    {
      id: 'mc-president',
      role: { en: 'President', as: 'সভাপতি' },
      title: 'Committee President',
      name: 'Rubul Ray',
      photo: '/images/committee/rubul-ray.png',
    },
    {
      id: 'mc-secretary',
      role: { en: 'Secretary', as: 'সম্পাদক' },
      title: 'Committee Secretary',
      name: 'Mafizul Hoque',
      photo: '/images/committee/mafizul-hoque.png',
    },
    {
      id: 'mc-academic-rep',
      role: { en: 'Academic Representative', as: 'শৈক্ষিক প্ৰতিনিধি' },
      title: 'Academic Representative',
      name: 'Anowar Hossain',
      photo: '/images/committee/anowar-hossain.jpg',
    },
  ],
  managingCommittee: [
    {
      id: 'mc-president',
      name: 'Rubul Ray',
      role: 'President',
      roleAs: 'সভাপতি',
      title: 'Committee President',
      photo: '/images/committee/rubul-ray.png',
    },
    {
      id: 'mc-secretary',
      name: 'Mafizul Hoque',
      role: 'Secretary',
      roleAs: 'সম্পাদক',
      title: 'Committee Secretary',
      photo: '/images/committee/mafizul-hoque.png',
    },
    {
      id: 'mc-academic-rep',
      name: 'Anowar Hossain',
      role: 'Academic Representative',
      roleAs: 'শৈক্ষিক প্ৰতিনিধি',
      title: 'Academic Representative',
      photo: '/images/committee/anowar-hossain.jpg',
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

/**
 * SAMPLE / MOCK WEEKLY OFF SETTINGS (VITE_API_MODE=mock).
 * Sunday weekly off + 2nd & 4th Saturday off.
 */
export const SAMPLE_WEEKLY_OFF_SETTINGS: WeeklyOffSettings = {
  weeklyOffDays: [0], // Sunday
  offSaturdays: [2, 4], // 2nd & 4th Saturday
  noteEn: 'Sundays and 2nd & 4th Saturdays are weekly off (unless marked as Special Working Day).',
  noteAs: 'দেওবাৰ আৰু ২য় ও ৪ৰ্থ শনিবাৰ সাপ্তাহিক বন্ধ (বিশেষ কৰ্মদিন হিচাপে ঘোষিত নহ’লে)।',
  isSample: true,
};

/**
 * SAMPLE / MOCK ACADEMIC CALENDAR & HOLIDAYS (VITE_API_MODE=mock).
 * Includes all 6 types: Holiday, Vacation, Exam, Event, PTM, Special Working Day.
 * Includes two internal items with showOnWebsite: false to verify public filtering.
 */
export const SAMPLE_CALENDAR_EVENTS: CalendarEventRecord[] = [
  // ---- Session 2026-27 (April 2026 – March 2027) ----
  {
    id: 'cal-26-01',
    session: '2026-27',
    date: '2026-04-01',
    title: 'Commencement of Academic Session 2026-27 (Sample)',
    type: 'Event',
    category: 'Event',
    description: 'New session orientation, assembly, and textbook distribution for all classes.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-02',
    session: '2026-27',
    date: '2026-04-14',
    endDate: '2026-04-16',
    daysCount: 3,
    title: 'Bohag Bihu / Rongali Bihu (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'Traditional Assamese New Year festive break.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-03',
    session: '2026-27',
    date: '2026-05-01',
    title: 'May Day (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'Gazetted state holiday.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-04',
    session: '2026-27',
    date: '2026-05-18',
    endDate: '2026-05-23',
    daysCount: 6,
    title: 'First Unit Test (Classes I–X) (Sample)',
    type: 'Exam',
    category: 'Exam',
    description: 'First periodic evaluation. Refer to /exam-routine for detailed schedule.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-05',
    session: '2026-27',
    date: '2026-06-06',
    title: 'Parent-Teacher Meeting (PTM 1) (Sample)',
    type: 'PTM',
    category: 'PTM',
    description: 'Review of First Unit Test answer scripts with guardians (9:00 AM – 12:30 PM).',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-06',
    session: '2026-27',
    date: '2026-07-01',
    endDate: '2026-07-15',
    daysCount: 15,
    title: 'Summer Vacation (Sample)',
    type: 'Vacation',
    category: 'Vacation',
    description: 'Scheduled summer break; dates subject to official district/board circulars.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-07',
    session: '2026-27',
    date: '2026-08-15',
    title: 'Independence Day Observance (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'Morning flag hoisting and cultural programme on campus.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-08',
    session: '2026-27',
    date: '2026-09-14',
    endDate: '2026-09-22',
    daysCount: 9,
    title: 'Half-Yearly Examinations (Sample)',
    type: 'Exam',
    category: 'Exam',
    description: 'Mid-term written and practical assessments for all classes.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-09',
    session: '2026-27',
    date: '2026-10-02',
    title: 'Gandhi Jayanti (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'National holiday; campus cleanliness pledge on prior working day.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-10',
    session: '2026-27',
    date: '2026-10-18',
    endDate: '2026-10-24',
    daysCount: 7,
    title: 'Durga Puja & Lakshmi Puja Vacation (Sample)',
    type: 'Vacation',
    category: 'Vacation',
    description: 'Autumn festive vacation.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-11',
    session: '2026-27',
    date: '2026-11-20',
    title: 'Annual Science Exhibition & Sports Meet (Sample)',
    type: 'Event',
    category: 'Event',
    description: 'Inter-house athletics, quiz, and student science model showcase.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-12-internal',
    session: '2026-27',
    date: '2026-12-10',
    title: 'Internal Staff Audit Meeting (Hidden from Website)',
    type: 'Event',
    category: 'Event',
    description: 'Internal-only sample entry with showOnWebsite = false.',
    showOnWebsite: false,
    isSample: true,
  },
  {
    id: 'cal-26-12',
    session: '2026-27',
    date: '2026-12-12',
    title: 'Special Working Day — Board Revision (Sample)',
    type: 'Special Working Day',
    category: 'Special Working Day',
    description: 'Extra revision classes on 2nd Saturday for Classes IX, X, and H.S. students.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-13',
    session: '2026-27',
    date: '2026-12-19',
    title: 'Pre-Board Parent-Teacher Meeting (Sample)',
    type: 'PTM',
    category: 'PTM',
    description: 'Individual progress review ahead of annual and board examinations.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-14',
    session: '2026-27',
    date: '2026-12-25',
    title: 'Christmas Day (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'Gazetted holiday.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-26-15',
    session: '2026-27',
    date: '2026-12-26',
    endDate: '2026-12-31',
    daysCount: 6,
    title: 'Winter Vacation (Sample)',
    type: 'Vacation',
    category: 'Vacation',
    description: 'Year-end winter break. School reopens on 2 January.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-27-01',
    session: '2026-27',
    date: '2027-01-01',
    title: 'New Year’s Day (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'School closed for New Year’s Day.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-27-02',
    session: '2026-27',
    date: '2027-01-13',
    endDate: '2027-01-15',
    daysCount: 3,
    title: 'Magh Bihu / Bhogali Bihu (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'Harvest festival holiday.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-27-03',
    session: '2026-27',
    date: '2027-01-23',
    title: 'Netaji Subhas Chandra Bose Jayanti (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'State gazetted holiday.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-27-04',
    session: '2026-27',
    date: '2027-01-26',
    title: 'Republic Day (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'National holiday with morning flag hoisting ceremony.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-27-05',
    session: '2026-27',
    date: '2027-02-11',
    title: 'Saraswati Puja (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'Celebrated on campus in the morning; regular classes suspended.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-27-06',
    session: '2026-27',
    date: '2027-02-22',
    endDate: '2027-03-04',
    daysCount: 11,
    title: 'Annual Examinations 2026-27 (Sample)',
    type: 'Exam',
    category: 'Exam',
    description: 'Final session examinations for non-board classes.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-27-07',
    session: '2026-27',
    date: '2027-03-22',
    title: 'Dol Jatra / Holi (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'Festival of colours.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-27-08',
    session: '2026-27',
    date: '2027-03-29',
    title: 'Annual Result Declaration & PTM (Sample)',
    type: 'PTM',
    category: 'PTM',
    description: 'Distribution of annual report cards and guardian interaction.',
    showOnWebsite: true,
    isSample: true,
  },

  // ---- Session 2027-28 (Preview Sample) ----
  {
    id: 'cal-2728-01',
    session: '2027-28',
    date: '2027-04-01',
    title: 'New Academic Session 2027-28 Begins (Sample)',
    type: 'Event',
    category: 'Event',
    description: 'Tentative opening day for academic session 2027-28.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-2728-02',
    session: '2027-28',
    date: '2027-04-14',
    endDate: '2027-04-16',
    daysCount: 3,
    title: 'Bohag Bihu / Rongali Bihu (Sample)',
    type: 'Holiday',
    category: 'Holiday',
    description: 'Tentative Assamese New Year festive holiday.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-2728-03',
    session: '2027-28',
    date: '2027-07-01',
    endDate: '2027-07-15',
    daysCount: 15,
    title: 'Summer Vacation (Tentative Sample)',
    type: 'Vacation',
    category: 'Vacation',
    description: 'Tentative summer vacation schedule.',
    showOnWebsite: true,
    isSample: true,
  },
  {
    id: 'cal-2728-internal',
    session: '2027-28',
    date: '2027-04-05',
    title: 'Internal Timetable Draft Review (Hidden)',
    type: 'Event',
    category: 'Event',
    description: 'Internal-only sample entry with showOnWebsite = false.',
    showOnWebsite: false,
    isSample: true,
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

/**
 * SAMPLE / MOCK LIBRARY INFO (VITE_API_MODE=mock).
 * Zero member or student data is stored in the public catalog.
 */
export const SAMPLE_LIBRARY_INFO: LibraryInfoRecord = {
  introEn:
    'The school library offers a quiet reading room and a growing collection of textbooks, reference encyclopaedias, Assamese & English literature, science periodicals, and competitive-exam guides for students from Primary through Senior Secondary classes.',
  introAs:
    'বিদ্যালয়ৰ পুথিভঁৰালত প্ৰাথমিকৰ পৰা উচ্চতৰ মাধ্যমিক পৰ্যায়লৈকে ছাত্ৰ-ছাত্ৰীৰ বাবে পাঠ্যপুথি, প্ৰসংগ গ্ৰন্থ, অসমীয়া আৰু ইংৰাজী সাহিত্য, বিজ্ঞান আলোচনী আৰু প্ৰতিযোগিতামূলক পৰীক্ষাৰ কিতাপৰ সমৃদ্ধ সংগ্ৰহ আছে।',
  timingsEn: 'Monday – Saturday, 9:30 AM to 2:45 PM (Closed on Sundays & 2nd/4th Saturdays)',
  timingsAs: 'সোমবাৰ – শনিবাৰ, পুৱা ৯:৩০ বজাৰ পৰা আবেলি ২:৪৫ বজালৈ (সাপ্তাহিক বন্ধৰ দিনত বন্ধ)',
  locationEn: 'First Floor, Main Academic Block (Sample)',
  locationAs: 'প্ৰথম মহলা, মূল শৈক্ষিক ভৱন (নমুনা)',
  maxBooksPerStudent: 2,
  loanPeriodDays: 14,
  rules: [
    {
      id: 'lr-1',
      textEn: 'Maintain strict silence inside the reading room at all times.',
      textAs: 'পঢ়া কোঠাৰ ভিতৰত সদায় সম্পূৰ্ণ নীৰৱতা বজাই ৰাখক।',
    },
    {
      id: 'lr-2',
      textEn: 'Students must carry their valid School ID Card to borrow or renew books.',
      textAs: 'কিতাপ নিবলৈ বা নবীকৰণ কৰিবলৈ বৈধ বিদ্যালয় পৰিচয়-পত্ৰ লগত অনা বাধ্যতামূলক।',
    },
    {
      id: 'lr-3',
      textEn: 'A maximum of 2 books may be issued at a time for a period of 14 days.',
      textAs: 'এবাৰত সৰ্বাধিক ২ খন কিতাপ ১৪ দিনৰ বাবে ল’ব পাৰি।',
    },
    {
      id: 'lr-4',
      textEn: 'Reference books, dictionaries, and newspapers are for reading room use only.',
      textAs: 'প্ৰসংগ গ্ৰন্থ, অভিধান আৰু বাতৰিকাকত কেৱল পঢ়া কোঠাত ব্যৱহাৰৰ বাবে।',
    },
    {
      id: 'lr-5',
      textEn: 'Do not write on, fold, or tear pages; damaged or lost books must be replaced or compensated at the school office.',
      textAs: 'কিতাপত লিখা, পৃষ্ঠা ভাঁজ কৰা বা ফাটি যোৱা নিষেধ; ক্ষতিগ্ৰস্ত বা হেৰুওৱা কিতাপৰ বাবে বিদ্যালয় কাৰ্যালয়ত ক্ষতিপূৰণ দিব লাগিব।',
    },
  ],
  isSample: true,
};

/**
 * SAMPLE / MOCK PUBLIC BOOK CATALOG (24 books for easy pagination testing).
 * STRICT PRIVACY: No student names, borrower IDs, or personal fields.
 */
export const SAMPLE_LIBRARY_BOOKS: PublicBookRecord[] = [
  { id: 'bk-01', title: 'Concepts of Physics Vol. 1 (Sample)', author: 'H. C. Verma', category: 'Science', language: 'English', shelfLocation: 'Rack A-1', availability: 'Available', isSample: true },
  { id: 'bk-02', title: 'Concepts of Physics Vol. 2 (Sample)', author: 'H. C. Verma', category: 'Science', language: 'English', shelfLocation: 'Rack A-1', availability: 'All copies issued', isSample: true },
  { id: 'bk-03', title: 'General Science for Secondary Classes (Sample)', author: 'Editorial Board', category: 'Science', language: 'English', shelfLocation: 'Rack A-2', availability: 'Available', isSample: true },
  { id: 'bk-04', title: 'Foundations of Chemistry (Sample)', author: 'R. K. Sharma', category: 'Science', language: 'English', shelfLocation: 'Rack A-3', availability: 'Available', isSample: true },
  { id: 'bk-05', title: 'Modern Biology Illustrated (Sample)', author: 'N. C. Dutta', category: 'Science', language: 'English', shelfLocation: 'Rack A-4', availability: 'Available', isSample: true },
  { id: 'bk-06', title: 'Environmental Science & Ecology (Sample)', author: 'P. K. Barua', category: 'Science', language: 'English', shelfLocation: 'Rack A-4', availability: 'All copies issued', isSample: true },
  { id: 'bk-07', title: 'Science Experiments for Young Learners (Sample)', author: 'A. Sengupta', category: 'Science', language: 'English', shelfLocation: 'Rack A-5', availability: 'Available', isSample: true },
  { id: 'bk-08', title: 'Higher Secondary Physics Lab Manual (Sample)', author: 'S. Kalita', category: 'Science', language: 'English', shelfLocation: 'Rack A-2', availability: 'Available', isSample: true },
  { id: 'bk-09', title: 'Organic Chemistry Fundamentals (Sample)', author: 'M. L. Jain', category: 'Science', language: 'English', shelfLocation: 'Rack A-3', availability: 'Available', isSample: true },
  { id: 'bk-10', title: 'Astronomy & Space Science Handbook (Sample)', author: 'J. Narlikar', category: 'Science', language: 'English', shelfLocation: 'Rack A-5', availability: 'Available', isSample: true },
  { id: 'bk-11', title: 'Bigyan Parichay — Secondary Science (Sample)', author: 'D. Saikia', category: 'Science', language: 'Assamese', shelfLocation: 'Rack A-6', availability: 'Available', isSample: true },
  { id: 'bk-12', title: 'Everyday Science Encyclopedia (Sample)', author: 'V. Kulkarni', category: 'Science', language: 'English', shelfLocation: 'Rack A-6', availability: 'All copies issued', isSample: true },
  { id: 'bk-13', title: 'Secondary School Mathematics (Sample)', author: 'R. S. Aggarwal', category: 'Mathematics', language: 'English', shelfLocation: 'Rack B-1', availability: 'Available', isSample: true },
  { id: 'bk-14', title: 'Senior Secondary Algebra & Calculus (Sample)', author: 'R. D. Sharma', category: 'Mathematics', language: 'English', shelfLocation: 'Rack B-2', availability: 'All copies issued', isSample: true },
  { id: 'bk-15', title: 'Vedic Mathematics Made Simple (Sample)', author: 'B. K. Tirtha', category: 'Mathematics', language: 'English', shelfLocation: 'Rack B-3', availability: 'Available', isSample: true },
  { id: 'bk-16', title: 'Burhi Aair Sadhu (Sample)', author: 'Lakshminath Bezbaroa', category: 'Assamese', language: 'Assamese', shelfLocation: 'Rack C-1', availability: 'Available', isSample: true },
  { id: 'bk-17', title: 'Miri Jiyori (Sample)', author: 'Rajani Kanta Bordoloi', category: 'Assamese', language: 'Assamese', shelfLocation: 'Rack C-1', availability: 'Available', isSample: true },
  { id: 'bk-18', title: 'Hemkosh Assamese-English Dictionary (Sample)', author: 'Hemchandra Barua', category: 'Reference', language: 'Assamese / English', shelfLocation: 'Ref Desk R-1', availability: 'Available', isSample: true },
  { id: 'bk-19', title: 'History of Assam & North-East India (Sample)', author: 'S. L. Baruah', category: 'History & Civics', language: 'English', shelfLocation: 'Rack D-1', availability: 'Available', isSample: true },
  { id: 'bk-20', title: 'Indian Constitution & Civics Guide (Sample)', author: 'D. D. Basu', category: 'History & Civics', language: 'English', shelfLocation: 'Rack D-2', availability: 'All copies issued', isSample: true },
  { id: 'bk-21', title: 'Wings of Fire — Autobiography (Sample)', author: 'A. P. J. Abdul Kalam', category: 'Literature', language: 'English', shelfLocation: 'Rack E-1', availability: 'Available', isSample: true },
  { id: 'bk-22', title: 'Short Stories from India (Sample)', author: 'Ruskin Bond', category: 'Literature', language: 'English', shelfLocation: 'Rack E-2', availability: 'Available', isSample: true },
  { id: 'bk-23', title: 'Oxford Student Atlas for India (Sample)', author: 'Oxford Editorial', category: 'Reference', language: 'English', shelfLocation: 'Ref Desk R-2', availability: 'Available', isSample: true },
  { id: 'bk-24', title: 'Assam Year Book & General Knowledge (Sample)', author: 'S. Bhattacharya', category: 'Competitive Exams', language: 'English', shelfLocation: 'Rack F-1', availability: 'Available', isSample: true },
];

/**
 * SAMPLE / MOCK PUBLIC TRANSPORT ROUTES (VITE_API_MODE=mock).
 * STRICT PRIVACY: No driver names or personal phone numbers anywhere public.
 */
export const SAMPLE_TRANSPORT_ROUTES: PublicTransportRouteRecord[] = [
  {
    id: 'rt-sample-1',
    routeNo: 'R-01',
    routeName: 'Paglahat – Golakganj Corridor (Sample)',
    vehicleNumber: 'AS-17-SC-0101 (Sample)',
    startTime: '07:25 AM',
    endTime: '03:10 PM',
    stops: [
      { id: 'st-101', name: 'Golakganj Bus Stand', pickupTime: '07:25 AM', dropTime: '03:10 PM' },
      { id: 'st-102', name: 'Golakganj Bazar', pickupTime: '07:35 AM', dropTime: '02:55 PM' },
      { id: 'st-103', name: 'Bishkhowa Crossing', pickupTime: '07:50 AM', dropTime: '02:40 PM' },
      { id: 'st-104', name: 'Paglahat Tiniali', pickupTime: '08:05 AM', dropTime: '02:25 PM' },
      { id: 'st-105', name: 'School Campus Gate', pickupTime: '08:20 AM', dropTime: '02:15 PM' },
    ],
    isSample: true,
  },
  {
    id: 'rt-sample-2',
    routeNo: 'R-02',
    routeName: 'Agomani – Bahakati Corridor (Sample)',
    vehicleNumber: 'AS-17-SC-0102 (Sample)',
    startTime: '07:20 AM',
    endTime: '03:15 PM',
    stops: [
      { id: 'st-201', name: 'Agomani Town Point', pickupTime: '07:20 AM', dropTime: '03:15 PM' },
      { id: 'st-202', name: 'Kaldoba Chariali', pickupTime: '07:38 AM', dropTime: '02:58 PM' },
      { id: 'st-203', name: 'Sindurai Bridge', pickupTime: '07:52 AM', dropTime: '02:42 PM' },
      { id: 'st-204', name: 'Bahakati Bazar', pickupTime: '08:08 AM', dropTime: '02:24 PM' },
      { id: 'st-205', name: 'School Campus Gate', pickupTime: '08:20 AM', dropTime: '02:15 PM' },
    ],
    isSample: true,
  },
  {
    id: 'rt-sample-3',
    routeNo: 'R-03',
    routeName: 'Chagolia – Paglahat Link (Sample)',
    vehicleNumber: 'AS-17-SC-0103 (Sample)',
    startTime: '07:30 AM',
    endTime: '03:05 PM',
    stops: [
      { id: 'st-301', name: 'Chagolia Check Gate', pickupTime: '07:30 AM', dropTime: '03:05 PM' },
      { id: 'st-302', name: 'Boxirhat Road Point', pickupTime: '07:45 AM', dropTime: '02:50 PM' },
      { id: 'st-303', name: 'Halakura More', pickupTime: '08:00 AM', dropTime: '02:35 PM' },
      { id: 'st-304', name: 'School Campus Gate', pickupTime: '08:20 AM', dropTime: '02:15 PM' },
    ],
    isSample: true,
  },
  {
    id: 'rt-sample-4',
    routeNo: 'R-04',
    routeName: 'Satrasal – South Feeder (Sample)',
    vehicleNumber: 'AS-17-SC-0104 (Sample)',
    startTime: '07:35 AM',
    endTime: '03:00 PM',
    stops: [
      { id: 'st-401', name: 'Satrasal Market', pickupTime: '07:35 AM', dropTime: '03:00 PM' },
      { id: 'st-402', name: 'Pabarchara Point', pickupTime: '07:50 AM', dropTime: '02:45 PM' },
      { id: 'st-403', name: 'Dighaltari Junction', pickupTime: '08:04 AM', dropTime: '02:30 PM' },
      { id: 'st-404', name: 'School Campus Gate', pickupTime: '08:20 AM', dropTime: '02:15 PM' },
    ],
    isSample: true,
  },
];

/**
 * SAMPLE / MOCK TRANSPORT RULES & INSTRUCTIONS (VITE_API_MODE=mock).
 */
export const SAMPLE_TRANSPORT_RULES: TransportRuleItem[] = [
  {
    id: 'tr-1',
    textEn: 'Students must reach their designated pickup stop at least 5 minutes before the scheduled time.',
    textAs: 'ছাত্ৰ-ছাত্ৰীয়ে নিৰ্ধাৰিত সময়ৰ কমপক্ষে ৫ মিনিট পূৰ্বে নিজৰ ষ্টপেজত উপস্থিত থাকিব লাগিব।',
  },
  {
    id: 'tr-2',
    textEn: 'School ID Card is mandatory while boarding and travelling on school transport.',
    textAs: 'বিদ্যালয়ৰ বাছত যাত্ৰা কৰোঁতে বৈধ বিদ্যালয় পৰিচয়-পত্ৰ লগত ৰখা বাধ্যতামূলক।',
  },
  {
    id: 'tr-3',
    textEn: 'Students may board and alight only at their approved stop; any route or stop change requires prior written application at the school office.',
    textAs: 'কেৱল অনুমোদিত ষ্টপেজতহে উঠা-নমা কৰিব পাৰিব; পথ বা ষ্টপেজ সলনি কৰিবলৈ বিদ্যালয় কাৰ্যালয়ত লিখিত আবেদন জনাব লাগিব।',
  },
  {
    id: 'tr-4',
    textEn: 'For safety, remain seated while the vehicle is in motion and follow instructions from school transport attendants.',
    textAs: 'সুৰক্ষাৰ বাবে গাড়ী চলি থকা অৱস্থাত নিজৰ আসনত বহি থাকক আৰু কৰ্মচাৰীৰ নিৰ্দেশ মানি চলক।',
  },
  {
    id: 'tr-5',
    textEn: 'For schedule updates, delays, or enrolment enquiries, call only the official school transport helpline during school hours.',
    textAs: 'সময়সূচী, বিলম্ব বা নামভৰ্তি সম্পৰ্কীয় তথ্যৰ বাবে কেৱল বিদ্যালয়ৰ সময়ত আনুষ্ঠানিক হেল্পলাইনত যোগাযোগ কৰক।',
  },
];

/**
 * SAMPLE / MOCK PUBLIC HOSTEL INFO (VITE_API_MODE=mock).
 * STRICT PRIVACY: No student names, warden names, or personal phone numbers.
 */
export const SAMPLE_HOSTEL_INFO: HostelInfoRecord = {
  introEn:
    'The school provides separate, supervised residential facilities for boys and girls in a calm, study-focused campus environment with nutritious vegetarian/non-vegetarian meals, safe drinking water, and structured daily study hours.',
  introAs:
    'বিদ্যালয়ে শান্ত আৰু অধ্যয়নমুখী পৰিৱেশত ল’ৰা আৰু ছোৱালীৰ বাবে পৃথক আৱাসিক হোষ্টেলৰ সুবিধা প্ৰদান কৰে, য’ত পুষ্টিকৰ আহাৰ, বিশুদ্ধ খোৱাপানী আৰু নিয়মিত অধ্যয়নৰ সময়সূচীৰ ব্যৱস্থা আছে।',
  facilities: [
    {
      id: 'hf-boys',
      wing: 'Boys',
      titleEn: 'Boys Hostel Wing (Sample)',
      titleAs: 'ল’ৰাৰ হোষ্টেল ভৱন (নমুনা)',
      summaryEn:
        'Separate multi-bedded ventilated rooms with dedicated study tables, common dining hall, and supervised evening study hours.',
      summaryAs:
        'পৃথক বায়ু-চলাচলযুক্ত কোঠা, অধ্যয়নৰ মেজ, সামূহিক ভোজনালয় আৰু তত্ত্বাৱধানযুক্ত সন্ধিয়াৰ অধ্যয়নৰ ব্যৱস্থা।',
      featuresEn: [
        '24×7 supervised campus security & night attendance',
        'Filtered drinking water & backup power supply',
        'Structured morning & evening study sessions',
        'First-aid support and quick access to medical care',
      ],
      featuresAs: [
        '২৪×৭ তত্ত্বাৱধানযুক্ত সুৰক্ষা আৰু নিশাৰ উপস্থিতি পঞ্জীয়ন',
        'বিশুদ্ধ খোৱাপানী আৰু বিকল্প বিদ্যুৎ ব্যৱস্থা',
        'পুৱা আৰু সন্ধিয়াৰ নিয়মিত অধ্যয়ন সময়সূচী',
        'প্ৰাথমিক চিকিৎসা আৰু জৰুৰী স্বাস্থ্য সহায়',
      ],
    },
    {
      id: 'hf-girls',
      wing: 'Girls',
      titleEn: 'Girls Hostel Wing (Sample)',
      titleAs: 'ছোৱালীৰ হোষ্টেল ভৱন (নমুনা)',
      summaryEn:
        'Secure, enclosed residential wing supervised by female residential staff, offering clean shared rooms, dining facility, and quiet study space.',
      summaryAs:
        'মহিলা আৱাসিক কৰ্মচাৰীৰ তত্ত্বাৱধানত সুৰক্ষিত আবদ্ধ ভৱন, পৰিষ্কাৰ কোঠা, ভোজনালয় আৰু নিৰিবিলি অধ্যয়ন কক্ষ।',
      featuresEn: [
        'Dedicated female supervision & restricted visitor entry',
        'Clean sanitary facilities & safe drinking water',
        'Dedicated indoor recreation and quiet study room',
        'Parent-approved gate pass system for weekend/holiday leave',
      ],
      featuresAs: [
        'মহিলা তত্ত্বাৱধায়ক আৰু সংৰক্ষিত দৰ্শনাৰ্থী প্ৰৱেশ ব্যৱস্থা',
        'পৰিষ্কাৰ শৌচালয় আৰু বিশুদ্ধ খোৱাপানী',
        'আভ্যন্তৰীণ ক্ৰীড়া আৰু শান্ত অধ্যয়ন কোঠা',
        'অভিভাৱকৰ অনুমোদিত ছুটী আৰু গেট পাছ ব্যৱস্থা',
      ],
    },
  ],
  visitingHoursEn: 'Sundays & Gazetted Holidays: 10:00 AM to 4:00 PM (with valid Guardian ID)',
  visitingHoursAs: 'দেওবাৰ আৰু চৰকাৰী বন্ধৰ দিন: পুৱা ১০:০০ বজাৰ পৰা আবেলি ৪:০০ বজালৈ (বৈধ অভিভাৱক পৰিচয়-পত্ৰসহ)',
  visitingNoteEn:
    'Only parents or authorised local guardians listed at admission may visit students at the designated visitor lounge. Weekday visits require prior permission from the school office.',
  visitingNoteAs:
    'কেৱল নামভৰ্তিৰ সময়ত পঞ্জীভুক্ত পিতৃ-মাতৃ বা অনুমোদিত অভিভাৱকে নিৰ্দিষ্ট দৰ্শনাৰ্থী কক্ষত সাক্ষাৎ কৰিব পাৰিব। কাৰ্যদিবসত সাক্ষাতৰ বাবে কাৰ্যালয়ৰ আগতীয়া অনুমতি প্ৰয়োজন।',
  feeInfoNoteEn:
    'Hostel boarding, lodging, and mess charges are announced session-wise in the official admission prospectus. All hostel fees are payable at the school office counter against an official receipt (no online personal transfers).',
  feeInfoNoteAs:
    'হোষ্টেলৰ থকা-খোৱাৰ মাচুল প্ৰতি শিক্ষাবৰ্ষৰ আৰম্ভণিতে আনুষ্ঠানিক বিৱৰণ পত্ৰত প্ৰকাশ কৰা হয়। সকলো হোষ্টেল মাচুল বিদ্যালয়ৰ কাৰ্যালয়ত আনুষ্ঠানিক ৰচিদৰ বিনিময়ত জমা দিব লাগিব।',
  rules: [
    {
      id: 'hr-1',
      textEn: 'Residents must follow the daily wake-up, prayer, meal, study, and lights-out timings strictly.',
      textAs: 'আৱাসীসকলে দৈনিক শোৱাৰ পৰা উঠা, প্ৰাৰ্থনা, আহাৰ, অধ্যয়ন আৰু লাইট বন্ধৰ সময়সূচী কঠোৰভাৱে মানি চলিব লাগিব।',
    },
    {
      id: 'hr-2',
      textEn: 'Leaving the hostel campus requires a written gate pass approved after guardian verification.',
      textAs: 'হোষ্টেল চৌহদৰ বাহিৰলৈ যাবলৈ অভিভাৱকৰ সন্মতিসহ লিখিত গেট পাছ বাধ্যতামূলক।',
    },
    {
      id: 'hr-3',
      textEn: 'Mobile phones, expensive gadgets, and electrical heating appliances are not permitted inside rooms.',
      textAs: 'কোঠাৰ ভিতৰত ম’বাইল ফোন, দামী সামগ্ৰী আৰু বৈদ্যুতিক হিটাৰ আদি ব্যৱহাৰ সম্পূৰ্ণ নিষেধ।',
    },
    {
      id: 'hr-4',
      textEn: 'Keep rooms, corridors, and dining halls clean; damage to hostel property will be billed to the resident.',
      textAs: 'কোঠা, বাৰান্দা আৰু ভোজনালয় পৰিষ্কাৰ-পৰিচ্ছন্ন ৰাখক; হোষ্টেলৰ সম্পত্তি ক্ষতি কৰিলে ক্ষতিপূৰণ দিব লাগিব।',
    },
    {
      id: 'hr-5',
      textEn: 'Respect fellow residents and staff; ragging or bullying in any form leads to immediate expulsion.',
      textAs: 'সহপাঠী আৰু কৰ্মচাৰীক সন্মান জনাওক; যিকোনো ধৰণৰ ৰেগিং বা অসদাচৰণৰ বাবে তৎক্ষণাত বহিষ্কাৰ কৰা হ’ব।',
    },
  ],
  isSample: true,
};

/**
 * SAMPLE / MOCK WEEKLY HOSTEL MESS MENU (VITE_API_MODE=mock).
 */
export const SAMPLE_MESS_MENU: MessMenuRecord = {
  effectiveNoteEn: 'Sample weekly menu — seasonal vegetables and fruit items may vary.',
  effectiveNoteAs: 'নমুনা সাপ্তাহিক খাদ্য তালিকা — বতৰ অনুসাৰে শাক-পাচলি আৰু ফলমূল সলনি হ’ব পাৰে।',
  timingsEn: 'Breakfast: 7:30 AM · Lunch: 1:15 PM · Evening Snacks: 5:00 PM · Dinner: 8:15 PM',
  timingsAs: 'জলপান: পুৱা ৭:৩০ · দুপৰীয়া: ১:১৫ · আবেলি: ৫:০০ · নিশা: ৮:১৫',
  days: [
    {
      id: 'mm-mon',
      dayEn: 'Monday',
      dayAs: 'সোমবাৰ',
      breakfast: 'Luchi / Roti, Aloo Sabzi, Tea / Milk',
      lunch: 'Steamed Rice, Masoor Dal, Seasonal Sabzi, Salad',
      snacks: 'Chira-Doi / Muri & Seasonal Fruit',
      dinner: 'Rice / Roti, Moong Dal, Mixed Veg Curry',
    },
    {
      id: 'mm-tue',
      dayEn: 'Tuesday',
      dayAs: 'মঙলবাৰ',
      breakfast: 'Poha with Peanuts, Boiled Gram, Tea / Milk',
      lunch: 'Steamed Rice, Arhar Dal, Aloo Pitika, Bhaji',
      snacks: 'Biscuits & Warm Milk / Tea',
      dinner: 'Rice / Roti, Dal Tadka, Paneer / Soya Curry',
    },
    {
      id: 'mm-wed',
      dayEn: 'Wednesday',
      dayAs: 'বুধবাৰ',
      breakfast: 'Paratha, Chana Ghugni, Tea / Milk',
      lunch: 'Steamed Rice, Dal, Fish / Paneer Curry (Alt.), Khar',
      snacks: 'Suji Halwa / Puffed Rice Mix',
      dinner: 'Rice / Roti, Masoor Dal, Cabbage-Peas Sabzi',
    },
    {
      id: 'mm-thu',
      dayEn: 'Thursday',
      dayAs: 'বৃহস্পতিবাৰ',
      breakfast: 'Khichdi / Upma, Pickle, Tea / Milk',
      lunch: 'Steamed Rice, Veg Dal, Pumpkin Sabzi, Papad',
      snacks: 'Sprouts Chaat / Banana & Tea',
      dinner: 'Roti / Rice, Rajma / Chana Dal, Jeera Aloo',
    },
    {
      id: 'mm-fri',
      dayEn: 'Friday',
      dayAs: 'শুক্ৰবাৰ',
      breakfast: 'Bread-Butter / Roti, Boiled Egg or Banana, Milk',
      lunch: 'Steamed Rice, Masoor Dal, Egg / Paneer Curry, Salad',
      snacks: 'Bread Pakora / Light Snacks & Tea',
      dinner: 'Rice / Roti, Moong Dal, Bottle Gourd Sabzi',
    },
    {
      id: 'mm-sat',
      dayEn: 'Saturday',
      dayAs: 'শনিবাৰ',
      breakfast: 'Aloo Paratha, Curd / Chutney, Tea / Milk',
      lunch: 'Veg Khichdi, Labra (Mixed Veg), Papad, Chutney',
      snacks: 'Roasted Chana / Biscuits & Tea',
      dinner: 'Rice / Roti, Dal Fry, Bhindi / Seasonal Sabzi',
    },
    {
      id: 'mm-sun',
      dayEn: 'Sunday',
      dayAs: 'দেওবাৰ',
      breakfast: 'Puri, Chana Masala, Tea / Milk',
      lunch: 'Special Pulao / Rice, Dal, Chicken / Paneer Curry, Sweet',
      snacks: 'Seasonal Fruit & Light Tea',
      dinner: 'Light Rice / Roti, Moong Dal, Aloo-Matar Sabzi',
    },
  ],
  isSample: true,
};

/**
 * SAMPLE / MOCK WELCOME BANNER MESSAGE (VITE_API_MODE=mock).
 * Used on the Home page below the hero row via getWelcomeMessage().
 */
export const SAMPLE_WELCOME_MESSAGE: WelcomeMessageRecord = {
  headingAs: 'সুস্বাগতম',
  headingEn: 'Welcome',
  messageAs:
    'গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাটলৈ আপোনাক আন্তৰিক স্বাগতম। জ্ঞান, চৰিত্ৰ আৰু সংস্কাৰৰ পথেৰে আগবাঢ়ি যাওক আমাৰ সৈতে।',
  messageEn:
    'Welcome to Gopinath Bordoloi Sr. Sec. School, Paglahat. Walk with us on the path of knowledge, character and values.',
  showButtons: false,
  isSample: true,
};

/**
 * SAMPLE / MOCK SCHOOL MOTTOS (VITE_API_MODE=mock ONLY).
 * Used in the Home Welcome Banner right zone via getSchoolMottos().
 * In rest mode, values come from ERP Website Settings.
 */
export const SAMPLE_SCHOOL_MOTTOS: SchoolMottoRecord[] = [
  {
    as: 'জ্ঞানেৰে আলোকিত হওক জীৱন',
    en: 'Light up life with knowledge',
  },
  {
    as: 'শিক্ষাই শক্তি, চৰিত্ৰই সম্পদ',
    en: 'Education is strength, character is wealth',
  },
  {
    as: 'মূল্যবোধেৰে শিকক, গৌৰৱেৰে আগবাঢ়ক',
    en: 'Learn with values, grow with pride',
  },
];
