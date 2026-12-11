export type Language = 'en' | 'as';

export interface SchoolClassItem {
  id: string;
  nameEn: string;
  nameAs: string;
  stage: string;
}

export type CmsPublishStatus = 'draft' | 'published' | 'scheduled';

export interface AnnouncementItem {
  id: string;
  textEn: string;
  textAs: string;
  date: string;
  linkUrl?: string;
  openInNewTab?: boolean;
  order?: number;
  status?: CmsPublishStatus;
  visible?: boolean;
  scheduledAt?: string | null;
}

export interface ManagementMember {
  id: string;
  name: string;
  roleEn: string;
  roleAs: string;
}

export interface AcademicCalendarEvent {
  id: string;
  date: string;
  titleEn: string;
  titleAs: string;
  category: string;
}

export interface AdmissionStep {
  id: string;
  stepNumber: number;
  titleEn: string;
  titleAs: string;
  descriptionEn: string;
  descriptionAs: string;
}

export interface RequiredDocumentItem {
  id: string;
  titleEn: string;
  titleAs: string;
  mandatory: boolean;
}

export interface NoticeItem {
  id: string;
  titleEn: string;
  titleAs: string;
  descriptionEn: string;
  descriptionAs: string;
  date: string;
  category:
    | 'Admission'
    | 'Exam'
    | 'Holiday'
    | 'Result'
    | 'General'
    | 'Notice'
    | 'Event'
    | 'Circular';
  pdfUrl?: string | null;
  attachmentUrl?: string | null;
  isNew?: boolean;
  newMarkedAt?: string | null;
  newExpiresAt?: string | null;
  pinned?: boolean;
  status?: CmsPublishStatus;
  visible?: boolean;
  scheduledAt?: string | null;
  source?: 'cms' | 'erp';
}

export type GalleryCategory = 'Academic' | 'Cultural' | 'Sports' | 'Celebrations';

export interface GalleryItem {
  id: string;
  titleEn: string;
  titleAs: string;
  category: GalleryCategory | string;
  subcategory?: string;
  imageUrl: string;
  uploadedAt: string;
  status?: CmsPublishStatus;
  visible?: boolean;
  scheduledAt?: string | null;
}

export interface VisionMissionCard {
  id: string;
  number: string;
  icon: 'compass' | 'book' | 'target' | 'shield' | 'leaf' | 'globe';
  titleEn: string;
  titleAs: string;
  descriptionEn: string;
  descriptionAs: string;
}

export interface CampusLifeSlot {
  titleEn: string;
  titleAs: string;
  descriptionEn: string;
  descriptionAs: string;
  imageUrl: string | null;
}

export interface CampusLifeSection {
  tour: CampusLifeSlot;
  greenCampus: CampusLifeSlot;
  ecoWaste: CampusLifeSlot;
}

export interface SpecialCelebration {
  kickerEn: string;
  kickerAs: string;
  titleEn: string;
  titleAs: string;
  date: string;
  descriptionEn: string;
  descriptionAs: string;
  imageUrl: string | null;
}

export interface FacultyMember {
  id: string;
  name: string;
  designationEn: string;
  designationAs: string;
  department: string;
  qualification: string;
  photoUrl?: string | null;
}

export type HeroSlideFitMode = 'cover' | 'contain';

export interface HeroFaceBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  count: number;
}

export interface HeroSlide {
  id: string;
  image: string;
  imageUrl?: string;
  title?: string;
  titleEn?: string;
  titleAs?: string;
  caption?: string;
  captionEn?: string;
  captionAs?: string;
  order: number;
  active: boolean;
  focalX?: number;
  focalY?: number;
  fitMode?: HeroSlideFitMode;
  faceBounds?: HeroFaceBounds | null;
  imageWidth?: number;
  imageHeight?: number;
  status?: CmsPublishStatus;
  scheduledAt?: string | null;
}

export type QuickLinkIconName =
  | 'Lock'
  | 'UserCheck'
  | 'FileCheck2'
  | 'Award'
  | 'Clock'
  | 'Calendar'
  | 'GraduationCap'
  | 'Download'
  | 'Bell'
  | 'Shield'
  | 'Bus'
  | 'Users'
  | 'BookOpen'
  | 'Sparkles'
  | 'MessageSquare'
  | 'Link2'
  | 'FileText'
  | 'KeyRound'
  | 'HelpCircle'
  | 'ClipboardList'
  | 'CreditCard'
  | 'CheckSquare'
  | 'Phone'
  | 'Building2'
  | 'Compass'
  | 'UserPlus'
  | 'AlertCircle';

export interface QuickLinkConfigItem {
  id: string;
  labelEn: string;
  labelAs: string;
  path: string;
  icon?: QuickLinkIconName;
  openInNewTab?: boolean;
  isNew?: boolean;
  order?: number;
  visible?: boolean;
  status?: CmsPublishStatus;
  scheduledAt?: string | null;
}

export interface NavMenuChildItem {
  id: string;
  labelEn: string;
  labelAs: string;
  descriptionEn?: string;
  descriptionAs?: string;
  path: string;
  icon?: QuickLinkIconName;
  openInNewTab?: boolean;
  isNew?: boolean;
  dividerBefore?: boolean;
  order?: number;
  visible?: boolean;
  status?: CmsPublishStatus;
  scheduledAt?: string | null;
}

export interface NavMenuItem {
  id: string;
  labelEn: string;
  labelAs: string;
  path?: string;
  openInNewTab?: boolean;
  order?: number;
  visible?: boolean;
  status?: CmsPublishStatus;
  scheduledAt?: string | null;
  children?: NavMenuChildItem[];
}

export interface VideoCardItem {
  id: string;
  titleEn: string;
  titleAs: string;
  youtubeUrl: string;
  thumbnailUrl?: string | null;
  status?: CmsPublishStatus;
  visible?: boolean;
  scheduledAt?: string | null;
}

export interface NewsEventItem {
  id: string;
  titleEn: string;
  titleAs: string;
  descriptionEn: string;
  descriptionAs: string;
  date: string;
  imageUrl?: string | null;
  galleryPhotos?: string[];
  status?: CmsPublishStatus;
  visible?: boolean;
  scheduledAt?: string | null;
}

export interface ImportantLinkItem {
  id: string;
  title: string;
  url: string;
  logoUrl?: string | null;
  order?: number;
  visible?: boolean;
  status?: CmsPublishStatus;
}

export interface DownloadDocItem {
  id: string;
  titleEn: string;
  titleAs: string;
  category?: string;
  session?: string;
  fileUrl: string | null;
  visible?: boolean;
  status?: CmsPublishStatus;
  scheduledAt?: string | null;
}

export interface CustomPageItem {
  id: string;
  slug: string;
  titleEn: string;
  titleAs: string;
  subtitleEn?: string;
  subtitleAs?: string;
  contentEn: string;
  contentAs: string;
  status: CmsPublishStatus;
  visible: boolean;
  scheduledAt?: string | null;
  updatedAt: string;
}

export interface AchievementRecord {
  id: string;
  session: string;
  studentName: string;
  streamOrSubject: string;
  rankBadge: string;
  photoUrl?: string | null;
  approved?: boolean;
  visible?: boolean;
}

export interface SiteContent {
  school: {
    nameEn: string;
    nameAs: string;
    shortNameEn: string;
    shortNameAs: string;
    locationEn: string;
    locationAs: string;
    taglineEn?: string;
    taglineAs?: string;
    session: string;
    affiliationNoteEn: string;
    affiliationNoteAs: string;
    boardAffiliation?: string;
    schoolCode?: string;
    udiseCode?: string;
    badgeLabel?: string;
    designedBy?: string;
    logoUrl: string | null;
    udiseLogoUrl?: string | null;
    assebLogoUrl?: string | null;
  };
  hero: {
    headlineEn: string;
    headlineAs: string;
    subheadlineEn: string;
    subheadlineAs: string;
    bannerImageUrl: string | null;
  };
  heroSlides?: HeroSlide[];
  quickLinksLeft?: QuickLinkConfigItem[];
  quickLinksRight?: QuickLinkConfigItem[];
  navMenu?: NavMenuItem[];
  glimpses?: VideoCardItem[];
  newsEvents?: NewsEventItem[];
  videoGallery?: VideoCardItem[];
  importantLinks?: ImportantLinkItem[];
  downloads?: DownloadDocItem[];
  customPages?: CustomPageItem[];
  announcements: AnnouncementItem[];
  principal: {
    name: string;
    designationEn: string;
    designationAs: string;
    photoUrl: string | null;
    messageEn: string;
    messageAs: string;
  };
  about: {
    historyEn: string;
    historyAs: string;
    visionEn: string;
    visionAs: string;
    missionEn: string;
    missionAs: string;
    management: ManagementMember[];
  };
  visionMissionCards?: VisionMissionCard[];
  campusLife?: CampusLifeSection;
  specialCelebration?: SpecialCelebration;
  academics: {
    classes: SchoolClassItem[];
    streamsNoteEn: string;
    streamsNoteAs: string;
    curriculumNoteEn: string;
    curriculumNoteAs: string;
    calendarEvents: AcademicCalendarEvent[];
  };
  admissions: {
    statusNoteEn: string;
    statusNoteAs: string;
    processSteps: AdmissionStep[];
    requiredDocuments: RequiredDocumentItem[];
  };
  notices: NoticeItem[];
  gallery: GalleryItem[];
  faculty: FacultyMember[];
  contact: {
    addressEn: string;
    addressAs: string;
    phone: string;
    email: string;
    helplineTitleEn?: string;
    helplineTitleAs?: string;
    helplineEmail?: string;
    helplinePhones?: string[];
    helplineNoteEn?: string;
    helplineNoteAs?: string;
    officeHoursEn: string;
    officeHoursAs: string;
    mapEmbedUrl: string;
    facebookPageUrl?: string;
    appDownloadUrl?: string;
    socialLinks: {
      facebook: string;
      youtube: string;
      instagram: string;
    };
  };
}

export type PortalRole = 'student' | 'guardian';

export interface LinkedStudentSummary {
  admissionNo: string;
  name: string;
  className: string;
  section?: string;
  rollNo?: string;
}

export interface PortalUserSession {
  portalId: string;
  role: PortalRole;
  displayName: string;
  maskedMobile: string;
  linkedStudents: LinkedStudentSummary[];
  activeAdmissionNo: string;
}

export interface StudentProfile {
  admissionNo: string;
  name: string;
  className: string;
  section?: string;
  rollNo?: string;
  dob?: string;
  guardianName?: string;
  guardianMobileMasked?: string;
  photoUrl?: string | null;
  session: string;
  transportEnabled?: boolean;
  transportRoute?: string;
  hostelEnabled?: boolean;
  hostelRoom?: string;
  libraryEnabled?: boolean;
  libraryBooksIssued?: number;
  applicationNo?: string;
}

export interface AttendanceDay {
  date: string; // YYYY-MM-DD
  status: 'P' | 'A' | 'L' | 'H';
  remark?: string;
}

export interface AttendanceResponse {
  connected: boolean;
  month: string; // YYYY-MM
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  percentage: number | null;
  days: AttendanceDay[];
}

export interface SubjectMark {
  subject: string;
  maxMarks: number;
  obtainedMarks: number;
  grade?: string;
  passStatus?: 'Pass' | 'Fail';
}

export interface ExamResultRecord {
  examId: string;
  examName: string;
  publishedDate: string;
  subjects: SubjectMark[];
  totalMax: number;
  totalObtained: number;
  percentage: number;
  divisionOrGrade?: string;
  remarks?: string;
}

export interface ResultsResponse {
  connected: boolean;
  exams: ExamResultRecord[];
}

export interface FeeInstallment {
  id: string;
  title: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'Paid' | 'Due' | 'Overdue' | 'Partial';
}

export interface FeeReceipt {
  receiptNo: string;
  date: string;
  amount: number;
  mode: string;
  description: string;
}

export interface FeesResponse {
  connected: boolean;
  currency: string;
  totalPaid: number | null;
  totalDue: number | null;
  totalOverdue: number | null;
  installments: FeeInstallment[];
  receipts: FeeReceipt[];
}

export interface TimetablePeriod {
  day: string;
  period: string;
  time: string;
  subject: string;
  teacher?: string;
}

export interface ExamRoutineItem {
  date: string;
  time: string;
  subject: string;
  room?: string;
}

export interface HomeworkItem {
  id: string;
  date: string;
  subject: string;
  title: string;
  description: string;
  dueDate?: string;
}

export interface TimetableResponse {
  connected: boolean;
  periods: TimetablePeriod[];
  examRoutine: ExamRoutineItem[];
  homework: HomeworkItem[];
}

export interface CertificateRequestItem {
  id: string;
  admissionNo: string;
  type: 'TC' | 'Bonafide';
  reason: string;
  requestedAt: string;
  status: 'Requested' | 'Under Review' | 'Ready for Collection' | 'Issued';
  remarks?: string;
}

export interface EnquiryPayload {
  type: 'admission' | 'contact';
  applicantName: string;
  guardianName?: string;
  applyingClass?: string;
  mobile: string;
  email?: string;
  message: string;
}

export type StaffRole = 'super_admin' | 'content_editor' | 'notice_writer';

export interface StaffUserSession {
  staffId: string;
  name: string;
  email: string;
  maskedMobile: string;
  role: StaffRole;
  twoFactorEnabled: boolean;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
  locked?: boolean;
}

export type CmsSectionKey =
  | 'notices'
  | 'announcements'
  | 'quickLinksLeft'
  | 'quickLinksRight'
  | 'heroSlides'
  | 'newsEvents'
  | 'gallery'
  | 'videoGallery'
  | 'glimpses'
  | 'downloads'
  | 'importantLinks'
  | 'customPages';

export interface CmsTrashItem {
  trashId: string;
  section: CmsSectionKey;
  title: string;
  deletedAt: string;
  expiresAt: string;
  deletedBy: string;
  item: Record<string, unknown>;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  staffId: string;
  staffName: string;
  role: StaffRole;
  action: string;
  section: string;
  itemTitle: string;
  summary: string;
}

export type EnquiryStatus = 'New' | 'Contacted' | 'Closed';

export interface CmsEnquiryItem {
  referenceId: string;
  type: 'admission' | 'contact' | string;
  applicantName: string;
  guardianName?: string;
  applyingClass?: string;
  mobile: string;
  email?: string;
  message: string;
  createdAt: string;
  syncedToErp: boolean;
  status: EnquiryStatus;
  staffNote?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CmsBootstrapPayload {
  user: StaffUserSession;
  integrations: {
    erpConnected: boolean;
    emailOtpConfigured: boolean;
    smsOtpConfigured: boolean;
  };
  siteContent: SiteContent;
  trash: CmsTrashItem[];
  enquiries: CmsEnquiryItem[];
  approvedAchievements: AchievementRecord[];
  users?: StaffUserSession[];
  activityLog?: ActivityLogEntry[];
}

export type AdmissionApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Documents Required'
  | 'Approved'
  | 'Rejected'
  | 'Waitlisted';

export type AdmissionPaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';

export type AdmissionDocumentType =
  | 'photo'
  | 'birth_certificate'
  | 'marksheet_tc'
  | 'other';

export interface OpenAdmissionClass {
  id: string;
  nameEn: string;
  nameAs?: string;
  stage?: string;
  requiresStream?: boolean;
  streams?: string[];
  seatsAvailable?: number | null;
}

export interface OpenClassesResponse {
  connected: boolean;
  activeSession: string;
  classes: OpenAdmissionClass[];
  message?: string;
}

export interface AdmissionFeeHead {
  name: string;
  amount: number;
}

export interface AdmissionFeeStructureResponse {
  connected: boolean;
  configured: boolean;
  currency: string;
  session: string;
  className: string;
  stream?: string;
  heads: AdmissionFeeHead[];
  totalAmount: number | null;
  message?: string;
}

export interface AdmissionDocumentRecord {
  docId: string;
  docType: AdmissionDocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  accessUrl: string;
}

export interface AdmissionStructuredAddressRecord {
  village: string;
  post_office: string;
  police_station: string;
  district: string;
  state: string;
  pin_code: string | null;
}

export interface AdmissionApplicationPayload {
  session: string;
  classId: string;
  className: string;
  stream?: string;
  studentName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other' | '';
  bloodGroup?: string;
  religionOrCategory?: string;
  nationality: string;
  aadhaar?: string;
  current_address?: AdmissionStructuredAddressRecord;
  permanent_address?: AdmissionStructuredAddressRecord;
  presentAddress: string;
  permanentAddress: string;
  previousSchool?: string;
  previousClass?: string;
  previousMarks?: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  guardianOccupation?: string;
  guardianMobile: string;
  guardianEmail?: string;
  guardianRelation: string;
  documents: AdmissionDocumentRecord[];
  otpToken: string;
  captchaId: string;
  captchaAnswer: string;
  consentAccepted: boolean;
}

export interface AdmissionApplicationRecord {
  applicationNo: string;
  session: string;
  classId: string;
  className: string;
  stream?: string;
  studentName: string;
  dob: string;
  gender: string;
  bloodGroup?: string;
  religionOrCategory?: string;
  nationality: string;
  aadhaarMasked?: string;
  current_address?: AdmissionStructuredAddressRecord;
  permanent_address?: AdmissionStructuredAddressRecord;
  presentAddress: string;
  permanentAddress: string;
  previousSchool?: string;
  previousClass?: string;
  previousMarks?: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  guardianOccupation?: string;
  guardianMobile: string;
  guardianEmail?: string;
  guardianRelation: string;
  documents: AdmissionDocumentRecord[];
  status: AdmissionApplicationStatus;
  remarks?: string;
  linkedTwinApplicationNo?: string;
  twinNote?: string;
  paymentStatus: AdmissionPaymentStatus;
  feeHeads: AdmissionFeeHead[];
  feeAmount: number | null;
  payableAtAdmission?: number | null;
  feeUpdatedAt?: string | null;
  paymentMode?: 'Online' | 'School Office' | null;
  transactionRef?: string | null;
  receiptNo?: string | null;
  paidAt?: string | null;
  syncedToErp: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdmissionReceiptData {
  receiptType: 'application';
  schoolNameEn: string;
  schoolNameAs: string;
  addressEn: string;
  helplinePhone?: string;
  udiseCode: string;
  logoUrl: string;
  applicationNo: string;
  session: string;
  submittedAt: string;
  studentName: string;
  dob: string;
  className: string;
  stream?: string;
  guardianName: string;
  guardianMobile: string;
  documents: Array<{ docId: string; docType: AdmissionDocumentType; originalName: string }>;
  photoUrl?: string | null;
  verifyUrl: string;
  note: string;
}

export interface FeePaymentReceiptData {
  receiptType: 'fee';
  schoolNameEn: string;
  schoolNameAs: string;
  addressEn: string;
  helplinePhone?: string;
  udiseCode: string;
  logoUrl: string;
  receiptNo: string | null;
  paymentStatus: AdmissionPaymentStatus;
  paidAt: string | null;
  applicationNo: string;
  session: string;
  studentName: string;
  className: string;
  stream?: string;
  guardianName: string;
  heads: AdmissionFeeHead[];
  totalAmount: number | null;
  payableAtAdmission?: number | null;
  feeUpdatedAt?: string | null;
  amountInWords: string;
  paymentMode: string;
  transactionRef: string;
  verifyUrl: string | null;
}

export interface PublicReceiptVerifyResult {
  valid: boolean;
  receiptType?: 'application' | 'fee';
  status?: string;
  studentInitials?: string;
  className?: string;
  amount?: number | null;
  issuedAt?: string;
  message?: string;
}

