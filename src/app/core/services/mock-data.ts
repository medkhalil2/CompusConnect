import {
  User, Event,
  Club, ClubMembership, Announcement,
  Notification, DashboardStats
} from '../models';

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

/** Current mock user (Priya Sharma from mockups) */
export const MOCK_CURRENT_USER: User = {
  id: 'user-1',
  email: 'student@episup.edu',
  firstName: 'Priya',
  lastName: 'Sharma',
  role: 'student',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&h=200&fit=crop&crop=face',
  createdAt: yearsAgo(2, 0, 15),
  updatedAt: yearsAgo(2, 0, 15),
};

/** Mock demo personas for quick switching and testing */
export const MOCK_USERS: User[] = [
  MOCK_CURRENT_USER,
  {
    id: 'user-2',
    email: 'president@episup.edu',
    firstName: 'Elena',
    lastName: 'Rostova',
    role: 'club_admin',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop&crop=face',
    createdAt: yearsAgo(3, 8, 1),
    updatedAt: yearsAgo(3, 8, 1),
  },
  {
    id: 'user-3',
    email: 'faculty@episup.edu',
    firstName: 'Dr. Marcus',
    lastName: 'Vance',
    role: 'faculty',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=face',
    createdAt: yearsAgo(4, 0, 10),
    updatedAt: yearsAgo(4, 0, 10),
  },
  {
    id: 'user-4',
    email: 'admin@episup.edu',
    firstName: 'Dr. R.',
    lastName: 'Martinez',
    role: 'admin',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&h=200&fit=crop&crop=face',
    createdAt: yearsAgo(5, 5, 1),
    updatedAt: yearsAgo(5, 5, 1),
  },
];

/** Mock events matching the mockups */
export const MOCK_EVENTS: Event[] = [
  {
    id: 'evt-hackforge',
    title: 'Episup Annual HackForge: AI Agents in Autonomous Workflows',
    description: 'The Episup Annual HackForge is the university\'s flagship intensive design sprint focused on state-of-the-art computational systems. This semester, teams will architect and deploy self-directed Autonomous AI Agents utilizing tool-calling, reflection loops, and persistent vector memories to automate real-world academic research and campus operations workflows.',
    shortDescription: 'Intense 6-hour sprint building domain-specific autonomous workflows.',
    category: 'workshop',
    status: 'published',
    statusLabel: 'Open',
    badge: 'AI AGENTS INTENSIVE LAB',
    coverImageUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800',
    startDate: daysFromNow(4, 10, 0),
    endDate: daysFromNow(4, 16, 0),
    location: 'Turing Hall, Room 402B (North Campus)',
    isOnline: false,
    maxCapacity: 60,
    currentRegistrations: 48,
    waitlistEnabled: true,
    tags: ['Free Food', 'Collegiate', 'Hardware Provided'],
    organizerId: 'user-2',
    organizerName: 'Elena Rostova',
    host: 'ACM Student Chapter',
    clubId: 'club-aiml',
    clubName: 'Episup AI & Machine Learning Society',
    ticketCode: 'REG-8921',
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
    createdAt: daysFromNow(-50),
    updatedAt: daysFromNow(-20),
  },
  {
    id: 'evt-quant',
    title: 'Quant & Tech Leadership Roundtable',
    description: 'Direct recruiter networking, lightning talks on quant trading, and on-the-spot resume appraisals with partners from leading proprietary trading firms and tech funds.',
    shortDescription: 'Direct recruiter networking and lightning talks on quant trading.',
    category: 'career',
    status: 'published',
    statusLabel: 'Few Spots Left',
    coverImageUrl: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=800',
    startDate: daysFromNow(8, 17, 30),
    endDate: daysFromNow(8, 19, 30),
    location: 'Alumni Memorial Hall & Quad Terrace',
    isOnline: false,
    maxCapacity: 150,
    currentRegistrations: 142,
    waitlistEnabled: true,
    tags: ['Resume Review', 'Networking', 'Alumni'],
    organizerId: 'user-3',
    organizerName: 'Dr. Marcus Vance',
    host: 'Career Development Office',
    createdAt: daysFromNow(-48),
    updatedAt: daysFromNow(-18),
  },
  {
    id: 'evt-mosaic',
    title: 'Episup Global Mosaic & Performing Arts Showcase',
    description: 'Celebration of over 30 worldwide cultures through vocal performances, culinary degustations, and dance ensembles across the global student body.',
    shortDescription: 'Celebration of worldwide cultures through performance and cuisine.',
    category: 'cultural',
    status: 'published',
    statusLabel: 'Waitlist',
    coverImageUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800',
    startDate: daysFromNow(11, 19, 0),
    endDate: daysFromNow(11, 22, 0),
    location: 'Auditorium Magna, Center Campus',
    isOnline: false,
    maxCapacity: 300,
    currentRegistrations: 300,
    waitlistCount: 24,
    waitlistEnabled: true,
    tags: ['Performances', 'Cuisine', 'All Welcome'],
    organizerId: 'user-2',
    organizerName: 'Elena Rostova',
    host: 'International Student Alliance',
    createdAt: daysFromNow(-45),
    updatedAt: daysFromNow(-15),
  },
  {
    id: 'evt-iot',
    title: 'Embedded Systems & IoT Prototyping Lab',
    description: 'Hands-on micro-controller programming session. Board kits provided for registered students to keep and integrate into laboratory assignments.',
    shortDescription: 'Hands-on micro-controller programming session. Board kits provided.',
    category: 'academic',
    status: 'published',
    statusLabel: 'Open',
    coverImageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800',
    startDate: daysFromNow(14, 14, 0),
    endDate: daysFromNow(14, 17, 0),
    location: 'Franklin Lab 104, Maker Pavilion',
    isOnline: false,
    maxCapacity: 30,
    currentRegistrations: 22,
    waitlistEnabled: true,
    tags: ['Hardware', 'Lab Credit', 'Collegiate'],
    organizerId: 'user-3',
    organizerName: 'Dr. Marcus Vance',
    host: 'Dept of Electrical Engineering',
    createdAt: daysFromNow(-42),
    updatedAt: daysFromNow(-12),
  },
  {
    id: 'evt-bball',
    title: 'Inter-Faculty 3v3 Basketball Tournament',
    description: 'Bracket elimination tournament across engineering, law, medicine, and business cohorts. Free concessions and championship trophies.',
    shortDescription: 'Bracket elimination tournament across engineering, law, and medicine.',
    category: 'sports',
    status: 'published',
    statusLabel: 'Open',
    coverImageUrl: 'https://images.unsplash.com/photo-1546519638-68e109198e54?w=800',
    startDate: daysFromNow(17, 18, 30),
    endDate: daysFromNow(17, 21, 0),
    location: 'Athletic Pavilion, Court Alpha',
    isOnline: false,
    maxCapacity: 24,
    currentRegistrations: 16,
    waitlistEnabled: false,
    tags: ['Intramural', 'Free Food', 'Trophies'],
    organizerId: 'user-4',
    organizerName: 'Episup Athletics',
    host: 'Episup Varsity Athletics',
    createdAt: daysFromNow(-40),
    updatedAt: daysFromNow(-10),
  },
  {
    id: 'evt-crispr',
    title: 'Virtual Symposium: Next-Gen CRISPR Frontiers',
    description: 'Keynote address from international research fellows covering computational biology and precision gene editing with automated error-correction.',
    shortDescription: 'Keynote address covering computational biology and precision gene editing.',
    category: 'academic',
    status: 'published',
    statusLabel: 'Closed',
    coverImageUrl: 'https://images.unsplash.com/photo-1507668077129-56e32842fceb?w=800',
    startDate: daysFromNow(19, 13, 0),
    endDate: daysFromNow(19, 15, 0),
    location: 'Zoom Webinar (Link issued upon RSVP)',
    isOnline: true,
    maxCapacity: 250,
    currentRegistrations: 250,
    waitlistEnabled: false,
    tags: ['Virtual Only', 'Citations', 'Research'],
    organizerId: 'user-3',
    organizerName: 'Dr. Marcus Vance',
    host: 'Bioengineering Graduate Guild',
    createdAt: daysFromNow(-38),
    updatedAt: daysFromNow(-8),
  },
  {
    id: 'evt-quantum',
    title: 'Quantum Computing & Post-Silicon Architecture',
    description: 'Join Distinguished Professor Dr. Marcus Vance for an open laboratory exhibition and lecture on error-corrected quantum gate topologies and cryogenic qubits.',
    shortDescription: 'Open laboratory exhibition and lecture on quantum computing architectures.',
    category: 'academic',
    status: 'published',
    statusLabel: 'Few Spots Left',
    coverImageUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800',
    startDate: daysFromNow(25, 14, 0),
    endDate: daysFromNow(25, 16, 30),
    location: 'Bell Hall 104',
    isOnline: false,
    maxCapacity: 200,
    currentRegistrations: 184,
    waitlistEnabled: true,
    tags: ['Academic', 'Quantum', 'High Demand'],
    organizerId: 'user-3',
    organizerName: 'Dr. Marcus Vance',
    host: 'Organized by Quantum Lab',
    createdAt: daysFromNow(-30),
    updatedAt: daysFromNow(-6),
  },
  {
    id: 'evt-career-exec',
    title: 'Fall Tech & Engineering Executive Forum',
    description: 'Direct on-campus interviews with Fortune 100 technology leads, federal labs, and venture-backed founders seeking co-ops, summer interns, and full-time engineers.',
    shortDescription: 'Direct interviews with Fortune 100 tech leads and venture-backed founders.',
    category: 'career',
    status: 'published',
    statusLabel: 'Open',
    coverImageUrl: 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=800',
    startDate: daysFromNow(29, 9, 30),
    endDate: daysFromNow(29, 17, 0),
    location: 'University Fieldhouse',
    isOnline: false,
    maxCapacity: 500,
    currentRegistrations: 340,
    waitlistEnabled: true,
    tags: ['Career', '40+ Recruiters', 'Interviews'],
    organizerId: 'user-4',
    organizerName: 'Career Office',
    host: 'Episup Career Development Center',
    createdAt: daysFromNow(-29),
    updatedAt: daysFromNow(-5),
  },
];

/** Mock clubs matching the mockups */
export const MOCK_CLUBS: Club[] = [
  {
    id: 'club-aiml',
    code: 'C-4148',
    name: 'Episup AI & Machine Learning Society',
    shortDescription: 'Advancing practical artificial intelligence, robotics exploration, and ethical computing.',
    description: 'Founded in 2018, the Episup AI & Machine Learning Society bridges academic theory and scalable production systems. We are a community of student researchers, engineers, and ethicists dedicated to hands-on exploration of contemporary AI models through weekly technical workshops, university lab integrations, and open-source project incubators.',
    category: 'technology',
    foundedYear: 2018,
    facultySponsor: 'Prof. Alan Turing Hall',
    presidentId: 'user-2',
    presidentName: 'Elena Rostova',
    memberCount: 142,
    meetingTime: 'Wednesdays 6:00 PM',
    location: 'Turing Hall, Room 304',
    isPublic: true,
    requiresApproval: false,
    badge: 'Public',
    isJoined: true,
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
    id: 'club-debate',
    name: 'Collegiate Debating Union',
    shortDescription: 'National parliamentary forensics and competitive debate.',
    description: 'National parliamentary forensics and competitive debate. Fostering rhetorical mastery, civic policy analysis, and inter-varsity championships across North American circuits.',
    category: 'academic',
    foundedYear: 1964,
    presidentId: 'user-2',
    presidentName: 'Jordan Patel',
    memberCount: 58,
    meetingTime: 'Thursdays 7:30 PM',
    location: 'Franklin Hall 102',
    isPublic: false,
    requiresApproval: true,
    badge: 'Approval Required',
    isJoined: false,
    coverImageUrl: 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=1200',
    tags: ['Debate', 'Public Policy', 'Forensics'],
    createdAt: yearsAgo(62, 8, 1),
    updatedAt: daysFromNow(-25),
  },
  {
    id: 'club-solar',
    name: 'Episup Solar Racing Team',
    shortDescription: 'Cross-disciplinary student engineering organization designing street-legal solar cars.',
    description: 'Cross-disciplinary student engineering organization designing, manufacturing, and racing street-legal solar vehicles in the American Solar Challenge and World Solar Challenge.',
    category: 'technology',
    foundedYear: 2016,
    presidentId: 'user-3',
    presidentName: 'Marcus Vance',
    memberCount: 89,
    meetingTime: 'Saturdays 10:00 AM',
    location: 'Maker High Bay',
    isPublic: false,
    requiresApproval: true,
    badge: 'Approval Required',
    isJoined: false,
    coverImageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=1200',
    tags: ['Clean Energy', 'Robotics', 'Aerodynamics'],
    createdAt: yearsAgo(10, 8, 1),
    updatedAt: daysFromNow(-22),
  },
  {
    id: 'club-chronicle',
    name: 'Campus Chronicle Journalism',
    shortDescription: 'The independent student voice of Episup University since 1921.',
    description: 'The independent voice of Episup University. Investigating campus governance, cultural movements, investigative reporting, digital podcasting, and photojournalism.',
    category: 'arts',
    foundedYear: 1921,
    presidentId: 'user-1',
    presidentName: 'Priya Sharma',
    memberCount: 115,
    meetingTime: 'Mondays 5:00 PM',
    location: 'Media Center Annex',
    isPublic: true,
    requiresApproval: false,
    badge: 'Public',
    isJoined: true,
    coverImageUrl: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1200',
    tags: ['Journalism', 'Editorial', 'Photography'],
    createdAt: yearsAgo(105, 8, 1),
    updatedAt: daysFromNow(-18),
  },
  {
    id: 'club-tutoring',
    name: 'Peer Tutoring & Mentorship Guild',
    shortDescription: 'Empowering student academic success through structured peer-to-peer tutoring.',
    description: 'Empowering student academic success through structured peer-to-peer tutoring in STEM, humanities, and undergraduate research mentorship. Provost endorsed.',
    category: 'service',
    foundedYear: 2012,
    presidentId: 'user-3',
    presidentName: 'Sarah Jenkins',
    memberCount: 230,
    meetingTime: 'Tuesdays 4:30 PM',
    location: 'Library Learning Commons',
    isPublic: true,
    requiresApproval: false,
    badge: 'Public',
    isJoined: false,
    coverImageUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200',
    tags: ['Peer Tutoring', 'Mentorship', 'Volunteering'],
    createdAt: yearsAgo(14, 8, 1),
    updatedAt: daysFromNow(-16),
  },
  {
    id: 'club-rowing',
    name: 'Episup Rowing & Wilderness Club',
    shortDescription: 'Collegiate sculling conditioning on Lake Aluna with weekend backpacking.',
    description: 'Combining collegiate sculling conditioning on Lake Aluna with weekend backpacking, alpine excursions, and conservation stewardship across state parks.',
    category: 'sports',
    foundedYear: 2005,
    presidentId: 'user-4',
    presidentName: 'Julian Chen',
    memberCount: 78,
    meetingTime: 'Saturdays 7:00 AM',
    location: 'Aluna Boathouse',
    isPublic: true,
    requiresApproval: false,
    badge: 'Public',
    isJoined: false,
    coverImageUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=1200',
    tags: ['Athletics', 'Rowing', 'Outdoor Adventures'],
    createdAt: yearsAgo(21, 8, 1),
    updatedAt: daysFromNow(-15),
  },
];

/** Mock club memberships */
export const MOCK_MEMBERSHIPS: ClubMembership[] = [
  {
    id: 'mem-1',
    clubId: 'club-aiml',
    userId: 'user-1',
    role: 'member',
    status: 'active',
    joinedAt: yearsAgo(2, 8, 1),
  },
  {
    id: 'mem-2',
    clubId: 'club-chronicle',
    userId: 'user-1',
    role: 'president',
    status: 'active',
    joinedAt: yearsAgo(2, 9, 15),
  },
  // Pending requests on an approval-gated club, so the club-admin approval
  // queue has something to review instead of always rendering empty.
  {
    id: 'mem-3',
    clubId: 'club-debate',
    userId: 'user-3',
    role: 'member',
    status: 'pending',
    joinedAt: daysFromNow(-3),
  },
  {
    id: 'mem-4',
    clubId: 'club-debate',
    userId: 'user-4',
    role: 'member',
    status: 'pending',
    joinedAt: daysFromNow(-1),
  },
  {
    id: 'mem-5',
    clubId: 'club-debate',
    userId: 'user-2',
    role: 'president',
    status: 'active',
    joinedAt: yearsAgo(1, 8, 20),
  },
];

/** Mock announcements matching the dashboard and admin */
export const MOCK_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-1',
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
    id: 'ann-2',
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
    id: 'ann-3',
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

/** Mock notifications */
export const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: 'notif-1',
    userId: 'user-1',
    type: 'event_registration',
    title: 'Registration Confirmed: Episup Annual HackForge',
    message: 'Your ticket #REG-8921 is confirmed for HackForge on March 14th in Turing Hall 402B.',
    data: { eventId: 'evt-hackforge', action: 'view_event' },
    isRead: false,
    createdAt: hoursFromNow(-2),
  },
  {
    id: 'notif-2',
    userId: 'user-1',
    type: 'event_reminder',
    title: 'AI in Robotics Symposium: Ethics & Hardware Frontiers',
    message: 'Confirmed #REG-9104. Online webinar link verified. Starting at 01:30 PM EST.',
    data: { eventId: 'evt-hackforge', action: 'view_event' },
    isRead: false,
    createdAt: hoursFromNow(-6),
  },
  {
    id: 'notif-3',
    userId: 'user-1',
    type: 'club_announcement',
    title: 'Design Guild: Lead Designer milestone approved',
    message: 'Your Fall portfolio review milestone was verified by the faculty advisor.',
    data: { clubId: 'club-aiml', action: 'view_club' },
    isRead: false,
    createdAt: hoursFromNow(-20),
  },
  {
    id: 'notif-4',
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
    id: 'notif-5',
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

/** Mock dashboard stats matching the exact mockup numbers */
export const MOCK_DASHBOARD_STATS: DashboardStats = {
  totalEvents: 48,
  upcomingEvents: 4,
  totalClubs: 124,
  myClubs: 3,
  unreadNotifications: 5,
  pendingRegistrations: 1,
};

/** Mock admin club approvals */
export interface AdminClubApproval {
  id: string;
  name: string;
  regCode: string;
  presidentName: string;
  presidentDept: string;
  presidentAvatar: string;
  category: string;
  submissionDate: string;
  constitutionFile: string;
  status: 'pending' | 'approved' | 'rejected';
}

export const MOCK_ADMIN_CLUB_APPROVALS: AdminClubApproval[] = [
  {
    id: 'app-1',
    name: 'Quantum Computing Society',
    regCode: '#REG-QC-8109',
    presidentName: 'Elena Rostova',
    presidentDept: 'Phys & CS Dept',
    presidentAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100',
    category: 'Academic / Tech',
    submissionDate: 'Oct 28, 2024',
    constitutionFile: 'qcs_bylaws.pdf',
    status: 'pending',
  },
  {
    id: 'app-2',
    name: 'Vanguard Architecture Guild',
    regCode: '#REG-AG-9931',
    presidentName: 'Julian Chen',
    presidentDept: 'Arch & Urbanism',
    presidentAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100',
    category: 'Fine Arts / Studio',
    submissionDate: 'Oct 27, 2024',
    constitutionFile: 'guild_charter.pdf',
    status: 'pending',
  },
  {
    id: 'app-3',
    name: 'Bioethics & CRISPR Forum',
    regCode: '#REG-BF-4412',
    presidentName: 'Marcus Vance',
    presidentDept: 'Biomedical Eng',
    presidentAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100',
    category: 'Research Colloquium',
    submissionDate: 'Oct 25, 2024',
    constitutionFile: 'ethics_charter.pdf',
    status: 'pending',
  },
  {
    id: 'app-4',
    name: 'Metropolitan Mutual Aid Network',
    regCode: '#REG-MN-1024',
    presidentName: 'Sarah Jenkins',
    presidentDept: 'Social Welfare',
    presidentAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100',
    category: 'Community Service',
    submissionDate: 'Oct 24, 2024',
    constitutionFile: 'mman_bylaws.pdf',
    status: 'pending',
  },
];

/** Mock admin platform audit logs */
export interface AdminAuditLog {
  id: string;
  type: 'security' | 'governance' | 'broadcast' | 'iam';
  title: string;
  timeAgo: string;
  detail: string;
  badge: string;
  actor: string;
}

export const MOCK_ADMIN_AUDIT_LOGS: AdminAuditLog[] = [
  {
    id: 'log-1',
    type: 'security',
    title: 'Anomalous Session Suspended',
    timeAgo: '4m ago',
    detail: 'IP 194.26.29.11 triggered brute token defense on /api/v1/auth. Account temp locked.',
    badge: 'SECURITY DEF',
    actor: 'GuardBot-Core',
  },
  {
    id: 'log-2',
    type: 'governance',
    title: 'Charter Approved',
    timeAgo: '28m ago',
    detail: 'Robotics & Mechatronics Lab constitution ratified by Assoc. Dean Martinez.',
    badge: 'GOVERNANCE',
    actor: 'Dr. R. Martinez',
  },
  {
    id: 'log-3',
    type: 'broadcast',
    title: 'Emergency Alert Pushed',
    timeAgo: '1h 14m ago',
    detail: '"North Quad Steam Pipe Repairs: Hall C Detour" broadcasted to all enrolled students and mobile app push.',
    badge: 'BROADCAST',
    actor: 'Priya Sharma',
  },
  {
    id: 'log-4',
    type: 'iam',
    title: 'Moderator Role Assigned',
    timeAgo: '3h ago',
    detail: 'Granted Event Moderation rights to Alex Mercer (Lead Student Council).',
    badge: 'IAM POLICY',
    actor: 'System Root',
  },
];

/** Helper to simulate async API call */
export function simulateApiCall<T>(data: T, delayMs = 150): Promise<T> {
  return new Promise(resolve => setTimeout(() => resolve(data), delayMs));
}

/** Pagination helper */
export function paginate<T>(items: T[], page = 1, limit = 10): { data: T[]; total: number; page: number; limit: number; totalPages: number } {
  const start = (page - 1) * limit;
  const end = start + limit;
  return {
    data: items.slice(start, end),
    total: items.length,
    page,
    limit,
    totalPages: Math.ceil(items.length / limit),
  };
}
