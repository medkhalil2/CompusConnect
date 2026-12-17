import type {
  AnnouncementDto, AuditLogDto, ClubDto, ClubMemberDto, EventDto, IsoDate, MembershipDto, NotificationDto, PaginatedDto, RegistrationDto, UserDto,
} from './dto';
import type {
  Announcement, AuditLog, Club, ClubMember, ClubMembership, Event, EventRegistration, Notification, PaginatedResponse, User,
} from '../models';

/**
 * The only place ISO 8601 strings become `Date`. An absent optional date stays
 * `undefined`; it must never become an Invalid Date.
 */
function date(iso: IsoDate): Date;
function date(iso: IsoDate | null | undefined): Date | undefined;
function date(iso: IsoDate | null | undefined): Date | undefined {
  return iso == null ? undefined : new Date(iso);
}

export const toUser = (dto: UserDto): User => ({
  ...dto,
  createdAt: date(dto.createdAt),
  updatedAt: date(dto.updatedAt),
});

export const toEvent = (dto: EventDto): Event => ({
  ...dto,
  maxCapacity: dto.maxCapacity ?? undefined, // null = unlimited
  startDate: date(dto.startDate),
  endDate: date(dto.endDate),
  createdAt: date(dto.createdAt),
  updatedAt: date(dto.updatedAt),
});

export const toClub = (dto: ClubDto): Club => ({
  ...dto,
  createdAt: date(dto.createdAt),
  updatedAt: date(dto.updatedAt),
});

export const toMembership = (dto: MembershipDto): ClubMembership => ({
  ...dto,
  joinedAt: date(dto.joinedAt),
});

export const toClubMember = (dto: ClubMemberDto): ClubMember => ({
  ...dto,
  joinedAt: date(dto.joinedAt),
});

export const toRegistration = (dto: RegistrationDto): EventRegistration => ({
  ...dto,
  registeredAt: date(dto.registeredAt),
  checkedInAt: date(dto.checkedInAt),
});

export const toAnnouncement = (dto: AnnouncementDto): Announcement => ({
  ...dto,
  publishAt: date(dto.publishAt),
  expireAt: date(dto.expireAt),
  createdAt: date(dto.createdAt),
  updatedAt: date(dto.updatedAt),
});

export const toNotification = (dto: NotificationDto): Notification => ({
  ...dto,
  readAt: date(dto.readAt),
  createdAt: date(dto.createdAt),
});

export const toAuditLog = (dto: AuditLogDto): AuditLog => ({
  ...dto,
  createdAt: date(dto.createdAt),
});

export const toPaginated = <D, M>(dto: PaginatedDto<D>, map: (d: D) => M): PaginatedResponse<M> => ({
  ...dto,
  data: dto.data.map(map),
});
