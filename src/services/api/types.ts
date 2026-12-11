export type ApiMode = 'mock' | 'rest';

export type AdmissionStatusFlag = 'Open' | 'Closed';

export type ApplicationReviewStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Approved'
  | 'Rejected'
  | 'On Hold';

export interface BilingualText {
  en: string;
  as: string;
}

export interface AdmissionYearlyFeeHead {
  id?: string;
  name: string;
  amount: number;
}

export interface AdmissionYearlyFeeResponse {
  feeSet: boolean;
  session: string;
  classId: string;
  className?: string;
  heads: AdmissionYearlyFeeHead[];
  totalYearlyFee: number | null;
  payableAtAdmission: number | null;
  updatedAt: string | null;
}

export interface AdmissionClassOption {
  id: string;
  name: string;
  nameEn: string;
  nameAs: string;
  stageEn: string;
  stageAs: string;
  open?: boolean;
  seatsFull?: boolean;
  totalSeats?: number | null;
  availableSeats?: number | null;
  status: AdmissionStatusFlag;
  requiresStream: boolean;
  streams?: string[];
  minAgeYears?: number;
  maxAgeYears?: number;
}

export interface RequiredDocConfig {
  id: string;
  labelEn: string;
  labelAs: string;
  required: boolean;
  acceptTypes: ('image' | 'pdf')[];
  hintEn?: string;
  hintAs?: string;
}

export interface AdmissionHelplineConfig {
  email: string;
  phones: string[];
  timingsEn: string;
  timingsAs: string;
}

export interface StructuredAddress {
  village: string;
  post_office: string;
  police_station: string;
  district: string;
  state: string;
  pin_code: string | null;
}

export interface AdmissionConfig {
  schoolNameEn: string;
  schoolNameAs: string;
  schoolPlaceSuffix: string;
  addressEn: string;
  addressAs: string;
  udiseCode: string;
  affiliationText: string;
  logoUrl: string;
  session: string;
  status: AdmissionStatusFlag;
  closedMessageEn: string;
  closedMessageAs: string;
  lastDate: string;
  instructions: BilingualText[];
  classes: AdmissionClassOption[];
  requiredDocuments: RequiredDocConfig[];
  districtSuggestions?: string[];
  helpline: AdmissionHelplineConfig;
  fileLimits: {
    photoMaxBytes: number;
    imageMaxBytes: number;
    pdfMaxBytes: number;
  };
}

export interface UploadedFilePayload {
  id: string;
  docId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
}

export interface AdmissionDraftData {
  step: number;
  // Step 1: Class
  classId: string;
  stream: string;
  // Step 2: Student
  studentName: string;
  gender: '' | 'Male' | 'Female' | 'Other';
  dob: string;
  bloodGroup: string;
  religion: string;
  category: '' | 'General' | 'OBC' | 'MOBC' | 'SC' | 'ST(P)' | 'ST(H)' | 'EWS';
  nationality: string;
  photo: UploadedFilePayload | null;
  // Step 3: Parents
  fatherName: string;
  fatherOccupation: string;
  fatherMobile: string;
  motherName: string;
  motherOccupation: string;
  guardianName: string;
  email: string;
  alternateMobile: string;
  // Step 4: Address (structured)
  current_address: StructuredAddress;
  sameAsCurrent: boolean;
  permanent_address: StructuredAddress;
  // Legacy string fields retained optional for backward-compatible localStorage migration
  currentAddress?: string;
  permanentAddress?: string;
  pinCode?: string;
  district?: string;
  state?: string;
  // Step 5: Previous School & Documents
  previousSchoolName: string;
  previousClass: string;
  tcNumber: string;
  documents: Record<string, UploadedFilePayload>;
  // Step 6: Review
  declarationAccepted: boolean;
}

export interface SubmitApplicationInput {
  session: string;
  classId: string;
  className: string;
  stream?: string;
  studentName: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  bloodGroup?: string;
  religion?: string;
  category?: string;
  nationality: string;
  photo: UploadedFilePayload;
  fatherName: string;
  fatherOccupation?: string;
  fatherMobile: string;
  motherName: string;
  motherOccupation?: string;
  guardianName?: string;
  email?: string;
  alternateMobile?: string;
  current_address: StructuredAddress;
  permanent_address: StructuredAddress;
  sameAsCurrent?: boolean;
  currentAddress: string;
  permanentAddress: string;
  pinCode: string | null;
  district: string;
  state: string;
  previousSchoolName?: string;
  previousClass?: string;
  tcNumber?: string;
  documents: UploadedFilePayload[];
  declarationAccepted: boolean;
  captchaToken: string;
}

export interface SubmittedApplication {
  applicationNo: string;
  submittedAt: string;
  status: ApplicationReviewStatus;
  statusUpdatedAt: string;
  rejectReason?: string;
  holdNote?: string;
  approvedClass?: string;
  approvedSection?: string;
  approvedAdmissionNo?: string;
  duplicateWarning?: boolean;
  linkedTwinApplicationNo?: string;
  twinNote?: string;
  yearlyFee?: AdmissionYearlyFeeResponse | null;
  data: Omit<SubmitApplicationInput, 'captchaToken'>;
}

export interface SubmitApplicationResult {
  applicationNo: string;
  submittedAt: string;
  status: ApplicationReviewStatus;
  duplicateWarning: boolean;
  acknowledgement: SubmittedApplication;
}

export interface DuplicateMatchSummary {
  applicationNo: string;
  studentName: string;
  className: string;
  session: string;
  submittedAt: string;
}

export interface DuplicateCheckInput {
  studentName: string;
  dob: string;
  fatherMobile: string;
  session?: string;
  source?: 'parents_step' | 'review_step';
  captchaToken?: string | null;
}

export interface DuplicateCheckResult {
  duplicate: boolean;
  match?: DuplicateMatchSummary;
  requiresCaptcha?: boolean;
  staffTwinOverrideActive?: boolean;
}

export interface DuplicateAttemptLog {
  id: string;
  attemptedAt: string;
  studentName: string;
  dob: string;
  maskedMobile: string;
  session: string;
  matchedApplicationNo: string;
  source: 'parents_step' | 'review_step' | 'submit';
  ipAddress?: string;
}

export interface StaffTwinException {
  id: string;
  studentNameNormalized: string;
  dob: string;
  fatherMobile: string;
  session: string;
  primaryApplicationNo: string;
  note: string;
  createdAt: string;
  usedApplicationNo?: string;
}

export interface DuplicateHintResult {
  possibleDuplicate: boolean;
  matchingApplicationNos: string[];
  match?: DuplicateMatchSummary;
}

export interface TrackApplicationInput {
  applicationNo: string;
  mobile: string;
}

export interface TrackApplicationTimelineStep {
  key: 'Submitted' | 'Under Review' | 'Decision';
  labelEn: string;
  labelAs: string;
  completed: boolean;
  active: boolean;
  date?: string;
  outcome?: 'Approved' | 'Rejected' | 'On Hold';
}

export interface TrackApplicationResult {
  found: boolean;
  applicationNo?: string;
  studentName?: string;
  appliedClass?: string;
  stream?: string;
  session?: string;
  submittedAt?: string;
  status?: ApplicationReviewStatus;
  statusUpdatedAt?: string;
  rejectReason?: string;
  holdNote?: string;
  approvedClass?: string;
  approvedSection?: string;
  approvedAdmissionNo?: string;
  nextStepEn?: string;
  nextStepAs?: string;
  timeline?: TrackApplicationTimelineStep[];
  message?: string;
}

export interface PrintApplicationResult {
  found: boolean;
  application?: SubmittedApplication;
  message?: string;
}

// ---------------- STUDENT PORTAL TYPES ----------------
export interface StudentLoginInput {
  admissionNo: string;
  password: string;
}

export interface StudentSession {
  token: string;
  admissionNo: string;
  studentName: string;
  className: string;
  section: string;
  rollNo: string;
  session: string;
  photoUrl: string;
  loginAt: number;
  lastActivityAt: number;
}

export interface StudentLoginResult {
  success: boolean;
  session: StudentSession;
}

export interface StudentProfileData {
  admissionNo: string;
  studentName: string;
  className: string;
  section: string;
  rollNo: string;
  session: string;
  dob: string;
  gender: string;
  bloodGroup: string;
  category: string;
  fatherName: string;
  motherName: string;
  guardianMobile: string;
  email: string;
  address: string;
  photoUrl: string;
}

export interface StudentFeeDueItem {
  id: string;
  title: string;
  period: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'Due' | 'Partial' | 'Paid' | 'Verification Pending';
  upiReference?: string;
  submittedAt?: string;
}

export interface StudentFeesData {
  published: boolean;
  currency: string;
  totalDue: number;
  totalPaid: number;
  schoolUpiId?: string;
  paymentNoteEn: string;
  paymentNoteAs: string;
  items: StudentFeeDueItem[];
}

export interface SubmitFeeRefInput {
  feeItemId: string;
  mode: 'School Office' | 'UPI Reference';
  referenceNo: string;
  remarks?: string;
}

export interface AdmitCardSubjectRow {
  code: string;
  subject: string;
  examDate: string;
  timeSlot: string;
}

export interface AdmitCardData {
  published: boolean;
  examTitle?: string;
  session?: string;
  rollNo?: string;
  registrationNo?: string;
  examCentre?: string;
  instructions?: string[];
  subjects?: AdmitCardSubjectRow[];
}

export interface ResultSubjectRow {
  subject: string;
  maxMarks: number;
  passMarks: number;
  obtainedMarks: number;
  grade: string;
}

export interface StudentResultData {
  published: boolean;
  examTitle?: string;
  session?: string;
  publishedDate?: string;
  totalMax?: number;
  totalObtained?: number;
  percentage?: number;
  overallGrade?: string;
  resultStatus?: 'Passed' | 'Promoted' | 'Compartmental' | 'Withheld';
  remarks?: string;
  subjects?: ResultSubjectRow[];
}

export interface MarksheetData extends StudentResultData {
  marksheetNo?: string;
  attendanceDays?: number;
  totalWorkingDays?: number;
  principalRemark?: string;
}

export interface StudentNoticeItem {
  id: string;
  titleEn: string;
  titleAs: string;
  bodyEn: string;
  bodyAs: string;
  date: string;
  category: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResult {
  success: boolean;
  message: string;
}

export interface AdmissionApiAdapter {
  getAdmissionConfig(): Promise<AdmissionConfig>;
  checkDuplicate(input: DuplicateCheckInput): Promise<DuplicateCheckResult>;
  checkDuplicateHint(
    studentName: string,
    dob: string,
    fatherMobile: string
  ): Promise<DuplicateHintResult>;
  submitApplication(input: SubmitApplicationInput): Promise<SubmitApplicationResult>;
  getSubmittedAcknowledgement(applicationNo: string): Promise<SubmittedApplication | null>;
  trackApplication(input: TrackApplicationInput): Promise<TrackApplicationResult>;
  getApplicationForPrint(input: TrackApplicationInput): Promise<PrintApplicationResult>;
}

export interface StudentApiAdapter {
  studentLogin(input: StudentLoginInput): Promise<StudentLoginResult>;
  studentLogout(): Promise<{ success: boolean }>;
  getStudentProfile(): Promise<StudentProfileData>;
  getStudentFees(): Promise<StudentFeesData>;
  submitFeePaymentReference(input: SubmitFeeRefInput): Promise<StudentFeesData>;
  getAdmitCard(): Promise<AdmitCardData>;
  getResult(): Promise<StudentResultData>;
  getMarksheet(): Promise<MarksheetData>;
  getStudentNotices(): Promise<StudentNoticeItem[]>;
  changePassword(input: ChangePasswordInput): Promise<ChangePasswordResult>;
}

export type CertificateType =
  | 'Transfer Certificate'
  | 'Bonafide'
  | 'Character'
  | 'ID Card duplicate';

export type CertificateRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Issued';

export interface CertificateRequestRecord {
  id: string;
  requestNo: string;
  admissionNo: string;
  type: CertificateType;
  purpose: string;
  copies: number;
  requestedAt: string;
  updatedAt: string;
  status: CertificateRequestStatus;
  rejectReason?: string;
  certificateNo?: string;
  /**
   * Mock flag allowing digital PDF download.
   * Strictly permitted ONLY for Issued 'Bonafide' and 'Character' certificates.
   * 'Transfer Certificate' and 'ID Card duplicate' are always collected at school office.
   */
  downloadAllowed: boolean;
  officeMessage: string;
  isSample?: boolean;
}

export interface RequestCertificatePayload {
  type: CertificateType;
  purpose: string;
  copies: number;
  confirmed: boolean;
}

export interface CertificateDownloadResult {
  requestId: string;
  requestNo: string;
  certificateNo: string;
  type: 'Bonafide' | 'Character';
  fileName: string;
  mimeType: 'application/pdf';
  dataUrl: string;
}

export interface CertificateApiAdapter {
  requestCertificate(payload: RequestCertificatePayload): Promise<CertificateRequestRecord>;
  listMyCertificateRequests(): Promise<CertificateRequestRecord[]>;
  getCertificateDownload(requestId: string): Promise<CertificateDownloadResult>;
}

