/** User roles in the platform */
export type UserRole = 'student' | 'club_admin' | 'faculty' | 'admin';

/** Base user interface */
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Auth tokens */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/** Login credentials */
export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

/** Register data */
export interface RegisterData extends LoginCredentials {
  firstName: string;
  lastName: string;
  /** Optional confirmation; validated by AuthService when supplied. */
  confirmPassword?: string;
}

/** Event category */
export type EventCategory = 
  | 'academic' 
  | 'social' 
  | 'sports' 
  | 'cultural' 
  | 'career' 
  | 'workshop' 
  | 'other';

/** Event status */
export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

/** Event interface */
export interface Event {
  id: string;
  title: string;
  description: string;
  shortDescription?: string;
  category: EventCategory;
  status: EventStatus;
  coverImageUrl?: string;
  startDate: Date;
  endDate: Date;
  location: string;
  isOnline: boolean;
  meetingUrl?: string;
  maxCapacity?: number;
  currentRegistrations: number;
  waitlistEnabled: boolean;
  tags: string[];
  organizerId: string;
  organizerName: string;
  clubId?: string;
  clubName?: string;
  host?: string;
  statusLabel?: 'Open' | 'Few Spots Left' | 'Waitlist' | 'Closed';
  waitlistCount?: number;
  ticketCode?: string;
  badge?: string;
  agenda?: { time: string; duration: string; title: string; location: string; description?: string }[];
  speakers?: { name: string; role: string; org: string; avatarUrl: string }[];
  perks?: string[];
  prerequisites?: { title: string; desc: string; icon: string }[];
  createdAt: Date;
  updatedAt: Date;
}

/** Event registration */
export interface EventRegistration {
  id: string;
  eventId: string;
  userId: string;
  status: 'confirmed' | 'waitlisted' | 'cancelled';
  waitlistPosition?: number;
  ticketCode?: string;
  registeredAt: Date;
  checkedInAt?: Date;
}

/** A club's review state. Pending and rejected clubs are visible only to their creator and to admins. */
export type ClubApprovalStatus = 'pending' | 'approved' | 'rejected';

/** A membership's state: a request awaiting an officer, a member, or a declined request. */
export type MembershipStatus = 'pending' | 'active' | 'rejected';

/** Club interface */
export interface Club {
  id: string;
  name: string;
  description: string;
  shortDescription?: string;
  logoUrl?: string;
  coverImageUrl?: string;
  category: string;
  tags: string[];
  presidentId: string;
  presidentName: string;
  memberCount: number;
  isPublic: boolean;
  requiresApproval: boolean;
  approvalStatus: ClubApprovalStatus;
  /** Why an admin rejected the club; cleared when the creator edits and resubmits it. */
  rejectionReason?: string;
  /** The user who submitted the club; they may edit it until it is approved. */
  createdBy: string;
  code?: string;
  badge?: string;
  foundedYear?: number;
  facultySponsor?: string;
  meetingTime?: string;
  location?: string;
  isJoined?: boolean;
  /** Viewer's membership role, when they are a member. */
  myRole?: 'member' | 'officer' | 'president';
  /** The viewer's membership in any status, as the server reports it; absent when they have none. */
  myMembershipStatus?: MembershipStatus;
  researchFocusAreas?: { title: string; desc: string; icon: string }[];
  publications?: { title: string; badges: string[]; desc: string; linkText: string; icon: string }[];
  executiveBoard?: { name: string; role: string; yearMajor: string; avatarUrl: string }[];
  photos?: string[];
  socialLinks?: {
    website?: string;
    instagram?: string;
    linkedin?: string;
    discord?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

/** Club membership */
export interface ClubMembership {
  id: string;
  clubId: string;
  userId: string;
  role: 'member' | 'officer' | 'president';
  status: MembershipStatus;
  joinedAt: Date;
}

/** A row of a club's member list or pending-request queue. */
export interface ClubMember extends ClubMembership {
  userName: string;
}

/** Announcement type */
export type AnnouncementType = 'global' | 'club' | 'event' | 'academic' | 'emergency';

/** Announcement interface */
export interface Announcement {
  id: string;
  title: string;
  content: string;
  type: AnnouncementType;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  clubId?: string;
  clubName?: string;
  eventId?: string;
  isPinned: boolean;
  publishAt: Date;
  expireAt?: Date;
  attachments?: AnnouncementAttachment[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AnnouncementAttachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
}

/** Notification type */
export type NotificationType = 
  | 'event_registration' 
  | 'event_reminder' 
  | 'event_cancelled' 
  | 'event_updated'
  | 'club_invitation' 
  | 'club_announcement' 
  | 'announcement_published'
  | 'waitlist_promoted'
  | 'system';

/** Notification interface */
export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

/** One entry of the platform audit log. */
export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  category: 'security' | 'governance' | 'broadcast' | 'iam';
  createdAt: Date;
}

/** Pagination */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Filter params */
export interface EventFilters {
  category?: EventCategory;
  status?: EventStatus;
  search?: string;
  clubId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  page?: number;
  limit?: number;
  sortBy?: 'startDate' | 'createdAt' | 'title';
  sortOrder?: 'asc' | 'desc';
}

export interface ClubFilters {
  search?: string;
  category?: string;
  isPublic?: boolean;
  page?: number;
  limit?: number;
  sortBy?: 'members' | 'name' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface AnnouncementFilters {
  type?: AnnouncementType;
  clubId?: string;
  isPinned?: boolean;
  page?: number;
  limit?: number;
}

/** Dashboard stats */
export interface DashboardStats {
  totalEvents: number;
  upcomingEvents: number;
  totalClubs: number;
  myClubs: number;
  unreadNotifications: number;
  pendingRegistrations: number;
}