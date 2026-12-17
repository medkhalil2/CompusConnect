/**
 * Seed fixtures, derived from the Angular mock data (src/app/core/services/mock-data.ts).
 *
 * Cross-references use stable string keys that never reach the database: users by `key`
 * (`user-1`), events and clubs by `slug` (`evt-hackforge`). seed() resolves them to the
 * real ObjectIds Mongo assigns. Counters (`currentRegistrations`, `waitlistCount`, `memberCount`)
 * are deliberately absent: seed() recomputes them from the rows it writes.
 */
import type {
  AnnouncementPriority, AnnouncementType, AuditCategory, EventCategory, MemberRole,
  MembershipStatus, NotificationType, RegistrationStatus, UserRole,
} from '@contract';

/*
 * Fixture dates are expressed RELATIVE to the moment the app loads, not as
 * absolute calendar dates. Hard-coded dates silently rot: once they slip into
 * the past, `upcomingEvents` filters everything out and the dashboard,
 * calendar and event feeds all render empty with no error. Keep new fixtures
 * relative so the prototype demos correctly on any date.
 */

/** Start of today, local time. */
function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** A date `days` from today (negative = past) at the given local time. */
export function daysFromNow(days: number, hours = 0, minutes = 0): Date {
  const d = startOfToday();
  d.setDate(d.getDate() + days);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

/** A date `hours` from this instant (negative = past). */
export function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

/** A date `years` before today, for long-lived records like club founding. */
export function yearsAgo(years: number, month = 8, day = 1): Date {
  const d = startOfToday();
  d.setFullYear(d.getFullYear() - years);
  d.setMonth(month, day);
  return d;
}

/** The stored platform role only: `club_admin` is derived from memberships and never stored. */
export type StoredRole = Exclude<UserRole, 'club_admin'>;

export interface UserFixture {
  key: string;
  email: string;
  firstName: string;
  lastName: string;
  role: StoredRole;
  avatarUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventFixture {
  slug: string;
  title: string;
  description: string;
  shortDescription: string;
  category: EventCategory;
  status: 'published';
  badge?: string;
  coverImageUrl: string;
  startDate: Date;
  endDate: Date;
  location: string;
  isOnline: boolean;
  maxCapacity: number;
  waitlistEnabled: boolean;
  tags: string[];
  organizerId: string;
  organizerName: string;
  host: string;
  clubId?: string;
  clubName?: string;
  perks?: string[];
  agenda?: { time: string; duration: string; title: string; location: string; description?: string }[];
  speakers?: { name: string; role: string; org: string; avatarUrl: string }[];
  prerequisites?: { title: string; desc: string; icon: string }[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ClubFixture {
  slug: string;
  code?: string;
  name: string;
  shortDescription: string;
  description: string;
  category: string;
  foundedYear: number;
  facultySponsor?: string;
  presidentId: string;
  createdBy: string;
  approvalStatus: 'approved' | 'pending';
  meetingTime?: string;
  location?: string;
  isPublic: boolean;
  requiresApproval: boolean;
  badge?: string;
  coverImageUrl: string;
  tags: string[];
  socialLinks?: { website?: string; instagram?: string; linkedin?: string; discord?: string };
  researchFocusAreas?: { title: string; desc: string; icon: string }[];
  publications?: { title: string; badges: string[]; desc: string; linkText: string; icon: string }[];
  executiveBoard?: { name: string; role: string; yearMajor: string; avatarUrl: string }[];
  photos?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MembershipFixture {
  clubId: string;
  userId: string;
  role: MemberRole;
  status: MembershipStatus;
  joinedAt: Date;
}

export interface RegistrationFixture {
  eventId: string;
  userId: string;
  status: RegistrationStatus;
  waitlistPosition?: number;
  ticketCode: string;
  registeredAt: Date;
}

export interface AnnouncementFixture {
  title: string;
  content: string;
  type: AnnouncementType;
  priority: AnnouncementPriority;
  authorId: string;
  authorName: string;
  authorRole: StoredRole;
  isPinned: boolean;
  publishAt: Date;
  expireAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationFixture {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  /** `eventId` / `clubId` hold fixture slugs; seed() swaps them for real ids. */
  data: { eventId?: string; clubId?: string; action: string };
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

export interface AuditLogFixture {
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  /** A fixture key or slug, resolved by seed(). */
  target: string;
  summary: string;
  category: AuditCategory;
  createdAt: Date;
}

/** Demo personas. The mock's `club_admin` persona is a plain student who holds a president membership. */
export const USERS: UserFixture[] = [
  {
    key: 'user-1',
    email: 'student@episup.edu',
    firstName: 'Priya',
    lastName: 'Sharma',
    role: 'student',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&h=200&fit=crop&crop=face',
    createdAt: yearsAgo(2, 0, 15),
    updatedAt: yearsAgo(2, 0, 15),
  },
  {
    key: 'user-2',
    email: 'president@episup.edu',
    firstName: 'Elena',
    lastName: 'Rostova',
    role: 'student',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop&crop=face',
    createdAt: yearsAgo(3, 8, 1),
    updatedAt: yearsAgo(3, 8, 1),
  },
  {
    key: 'user-3',
    email: 'faculty@episup.edu',
    firstName: 'Dr. Marcus',
    lastName: 'Vance',
    role: 'faculty',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=face',
    createdAt: yearsAgo(4, 0, 10),
    updatedAt: yearsAgo(4, 0, 10),
  },
  {
    key: 'user-4',
    email: 'admin@episup.edu',
    firstName: 'Dr. R.',
    lastName: 'Martinez',
    role: 'admin',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&h=200&fit=crop&crop=face',
    createdAt: yearsAgo(5, 5, 1),
    updatedAt: yearsAgo(5, 5, 1),
  },
];

/** Events. `statusLabel`, `ticketCode` and the registration counters are derived, not stored. */
export const EVENTS: EventFixture[] = [
  {
    slug: 'evt-hackforge',
    title: 'Episup Annual HackForge: AI Agents in Autonomous Workflows',
    description: 'The Episup Annual HackForge is the university\'s flagship intensive design sprint focused on state-of-the-art computational systems. This semester, teams will architect and deploy self-directed Autonomous AI Agents utilizing tool-calling, reflection loops, and persistent vector memories to automate real-world academic research and campus operations workflows.',
    shortDescription: 'Intense 6-hour sprint building domain-specific autonomous workflows.',
    category: 'workshop',
    status: 'published',
    badge: 'AI AGENTS INTENSIVE LAB',
    coverImageUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800',
    startDate: daysFromNow(4, 10, 0),
    endDate: daysFromNow(4, 16, 0),
    location: 'Turing Hall, Room 402B (North Campus)',
    isOnline: false,
    maxCapacity: 60,
    waitlistEnabled: true,
    tags: ['Free Food', 'Collegiate', 'Hardware Provided'],
    organizerId: 'user-2',
    organizerName: 'Elena Rostova',
    host: 'ACM Student Chapter',
    clubId: 'club-aiml',
    clubName: 'Episup AI & Machine Learning Society',
    perks: [
      '4 CEU Academic Credits',
      'Catered Lunch & Specialty Espresso',
      'Cryptographic Credential badge for LinkedIn',
      'Discord Incubator Access to ACM private research sprint'
    ],
    agenda: [
      { time: '09:00 AM', duration: '45 Min', title: 'Check-in, Warm Breakfast & Opening Keynote', location: 'Turing Auditorium', description: 'Badge collection, breakfast bar, and keynote lecture on "The Frontier of Agentic Reasoning Systems" by Dr. Marcus Vance.' },
      { time: '10:00 AM', duration: '30 Min', title: 'Challenge Track Reveal & Team Formation', location: 'Center Arena', description: 'Three domain problem primers released. Solo attendees matched into cross-functional teams with assigned mentor pods.' },
      { time: '10:30 AM', duration: '3.5 Hours', title: 'Intensive Hacking Sprint & Mentorship Office Hours', location: 'Active Sprint', description: 'Sprint window. Catered lunch served at 12:30 PM. Roaming mentors available for code review, architecture sanity, and deployment debugging.' },
      { time: '02:00 PM', duration: '45 Min', title: 'Code Freeze, Submissions & Live Demos', location: 'Main Stage', description: 'Repository lock. Each team delivers a 3-minute technical pitch followed by a live technical run in UI simulation for judges.' },
      { time: '03:00 PM', duration: '60 Min', title: 'Awards Ceremony & Research Mixer', location: 'Atrium', description: 'Announcement of track winners ($2,500 grand prize pool), CEU credential distribution, and networking with lab directors.' },
    ],
    speakers: [
      { name: 'Dr. Marcus Vance', role: 'Associate Prof. of AI & Robotics', org: 'Episup University', avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120' },
      { name: 'Elena Rostova', role: 'Principal Systems Architect', org: 'Anthropic Research', avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120' },
      { name: 'Priya Sharma', role: 'ACM President & B.S. Senior', org: 'EECS, Episup University', avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120' },
    ],
    prerequisites: [
      { title: 'Hardware & Software', desc: 'Laptop with Wi-Fi 6 connectivity, local Python 3.11+ runtime, Docker Desktop (recommended), and Git configured.', icon: 'laptop_mac' },
      { title: 'Sponsored API Credits', desc: 'Each participant receives $50 in sponsored compute credits for OpenAI, Anthropic Claude 3.5, and Pinecone vector instances.', icon: 'token' },
      { title: 'GitHub Starter Repos', desc: 'Boilerplate repos with FastAPI, LangGraph, and Discord agent skeletons will be shared 15 minutes before sprint kick-off.', icon: 'code' },
      { title: 'Team Composition', desc: 'Teams of 2 to 4. You may enter with a pre-registered cohort or participate in the facilitated matching session at 10:00 AM.', icon: 'groups' },
    ],
    createdAt: daysFromNow(-50),
    updatedAt: daysFromNow(-20),
  },
  {
    slug: 'evt-quant',
    title: 'Quant & Tech Leadership Roundtable',
    description: 'Direct recruiter networking, lightning talks on quant trading, and on-the-spot resume appraisals with partners from leading proprietary trading firms and tech funds.',
    shortDescription: 'Direct recruiter networking and lightning talks on quant trading.',
    category: 'career',
    status: 'published',
    coverImageUrl: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=800',
    startDate: daysFromNow(8, 17, 30),
    endDate: daysFromNow(8, 19, 30),
    location: 'Alumni Memorial Hall & Quad Terrace',
    isOnline: false,
    maxCapacity: 150,
    waitlistEnabled: true,
    tags: ['Resume Review', 'Networking', 'Alumni'],
    organizerId: 'user-3',
    organizerName: 'Dr. Marcus Vance',
    host: 'Career Development Office',
    createdAt: daysFromNow(-48),
    updatedAt: daysFromNow(-18),
  },
  {
    slug: 'evt-mosaic',
    title: 'Episup Global Mosaic & Performing Arts Showcase',
    description: 'Celebration of over 30 worldwide cultures through vocal performances, culinary degustations, and dance ensembles across the global student body.',
    shortDescription: 'Celebration of worldwide cultures through performance and cuisine.',
    category: 'cultural',
    status: 'published',
    coverImageUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800',
    startDate: daysFromNow(11, 19, 0),
    endDate: daysFromNow(11, 22, 0),
    location: 'Auditorium Magna, Center Campus',
    isOnline: false,
    maxCapacity: 300,
    waitlistEnabled: true,
    tags: ['Performances', 'Cuisine', 'All Welcome'],
    organizerId: 'user-2',
    organizerName: 'Elena Rostova',
    host: 'International Student Alliance',
    createdAt: daysFromNow(-45),
    updatedAt: daysFromNow(-15),
  },
  {
    slug: 'evt-iot',
    title: 'Embedded Systems & IoT Prototyping Lab',
    description: 'Hands-on micro-controller programming session. Board kits provided for registered students to keep and integrate into laboratory assignments.',
    shortDescription: 'Hands-on micro-controller programming session. Board kits provided.',
    category: 'academic',
    status: 'published',
    coverImageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800',
    startDate: daysFromNow(14, 14, 0),
    endDate: daysFromNow(14, 17, 0),
    location: 'Franklin Lab 104, Maker Pavilion',
    isOnline: false,
    maxCapacity: 30,
    waitlistEnabled: true,
    tags: ['Hardware', 'Lab Credit', 'Collegiate'],
    organizerId: 'user-3',
    organizerName: 'Dr. Marcus Vance',
    host: 'Dept of Electrical Engineering',
    createdAt: daysFromNow(-42),
    updatedAt: daysFromNow(-12),
  },
  {
    slug: 'evt-bball',
    title: 'Inter-Faculty 3v3 Basketball Tournament',
    description: 'Bracket elimination tournament across engineering, law, medicine, and business cohorts. Free concessions and championship trophies.',
    shortDescription: 'Bracket elimination tournament across engineering, law, and medicine.',
    category: 'sports',
    status: 'published',
    coverImageUrl: 'https://images.unsplash.com/photo-1546519638-68e109198e54?w=800',
    startDate: daysFromNow(17, 18, 30),
    endDate: daysFromNow(17, 21, 0),
    location: 'Athletic Pavilion, Court Alpha',
    isOnline: false,
    maxCapacity: 24,
    waitlistEnabled: false,
    tags: ['Intramural', 'Free Food', 'Trophies'],
    organizerId: 'user-4',
    organizerName: 'Episup Athletics',
    host: 'Episup Varsity Athletics',
    createdAt: daysFromNow(-40),
    updatedAt: daysFromNow(-10),
  },
  {
    slug: 'evt-crispr',
    title: 'Virtual Symposium: Next-Gen CRISPR Frontiers',
    description: 'Keynote address from international research fellows covering computational biology and precision gene editing with automated error-correction.',
    shortDescription: 'Keynote address covering computational biology and precision gene editing.',
    category: 'academic',
    status: 'published',
    coverImageUrl: 'https://images.unsplash.com/photo-1507668077129-56e32842fceb?w=800',
    startDate: daysFromNow(19, 13, 0),
    endDate: daysFromNow(19, 15, 0),
    location: 'Zoom Webinar (Link issued upon RSVP)',
    isOnline: true,
    maxCapacity: 250,
    waitlistEnabled: false,
    tags: ['Virtual Only', 'Citations', 'Research'],
    organizerId: 'user-3',
    organizerName: 'Dr. Marcus Vance',
    host: 'Bioengineering Graduate Guild',
    createdAt: daysFromNow(-38),
    updatedAt: daysFromNow(-8),
  },
  {
    slug: 'evt-quantum',
    title: 'Quantum Computing & Post-Silicon Architecture',
    description: 'Join Distinguished Professor Dr. Marcus Vance for an open laboratory exhibition and lecture on error-corrected quantum gate topologies and cryogenic qubits.',
    shortDescription: 'Open laboratory exhibition and lecture on quantum computing architectures.',
    category: 'academic',
    status: 'published',
    coverImageUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800',
    startDate: daysFromNow(25, 14, 0),
    endDate: daysFromNow(25, 16, 30),
    location: 'Bell Hall 104',
    isOnline: false,
    maxCapacity: 200,
    waitlistEnabled: true,
    tags: ['Academic', 'Quantum', 'High Demand'],
    organizerId: 'user-3',
    organizerName: 'Dr. Marcus Vance',
    host: 'Organized by Quantum Lab',
    createdAt: daysFromNow(-30),
    updatedAt: daysFromNow(-6),
  },
  {
    slug: 'evt-career-exec',
    title: 'Fall Tech & Engineering Executive Forum',
    description: 'Direct on-campus interviews with Fortune 100 technology leads, federal labs, and venture-backed founders seeking co-ops, summer interns, and full-time engineers.',
    shortDescription: 'Direct interviews with Fortune 100 tech leads and venture-backed founders.',
    category: 'career',
    status: 'published',
    coverImageUrl: 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=800',
    startDate: daysFromNow(29, 9, 30),
    endDate: daysFromNow(29, 17, 0),
    location: 'University Fieldhouse',
    isOnline: false,
    maxCapacity: 500,
    waitlistEnabled: true,
    tags: ['Career', '40+ Recruiters', 'Interviews'],
    organizerId: 'user-4',
    organizerName: 'Career Office',
    host: 'Episup Career Development Center',
    createdAt: daysFromNow(-29),
    updatedAt: daysFromNow(-5),
  },
];

/** Clubs. `presidentName`, `memberCount` and `isJoined` are derived, not stored. */
export const CLUBS: ClubFixture[] = [
  {
    slug: 'club-aiml',
    code: 'C-4148',
    name: 'Episup AI & Machine Learning Society',
    shortDescription: 'Advancing practical artificial intelligence, robotics exploration, and ethical computing.',
    description: 'Founded in 2018, the Episup AI & Machine Learning Society bridges academic theory and scalable production systems. We are a community of student researchers, engineers, and ethicists dedicated to hands-on exploration of contemporary AI models through weekly technical workshops, university lab integrations, and open-source project incubators.',
    category: 'technology',
    foundedYear: 2018,
    facultySponsor: 'Prof. Alan Turing Hall',
    presidentId: 'user-2',
    createdBy: 'user-2',
    approvalStatus: 'approved',
    meetingTime: 'Wednesdays 6:00 PM',
    location: 'Turing Hall, Room 304',
    isPublic: true,
    requiresApproval: false,
    badge: 'Public',
    coverImageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200',
    tags: ['Artificial Intelligence', 'Workshops', 'Research'],
    socialLinks: {
      website: 'https://aiml.episup.edu',
      discord: 'https://discord.gg/episup-aiml',
      linkedin: 'episup-aiml',
    },
    researchFocusAreas: [
      { title: 'Natural Language Processing', desc: 'Retrieval-augmented generation, parameter-efficient fine-tuning, and low-resource language representations.', icon: 'article' },
      { title: 'Autonomous Systems', desc: 'SLAM algorithms, sensory fusion for aerial rovers, and real-time obstacle avoidance telemetry.', icon: 'flight_takeoff' },
      { title: 'Computer Vision', desc: 'Multi-modal perception, semantic edge segmentation, and synthetic dataset generation pipelines.', icon: 'visibility' },
      { title: 'AI Safety & Ethics', desc: 'Mechanistic interpretability, bias evaluation frameworks, and algorithmic audit protocols.', icon: 'security' },
    ],
    publications: [
      { title: 'Autonomous Drone Navigation (Sim2Real)', badges: ['ROS 2', 'PyTorch'], desc: 'Visual-inertial odometry using lightweight quantized transformers on edge Jetson Orin boards. Published at Episup Undergrad Tech Review.', linkText: 'Demo Video', icon: 'flight' },
      { title: 'Campus Sentiment Bot & Dining Hall Predictor', badges: ['HuggingFace', 'FastAPI'], desc: 'Differential privacy NLP model synthesizing anonymous forum chatter to assess student well-being during midterm cycles.', linkText: 'Live App', icon: 'chat' },
      { title: 'Histopathology Cellular Segmenter', badges: ['ResNet-TransUNet'], desc: 'Joint collaboration with Episup Medical Center to label micro-tumor boundaries with self-supervised loss functions.', linkText: 'Repository', icon: 'biotech' },
    ],
    executiveBoard: [
      { name: 'Elena Rostova', role: 'PRESIDENT', yearMajor: 'Senior • CS & Mathematics', avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120' },
      { name: 'Marcus Vance', role: 'VP ENGINEERING', yearMajor: 'Junior • Robotics Engineering', avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120' },
      { name: 'Sarah Jenkins', role: 'TREASURER & GRANTS', yearMajor: 'Junior • Data Analytics', avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120' },
      { name: 'Julian Chen', role: 'OUTREACH & HACKATHONS', yearMajor: 'Sophomore • Cognitive Science', avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120' },
    ],
    photos: [
      'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=500',
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=500',
      'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500',
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=500',
    ],
    createdAt: yearsAgo(8, 8, 1),
    updatedAt: daysFromNow(-20),
  },
  {
    slug: 'club-debate',
    name: 'Collegiate Debating Union',
    shortDescription: 'National parliamentary forensics and competitive debate.',
    description: 'National parliamentary forensics and competitive debate. Fostering rhetorical mastery, civic policy analysis, and inter-varsity championships across North American circuits.',
    category: 'academic',
    foundedYear: 1964,
    presidentId: 'user-2',
    createdBy: 'user-2',
    approvalStatus: 'approved',
    meetingTime: 'Thursdays 7:30 PM',
    location: 'Franklin Hall 102',
    isPublic: false,
    requiresApproval: true,
    badge: 'Approval Required',
    coverImageUrl: 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=1200',
    tags: ['Debate', 'Public Policy', 'Forensics'],
    createdAt: yearsAgo(62, 8, 1),
    updatedAt: daysFromNow(-25),
  },
  {
    slug: 'club-solar',
    name: 'Episup Solar Racing Team',
    shortDescription: 'Cross-disciplinary student engineering organization designing street-legal solar cars.',
    description: 'Cross-disciplinary student engineering organization designing, manufacturing, and racing street-legal solar vehicles in the American Solar Challenge and World Solar Challenge.',
    category: 'technology',
    foundedYear: 2016,
    presidentId: 'user-3',
    createdBy: 'user-3',
    approvalStatus: 'approved',
    meetingTime: 'Saturdays 10:00 AM',
    location: 'Maker High Bay',
    isPublic: false,
    requiresApproval: true,
    badge: 'Approval Required',
    coverImageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=1200',
    tags: ['Clean Energy', 'Robotics', 'Aerodynamics'],
    createdAt: yearsAgo(10, 8, 1),
    updatedAt: daysFromNow(-22),
  },
  {
    slug: 'club-chronicle',
    name: 'Campus Chronicle Journalism',
    shortDescription: 'The independent student voice of Episup University since 1921.',
    description: 'The independent voice of Episup University. Investigating campus governance, cultural movements, investigative reporting, digital podcasting, and photojournalism.',
    category: 'arts',
    foundedYear: 1921,
    presidentId: 'user-1',
    createdBy: 'user-1',
    approvalStatus: 'approved',
    meetingTime: 'Mondays 5:00 PM',
    location: 'Media Center Annex',
    isPublic: true,
    requiresApproval: false,
    badge: 'Public',
    coverImageUrl: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1200',
    tags: ['Journalism', 'Editorial', 'Photography'],
    createdAt: yearsAgo(105, 8, 1),
    updatedAt: daysFromNow(-18),
  },
  {
    slug: 'club-tutoring',
    name: 'Peer Tutoring & Mentorship Guild',
    shortDescription: 'Empowering student academic success through structured peer-to-peer tutoring.',
    description: 'Empowering student academic success through structured peer-to-peer tutoring in STEM, humanities, and undergraduate research mentorship. Provost endorsed.',
    category: 'service',
    foundedYear: 2012,
    presidentId: 'user-3',
    createdBy: 'user-3',
    approvalStatus: 'approved',
    meetingTime: 'Tuesdays 4:30 PM',
    location: 'Library Learning Commons',
    isPublic: true,
    requiresApproval: false,
    badge: 'Public',
    coverImageUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200',
    tags: ['Peer Tutoring', 'Mentorship', 'Volunteering'],
    createdAt: yearsAgo(14, 8, 1),
    updatedAt: daysFromNow(-16),
  },
  {
    slug: 'club-rowing',
    name: 'Episup Rowing & Wilderness Club',
    shortDescription: 'Collegiate sculling conditioning on Lake Aluna with weekend backpacking.',
    description: 'Combining collegiate sculling conditioning on Lake Aluna with weekend backpacking, alpine excursions, and conservation stewardship across state parks.',
    category: 'sports',
    foundedYear: 2005,
    presidentId: 'user-4',
    createdBy: 'user-4',
    approvalStatus: 'approved',
    meetingTime: 'Saturdays 7:00 AM',
    location: 'Aluna Boathouse',
    isPublic: true,
    requiresApproval: false,
    badge: 'Public',
    coverImageUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=1200',
    tags: ['Athletics', 'Rowing', 'Outdoor Adventures'],
    createdAt: yearsAgo(21, 8, 1),
    updatedAt: daysFromNow(-15),
  },
];

/** Memberships. The president of each club also gets an active president membership from seed(). */
export const MEMBERSHIPS: MembershipFixture[] = [
  {
    clubId: 'club-aiml',
    userId: 'user-1',
    role: 'member',
    status: 'active',
    joinedAt: yearsAgo(2, 8, 1),
  },
  {
    clubId: 'club-chronicle',
    userId: 'user-1',
    role: 'president',
    status: 'active',
    joinedAt: yearsAgo(2, 9, 15),
  },
  // Pending requests on an approval-gated club, so the club-admin approval
  // queue has something to review instead of always rendering empty.
  {
    clubId: 'club-debate',
    userId: 'user-3',
    role: 'member',
    status: 'pending',
    joinedAt: daysFromNow(-3),
  },
  {
    clubId: 'club-debate',
    userId: 'user-4',
    role: 'member',
    status: 'pending',
    joinedAt: daysFromNow(-1),
  },
  {
    clubId: 'club-debate',
    userId: 'user-2',
    role: 'president',
    status: 'active',
    joinedAt: yearsAgo(1, 8, 20),
  },
];

/** Announcements. */
export const ANNOUNCEMENTS: AnnouncementFixture[] = [
  {
    title: 'Midterm Course Drop without Penalty (W-Grade)',
    content: 'Office of the University Registrar confirms the portal closes strictly at 11:59 PM Friday. Advisor sign-off must be logged prior to final submission.',
    type: 'academic',
    priority: 'high',
    authorId: 'user-4',
    authorName: 'Registrar Bureau',
    authorRole: 'admin',
    isPinned: true,
    publishAt: daysFromNow(-2, 8, 0),
    expireAt: daysFromNow(5, 23, 59),
    createdAt: daysFromNow(-2),
    updatedAt: daysFromNow(-2),
  },
  {
    title: 'West Campus Water Main Maintenance',
    content: 'Hydration stations and laboratory chilled loops in Euler Hall operate at reduced pressure until 4:00 PM. Facilities engineering on site.',
    type: 'emergency',
    priority: 'urgent',
    authorId: 'user-4',
    authorName: 'Campus Facilities',
    authorRole: 'admin',
    isPinned: true,
    publishAt: hoursFromNow(-3),
    expireAt: hoursFromNow(9),
    createdAt: hoursFromNow(-3),
    updatedAt: hoursFromNow(-3),
  },
  {
    title: 'Rhodes & Marshall Scholar Mentorship Open Call',
    content: 'Provost Office hosts mandatory orientation seminar for honors juniors and seniors pursuing prestigious global fellowships.',
    type: 'global',
    priority: 'normal',
    authorId: 'user-3',
    authorName: 'Dean of Honors',
    authorRole: 'faculty',
    isPinned: true,
    publishAt: daysFromNow(-1, 10, 0),
    expireAt: daysFromNow(18, 23, 59),
    createdAt: daysFromNow(-1),
    updatedAt: daysFromNow(-1),
  },
];

/** Notifications, all addressed to the student demo user. */
export const NOTIFICATIONS: NotificationFixture[] = [
  {
    userId: 'user-1',
    type: 'event_registration',
    title: 'Registration Confirmed: Episup Annual HackForge',
    message: 'Your ticket #REG-8921 is confirmed for HackForge on March 14th in Turing Hall 402B.',
    data: { eventId: 'evt-hackforge', action: 'view_event' },
    isRead: false,
    createdAt: hoursFromNow(-2),
  },
  {
    userId: 'user-1',
    type: 'event_reminder',
    title: 'Reminder: Quantum Computing & Post-Silicon Architecture',
    message: 'Confirmed #REG-9104. Starting soon in Bell Hall 104.',
    data: { eventId: 'evt-quantum', action: 'view_event' },
    isRead: false,
    createdAt: hoursFromNow(-6),
  },
  {
    userId: 'user-1',
    type: 'club_announcement',
    title: 'Design Guild: Lead Designer milestone approved',
    message: 'Your Fall portfolio review milestone was verified by the faculty advisor.',
    data: { clubId: 'club-aiml', action: 'view_club' },
    isRead: false,
    createdAt: hoursFromNow(-20),
  },
  {
    userId: 'user-1',
    type: 'system',
    title: 'Water Main Maintenance in North Quad',
    message: 'Facilities crew working near Euler Hall until 4:00 PM today.',
    data: { action: 'view_announcement' },
    isRead: true,
    readAt: daysFromNow(-2, 16, 45),
    createdAt: daysFromNow(-2, 16, 45),
  },
  {
    userId: 'user-1',
    type: 'system',
    title: 'Welcome to Episup CampusConnect',
    message: 'Your account is connected to Episup Central Sync.',
    data: { action: 'complete_profile' },
    isRead: true,
    readAt: daysFromNow(-9, 10, 0),
    createdAt: daysFromNow(-9, 9, 30),
  },
];

/**
 * Registrations. The original mock pointed these at `evt-1` / `evt-4`, which never existed;
 * they now reference real event slugs. Ticket codes match the notification copy above.
 */
export const REGISTRATIONS: RegistrationFixture[] = [
  { eventId: 'evt-hackforge', userId: 'user-1', status: 'confirmed', ticketCode: 'REG-8921', registeredAt: daysFromNow(-10) },
  { eventId: 'evt-quantum', userId: 'user-1', status: 'confirmed', ticketCode: 'REG-9104', registeredAt: daysFromNow(-12) },
  { eventId: 'evt-iot', userId: 'user-1', status: 'confirmed', ticketCode: 'REG-9230', registeredAt: daysFromNow(-8) },
  { eventId: 'evt-hackforge', userId: 'user-3', status: 'confirmed', ticketCode: 'REG-8922', registeredAt: daysFromNow(-9) },
  { eventId: 'evt-mosaic', userId: 'user-3', status: 'confirmed', ticketCode: 'REG-9301', registeredAt: daysFromNow(-7) },
  { eventId: 'evt-mosaic', userId: 'user-4', status: 'waitlisted', waitlistPosition: 1, ticketCode: 'REG-9302', registeredAt: daysFromNow(-3) },
  { eventId: 'evt-mosaic', userId: 'user-2', status: 'waitlisted', waitlistPosition: 2, ticketCode: 'REG-9303', registeredAt: daysFromNow(-2) },
  { eventId: 'evt-bball', userId: 'user-2', status: 'cancelled', ticketCode: 'REG-9410', registeredAt: daysFromNow(-6) },
];

/**
 * Clubs awaiting admin approval. Replaces MOCK_ADMIN_CLUB_APPROVALS, whose `regCode`,
 * `presidentDept` and `constitutionFile` have no home in the schema.
 */
export const PENDING_CLUBS: ClubFixture[] = [
  {
    slug: 'club-quantum',
    name: 'Quantum Computing Society',
    shortDescription: 'Student research community around quantum algorithms and hardware.',
    description: 'A student society for quantum algorithms, error correction and hands-on access to cloud quantum hardware, run jointly with the physics and computer science departments.',
    category: 'academic',
    foundedYear: 2024,
    presidentId: 'user-2',
    createdBy: 'user-2',
    approvalStatus: 'pending',
    meetingTime: 'Fridays 4:00 PM',
    location: 'Physics Annex 210',
    isPublic: true,
    requiresApproval: false,
    coverImageUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1200',
    tags: ['Quantum', 'Research', 'Algorithms'],
    createdAt: daysFromNow(-4),
    updatedAt: daysFromNow(-4),
  },
  {
    slug: 'club-vanguard',
    name: 'Vanguard Architecture Guild',
    shortDescription: 'Studio collective for architecture, urbanism and design critique.',
    description: 'An open studio collective running design charrettes, portfolio critiques and city walking tours for students of architecture and urbanism.',
    category: 'arts',
    foundedYear: 2024,
    presidentId: 'user-1',
    createdBy: 'user-1',
    approvalStatus: 'pending',
    meetingTime: 'Thursdays 6:00 PM',
    location: 'Design Studio Annex',
    isPublic: true,
    requiresApproval: true,
    coverImageUrl: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?w=1200',
    tags: ['Architecture', 'Design', 'Urbanism'],
    createdAt: daysFromNow(-5),
    updatedAt: daysFromNow(-5),
  },
];

/**
 * Audit logs, mapped from MOCK_ADMIN_AUDIT_LOGS onto the real shape. The mock's `title` and `badge`
 * are presentation, `timeAgo` becomes `createdAt`, `detail` becomes `summary`. Automated actors
 * (GuardBot-Core, System Root) are attributed to the admin account that owns them.
 */
export const AUDIT_LOGS: AuditLogFixture[] = [
  {
    actorId: 'user-4', actorName: 'GuardBot-Core', action: 'account.lock', targetType: 'user', target: 'user-1',
    summary: 'Anomalous Session Suspended: IP 194.26.29.11 triggered brute token defense on /api/v1/auth. Account temp locked.',
    category: 'security', createdAt: hoursFromNow(-4 / 60),
  },
  {
    actorId: 'user-4', actorName: 'Dr. R. Martinez', action: 'club.approve', targetType: 'club', target: 'club-solar',
    summary: 'Charter Approved: Robotics & Mechatronics Lab constitution ratified by Assoc. Dean Martinez.',
    category: 'governance', createdAt: hoursFromNow(-28 / 60),
  },
  {
    actorId: 'user-4', actorName: 'Dr. R. Martinez', action: 'announcement.broadcast', targetType: 'announcement', target: 'ann:West Campus Water Main Maintenance',
    summary: 'Emergency Alert Pushed: "North Quad Steam Pipe Repairs: Hall C Detour" broadcasted to all enrolled students.',
    category: 'broadcast', createdAt: hoursFromNow(-(60 + 14) / 60),
  },
  {
    actorId: 'user-4', actorName: 'System Root', action: 'role.grant', targetType: 'user', target: 'user-2',
    summary: 'Moderator Role Assigned: Granted Event Moderation rights to Alex Mercer (Lead Student Council).',
    category: 'iam', createdAt: hoursFromNow(-3),
  },
];
