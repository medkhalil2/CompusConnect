/**
 * Wire contract shared by the Angular client (`@contract`) and the Express server.
 * Types and literal unions only: no runtime code. Dates cross the wire as ISO 8601 strings.
 */

export type IsoDate = string;

/** `club_admin` exists for template compatibility only; it is derived from memberships and never stored. */
export type UserRole = 'student' | 'faculty' | 'admin' | 'club_admin';
export type MemberRole = 'member' | 'officer' | 'president';
export type MembershipStatus = 'pending' | 'active' | 'rejected';
export type ClubApprovalStatus = 'pending' | 'approved' | 'rejected';

export type EventCategory = 'academic' | 'social' | 'sports' | 'cultural' | 'career' | 'workshop' | 'other';
export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';
export type EventStatusLabel = 'Open' | 'Few Spots Left' | 'Waitlist' | 'Closed';
export type RegistrationStatus = 'confirmed' | 'waitlisted' | 'cancelled';
export type AnnouncementType = 'global' | 'club' | 'event' | 'academic' | 'emergency';
export type AnnouncementPriority = 'low' | 'normal' | 'high' | 'urgent';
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
export type AuditCategory = 'security' | 'governance' | 'broadcast' | 'iam';

export interface ApiErrorDto {
  code: string;
  message: string;
  details?: unknown;
}

export interface PaginatedDto<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: IsoDate;
  updatedAt: IsoDate;
}

export interface EventDto {
  id: string;
  title: string;
  description: string;
  shortDescription?: string;
  category: EventCategory;
  status: EventStatus;
  coverImageUrl?: string;
  startDate: IsoDate;
  endDate: IsoDate;
  location: string;
  isOnline: boolean;
  meetingUrl?: string;
  /** `null`/absent means unlimited; never `0`. */
  maxCapacity?: number | null;
  currentRegistrations: number;
  waitlistEnabled: boolean;
  tags: string[];
  organizerId: string;
  organizerName: string;
  clubId?: string;
  clubName?: string;
  host?: string;
  badge?: string;
  agenda?: { time: string; duration: string; title: string; location: string; description?: string }[];
  speakers?: { name: string; role: string; org: string; avatarUrl: string }[];
  perks?: string[];
  prerequisites?: { title: string; desc: string; icon: string }[];
  /** Viewer-specific, computed per request. */
  statusLabel?: EventStatusLabel;
  waitlistCount?: number;
  ticketCode?: string;
  createdAt: IsoDate;
  updatedAt: IsoDate;
}

export interface ClubDto {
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
  rejectionReason?: string;
  /** The user who submitted the club. Until it is approved, they may edit it (a rejected club is resubmitted that way). */
  createdBy: string;
  code?: string;
  badge?: string;
  foundedYear?: number;
  facultySponsor?: string;
  meetingTime?: string;
  location?: string;
  researchFocusAreas?: { title: string; desc: string; icon: string }[];
  publications?: { title: string; badges: string[]; desc: string; linkText: string; icon: string }[];
  executiveBoard?: { name: string; role: string; yearMajor: string; avatarUrl: string }[];
  photos?: string[];
  socialLinks?: { website?: string; instagram?: string; linkedin?: string; discord?: string };
  /** Viewer-specific, computed per request. `isJoined` and `myRole` describe an active membership only. */
  isJoined?: boolean;
  myRole?: MemberRole;
  /** The viewer's membership in any status (a pending request, a declined one); absent when they have none. */
  myMembershipStatus?: MembershipStatus;
  createdAt: IsoDate;
  updatedAt: IsoDate;
}

export interface MembershipDto {
  id: string;
  clubId: string;
  userId: string;
  role: MemberRole;
  status: MembershipStatus;
  joinedAt: IsoDate;
}

/** A row of a club's member or pending-request list, which officers need to tell applicants apart. */
export interface ClubMemberDto extends MembershipDto {
  userName: string;
}

export interface RegistrationDto {
  id: string;
  eventId: string;
  userId: string;
  status: RegistrationStatus;
  waitlistPosition?: number;
  ticketCode?: string;
  registeredAt: IsoDate;
  checkedInAt?: IsoDate;
}

export interface AnnouncementAttachmentDto {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
}

export interface AnnouncementDto {
  id: string;
  title: string;
  content: string;
  type: AnnouncementType;
  priority: AnnouncementPriority;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  clubId?: string;
  clubName?: string;
  eventId?: string;
  isPinned: boolean;
  publishAt: IsoDate;
  expireAt?: IsoDate;
  attachments?: AnnouncementAttachmentDto[];
  createdAt: IsoDate;
  updatedAt: IsoDate;
}

export interface NotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: IsoDate;
  createdAt: IsoDate;
}

/** Field names follow the existing Settings notification form. */
export interface NotificationPreferencesDto {
  emailAll: boolean;
  emailEventReminders: boolean;
  emailClubAnnouncements: boolean;
  emailWaitlist: boolean;
  emailDigest: boolean;
  pushEnabled: boolean;
}

export interface AuditLogDto {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  category: AuditCategory;
  createdAt: IsoDate;
}

export interface AdminStatsDto {
  totalUsers: number;
  totalEvents: number;
  upcomingEvents: number;
  totalClubs: number;
  pendingClubs: number;
  totalAnnouncements: number;
  totalRegistrations: number;
}

export interface MeDto {
  user: UserDto;
  clubRoles: Record<string, MemberRole>;
}

/** The refresh token travels in an httpOnly cookie, never in the body. */
export interface AuthResponseDto {
  user: UserDto;
  accessToken: string;
  expiresIn: number;
  clubRoles: Record<string, MemberRole>;
}
