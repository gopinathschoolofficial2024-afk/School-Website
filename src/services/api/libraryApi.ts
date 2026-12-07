import {
  ApiAuthError,
  ApiRateLimitError,
  ApiValidationError,
  assertMockMode,
  mockDelay,
  readLocalJson,
  sanitizeText,
  writeLocalJson,
} from './client';
import {
  SAMPLE_STUDENT_ISSUED_BOOKS,
  SAMPLE_STUDENT_LIBRARY_FINES,
} from './mockConfig';
import { SAMPLE_LIBRARY_BOOKS, SAMPLE_LIBRARY_INFO } from './mockContentSample';
import { getCurrentStudentSession } from './studentApi';

export type BookCategory =
  | 'Science'
  | 'Mathematics'
  | 'Literature'
  | 'History & Civics'
  | 'Assamese'
  | 'Reference'
  | 'Competitive Exams';

export const LIBRARY_BOOK_CATEGORIES: BookCategory[] = [
  'Science',
  'Mathematics',
  'Literature',
  'History & Civics',
  'Assamese',
  'Reference',
  'Competitive Exams',
];

export type BookAvailability = 'Available' | 'All copies issued';

/**
 * STRICT PRIVACY: Public catalog entries contain ZERO member or student data.
 */
export interface PublicBookRecord {
  id: string;
  title: string;
  author: string;
  category: BookCategory;
  language: string;
  shelfLocation: string;
  availability: BookAvailability;
  isSample?: boolean;
}

export interface SearchBooksParams {
  q?: string;
  category?: BookCategory | 'All';
  page?: number;
  pageSize?: number;
  captchaToken?: string | null;
}

export interface SearchBooksResult {
  items: PublicBookRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  query: string;
  category: string;
}

export interface LibraryRuleItem {
  id: string;
  textEn: string;
  textAs: string;
}

export interface LibraryInfoRecord {
  introEn: string;
  introAs: string;
  timingsEn: string;
  timingsAs: string;
  locationEn: string;
  locationAs: string;
  maxBooksPerStudent: number;
  loanPeriodDays: number;
  rules: LibraryRuleItem[];
  isSample?: boolean;
}

export interface IssuedBookRecord {
  id: string;
  admissionNo: string;
  bookTitle: string;
  author: string;
  accessionNo: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  isSample?: boolean;
}

export interface LibraryFineItem {
  id: string;
  bookTitle: string;
  reason: string;
  overdueDays: number;
  amount: number;
  status: 'Pending' | 'Paid';
  isSample?: boolean;
}

export interface StudentLibraryFinesData {
  currency: string;
  pendingAmount: number;
  noteEn: string;
  noteAs: string;
  items: LibraryFineItem[];
  isSample?: boolean;
}

const STORAGE_KEYS = {
  info: 'gbss_library_mock_info_v1',
  books: 'gbss_library_mock_books_v1',
  issued: 'gbss_library_mock_issued_v1',
  fines: 'gbss_library_mock_fines_v1',
} as const;

// Client-side rate-limit placeholder (mirror server-side IP rate limit on PHP backend)
const SEARCH_WINDOW_MS = 60_000;
const MAX_SEARCHES_PER_WINDOW = 20;
const recentSearchTimestamps: number[] = [];

function checkSearchRateLimit(): void {
  const now = Date.now();
  while (
    recentSearchTimestamps.length > 0 &&
    now - recentSearchTimestamps[0] > SEARCH_WINDOW_MS
  ) {
    recentSearchTimestamps.shift();
  }
  if (recentSearchTimestamps.length >= MAX_SEARCHES_PER_WINDOW) {
    throw new ApiRateLimitError(
      'Too many book searches in a short time. Please wait a minute and try again.'
    );
  }
  recentSearchTimestamps.push(now);
}

function sanitizePublicBook(raw: PublicBookRecord): PublicBookRecord {
  const safeCategory: BookCategory = LIBRARY_BOOK_CATEGORIES.includes(raw.category)
    ? raw.category
    : 'Reference';
  const safeAvailability: BookAvailability =
    raw.availability === 'All copies issued' ? 'All copies issued' : 'Available';
  return {
    id: sanitizeText(raw.id, 60),
    title: sanitizeText(raw.title, 180),
    author: sanitizeText(raw.author, 140),
    category: safeCategory,
    language: sanitizeText(raw.language, 40),
    shelfLocation: sanitizeText(raw.shelfLocation, 60),
    availability: safeAvailability,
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

export function computeDueStatus(dueDateIso: string): {
  state: 'overdue' | 'today' | 'upcoming';
  days: number;
} {
  const parts = dueDateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { state: 'upcoming', days: 0 };
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const due = new Date(parts[0], parts[1] - 1, parts[2]);
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0) {
    return { state: 'overdue', days: Math.abs(diffDays) };
  }
  if (diffDays === 0) {
    return { state: 'today', days: 0 };
  }
  return { state: 'upcoming', days: diffDays };
}

export async function getLibraryInfo(): Promise<LibraryInfoRecord> {
  assertMockMode('getLibraryInfo');
  await mockDelay(80);
  const stored = readLocalJson<LibraryInfoRecord | null>(STORAGE_KEYS.info, null);
  const src = stored || SAMPLE_LIBRARY_INFO;
  if (!stored) {
    writeLocalJson(STORAGE_KEYS.info, SAMPLE_LIBRARY_INFO);
  }
  return {
    introEn: sanitizeText(src.introEn, 600),
    introAs: sanitizeText(src.introAs, 600),
    timingsEn: sanitizeText(src.timingsEn, 200),
    timingsAs: sanitizeText(src.timingsAs, 200),
    locationEn: sanitizeText(src.locationEn, 160),
    locationAs: sanitizeText(src.locationAs, 160),
    maxBooksPerStudent: Math.max(1, Math.floor(Number(src.maxBooksPerStudent) || 2)),
    loanPeriodDays: Math.max(1, Math.floor(Number(src.loanPeriodDays) || 14)),
    rules: Array.isArray(src.rules)
      ? src.rules.map((r) => ({
          id: sanitizeText(r.id, 40),
          textEn: sanitizeText(r.textEn, 280),
          textAs: sanitizeText(r.textAs, 280),
        }))
      : [],
    isSample: Boolean(src.isSample),
  };
}

export async function searchBooks(
  params: SearchBooksParams = {}
): Promise<SearchBooksResult> {
  assertMockMode('searchBooks');
  checkSearchRateLimit();
  await mockDelay(180);

  const query = sanitizeText(params.q || '', 120);
  const category = params.category || 'All';
  const pageSize = Math.min(25, Math.max(1, Math.floor(Number(params.pageSize) || 10)));
  const requestedPage = Math.max(1, Math.floor(Number(params.page) || 1));

  if (!params.captchaToken || !sanitizeText(params.captchaToken, 120)) {
    throw new ApiValidationError(
      'Please complete the human verification checkbox before searching.'
    );
  }

  if (query.length > 0 && query.length < 3) {
    throw new ApiValidationError(
      'Please enter at least 3 characters to search by title or author.'
    );
  }

  if (query.length === 0 && category === 'All') {
    throw new ApiValidationError(
      'Enter at least 3 characters (title/author) or select a category to search.'
    );
  }

  const stored = readLocalJson<PublicBookRecord[] | null>(STORAGE_KEYS.books, null);
  const catalog = (Array.isArray(stored) ? stored : SAMPLE_LIBRARY_BOOKS).map(
    sanitizePublicBook
  );
  if (!Array.isArray(stored)) {
    writeLocalJson(STORAGE_KEYS.books, SAMPLE_LIBRARY_BOOKS);
  }

  const qLower = query.toLowerCase();
  const matched = catalog.filter((book) => {
    if (category !== 'All' && book.category !== category) return false;
    if (qLower) {
      return (
        book.title.toLowerCase().includes(qLower) ||
        book.author.toLowerCase().includes(qLower) ||
        book.category.toLowerCase().includes(qLower) ||
        book.language.toLowerCase().includes(qLower)
      );
    }
    return true;
  });

  const total = matched.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: matched.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
    query,
    category,
  };
}

export async function getMyIssuedBooks(): Promise<IssuedBookRecord[]> {
  assertMockMode('getMyIssuedBooks');
  await mockDelay(160);
  const session = requireStudentSession();
  const stored = readLocalJson<IssuedBookRecord[] | null>(STORAGE_KEYS.issued, null);
  const base = Array.isArray(stored) ? stored : SAMPLE_STUDENT_ISSUED_BOOKS;
  if (!Array.isArray(stored)) {
    writeLocalJson(STORAGE_KEYS.issued, SAMPLE_STUDENT_ISSUED_BOOKS);
  }
  return base
    .filter((b) => b.admissionNo.toUpperCase() === session.admissionNo.toUpperCase())
    .map((b) => ({
      id: sanitizeText(b.id, 60),
      admissionNo: sanitizeText(b.admissionNo, 40),
      bookTitle: sanitizeText(b.bookTitle, 180),
      author: sanitizeText(b.author, 140),
      accessionNo: sanitizeText(b.accessionNo, 40),
      issueDate: sanitizeText(b.issueDate, 16),
      dueDate: sanitizeText(b.dueDate, 16),
      isSample: Boolean(b.isSample),
    }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function getMyLibraryFines(): Promise<StudentLibraryFinesData> {
  assertMockMode('getMyLibraryFines');
  await mockDelay(150);
  requireStudentSession();
  const stored = readLocalJson<StudentLibraryFinesData | null>(STORAGE_KEYS.fines, null);
  const src = stored || SAMPLE_STUDENT_LIBRARY_FINES;
  if (!stored) {
    writeLocalJson(STORAGE_KEYS.fines, SAMPLE_STUDENT_LIBRARY_FINES);
  }
  const items: LibraryFineItem[] = Array.isArray(src.items)
    ? src.items.map((item) => ({
        id: sanitizeText(item.id, 60),
        bookTitle: sanitizeText(item.bookTitle, 180),
        reason: sanitizeText(item.reason, 200),
        overdueDays: Math.max(0, Math.floor(Number(item.overdueDays) || 0)),
        amount: Math.max(0, Number(item.amount) || 0),
        status: item.status === 'Paid' ? 'Paid' : 'Pending',
        isSample: Boolean(item.isSample),
      }))
    : [];

  const pendingAmount = items
    .filter((i) => i.status === 'Pending')
    .reduce((sum, i) => sum + i.amount, 0);

  return {
    currency: sanitizeText(src.currency || 'INR', 10),
    pendingAmount,
    noteEn: sanitizeText(src.noteEn || 'Pay at school office', 160),
    noteAs: sanitizeText(src.noteAs || 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক', 160),
    items,
    isSample: Boolean(src.isSample),
  };
}
