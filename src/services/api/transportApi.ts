import {
  ApiAuthError,
  assertMockMode,
  mockDelay,
  readLocalJson,
  sanitizeText,
  writeLocalJson,
} from './client';
import { SAMPLE_STUDENT_TRANSPORT } from './mockConfig';
import {
  SAMPLE_TRANSPORT_ROUTES,
  SAMPLE_TRANSPORT_RULES,
} from './mockContentSample';
import { getCurrentStudentSession } from './studentApi';

export interface TransportStopRecord {
  id: string;
  name: string;
  pickupTime: string;
  dropTime: string;
}

/**
 * STRICT PRIVACY: Public route records contain ZERO driver names,
 * attendant names, or personal phone numbers.
 */
export interface PublicTransportRouteRecord {
  id: string;
  routeNo: string;
  routeName: string;
  vehicleNumber: string;
  startTime: string;
  endTime: string;
  stops: TransportStopRecord[];
  isSample?: boolean;
}

export interface TransportRuleItem {
  id: string;
  textEn: string;
  textAs: string;
}

export type StudentTransportStatus = 'Active' | 'Pending' | 'Suspended';

export interface StudentTransportRecord {
  admissionNo: string;
  routeNo: string;
  routeName: string;
  stopName: string;
  pickupTime: string;
  dropTime: string;
  vehicleNumber: string;
  status: StudentTransportStatus;
  feeDueAmount: number;
  feeCurrency: string;
  feeNoteEn: string;
  feeNoteAs: string;
  isSample?: boolean;
}

const STORAGE_KEYS = {
  routes: 'gbss_transport_mock_routes_v1',
  rules: 'gbss_transport_mock_rules_v1',
  student: 'gbss_transport_mock_student_v1',
} as const;

function sanitizePublicRoute(
  raw: PublicTransportRouteRecord
): PublicTransportRouteRecord {
  return {
    id: sanitizeText(raw.id, 60),
    routeNo: sanitizeText(raw.routeNo, 24),
    routeName: sanitizeText(raw.routeName, 140),
    vehicleNumber: sanitizeText(raw.vehicleNumber, 40),
    startTime: sanitizeText(raw.startTime, 24),
    endTime: sanitizeText(raw.endTime, 24),
    stops: Array.isArray(raw.stops)
      ? raw.stops.map((st) => ({
          id: sanitizeText(st.id, 40),
          name: sanitizeText(st.name, 120),
          pickupTime: sanitizeText(st.pickupTime, 24),
          dropTime: sanitizeText(st.dropTime, 24),
        }))
      : [],
    isSample: Boolean(raw.isSample),
  };
}

function requireStudentSession() {
  const session = getCurrentStudentSession();
  if (!session) {
    throw new ApiAuthError('Your session has expired. Please log in again.');
  }
  return session;
}

/**
 * Public: returns school transport routes & stop timings.
 * Never exposes driver names or personal phone numbers.
 */
export async function getTransportRoutes(): Promise<PublicTransportRouteRecord[]> {
  assertMockMode('getTransportRoutes');
  await mockDelay(120);
  const stored = readLocalJson<PublicTransportRouteRecord[] | null>(
    STORAGE_KEYS.routes,
    null
  );
  const base = Array.isArray(stored) ? stored : SAMPLE_TRANSPORT_ROUTES;
  if (!Array.isArray(stored)) {
    writeLocalJson(STORAGE_KEYS.routes, SAMPLE_TRANSPORT_ROUTES);
  }
  return base.map(sanitizePublicRoute);
}

/**
 * Public: returns bilingual transport rules & safety instructions.
 */
export async function getTransportRules(): Promise<TransportRuleItem[]> {
  assertMockMode('getTransportRules');
  await mockDelay(60);
  const stored = readLocalJson<TransportRuleItem[] | null>(STORAGE_KEYS.rules, null);
  const base = Array.isArray(stored) ? stored : SAMPLE_TRANSPORT_RULES;
  if (!Array.isArray(stored)) {
    writeLocalJson(STORAGE_KEYS.rules, SAMPLE_TRANSPORT_RULES);
  }
  return base.map((r) => ({
    id: sanitizeText(r.id, 40),
    textEn: sanitizeText(r.textEn, 280),
    textAs: sanitizeText(r.textAs, 280),
  }));
}

/**
 * Protected: returns the authenticated student's transport assignment,
 * or null if transport is not assigned.
 */
export async function getMyTransport(): Promise<StudentTransportRecord | null> {
  assertMockMode('getMyTransport');
  await mockDelay(140);
  const session = requireStudentSession();
  const stored = readLocalJson<StudentTransportRecord[] | null>(
    STORAGE_KEYS.student,
    null
  );
  const base = Array.isArray(stored) ? stored : SAMPLE_STUDENT_TRANSPORT;
  if (!Array.isArray(stored)) {
    writeLocalJson(STORAGE_KEYS.student, SAMPLE_STUDENT_TRANSPORT);
  }
  const match = base.find(
    (rec) => rec.admissionNo.toUpperCase() === session.admissionNo.toUpperCase()
  );
  if (!match) return null;

  const safeStatus: StudentTransportStatus =
    match.status === 'Pending' || match.status === 'Suspended'
      ? match.status
      : 'Active';

  return {
    admissionNo: sanitizeText(match.admissionNo, 40),
    routeNo: sanitizeText(match.routeNo, 24),
    routeName: sanitizeText(match.routeName, 140),
    stopName: sanitizeText(match.stopName, 120),
    pickupTime: sanitizeText(match.pickupTime, 24),
    dropTime: sanitizeText(match.dropTime, 24),
    vehicleNumber: sanitizeText(match.vehicleNumber, 40),
    status: safeStatus,
    feeDueAmount: Math.max(0, Number(match.feeDueAmount) || 0),
    feeCurrency: sanitizeText(match.feeCurrency || 'INR', 10),
    feeNoteEn: sanitizeText(match.feeNoteEn || 'Pay at school office', 160),
    feeNoteAs: sanitizeText(
      match.feeNoteAs || 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক',
      160
    ),
    isSample: Boolean(match.isSample),
  };
}
