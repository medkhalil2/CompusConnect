import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AdminComponent } from './admin.component';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { downloadFile } from '../../core/services/download';
import { AuditLog, Club, PaginatedResponse } from '../../core/models';

jest.mock('../../core/services/download', () => ({ downloadFile: jest.fn() }));

function club(id: string, name: string): Club {
  return {
    id,
    name,
    description: 'd',
    category: 'Technology',
    tags: [],
    presidentId: 'p1',
    presidentName: 'Grace Hopper',
    memberCount: 0,
    isPublic: true,
    requiresApproval: false,
    approvalStatus: 'pending',
    createdBy: 'p1',
    createdAt: new Date(2025, 9, 1),
    updatedAt: new Date(2025, 9, 1),
  };
}

function page<T>(data: T[], over: Partial<PaginatedResponse<T>> = {}): PaginatedResponse<T> {
  return { data, total: data.length, page: 1, limit: 10, totalPages: 1, ...over };
}

const AUDIT: AuditLog = {
  id: 'a1',
  actorId: 'x',
  actorName: 'Root Admin',
  action: 'club.approve',
  targetType: 'club',
  targetId: 'c1',
  summary: 'Approved club "Chess"',
  category: 'governance',
  createdAt: new Date(2025, 9, 2),
};

describe('AdminComponent', () => {
  let fixture: ComponentFixture<AdminComponent>;
  let component: AdminComponent;
  let el: HTMLElement;
  let admin: Record<'getStats' | 'getPendingClubs' | 'decideClub' | 'getAudit' | 'getUsers' | 'setUserRole' | 'broadcast' | 'exportCsv', jest.Mock>;
  let toast: { success: jest.Mock; error: jest.Mock; info: jest.Mock; warning: jest.Mock };
  let alertSpy: jest.SpyInstance;

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const rowFor = (name: string): HTMLElement | undefined =>
    Array.from(el.querySelectorAll<HTMLElement>('.approvals-table tbody tr')).find(r => r.textContent?.includes(name));

  beforeEach(async () => {
    alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => undefined);
    admin = {
      getStats: jest.fn().mockResolvedValue({
        totalUsers: 1234,
        totalEvents: 77,
        upcomingEvents: 21,
        totalClubs: 19,
        pendingClubs: 2,
        totalAnnouncements: 58,
        totalRegistrations: 640,
      }),
      getPendingClubs: jest.fn().mockResolvedValue(page([club('c1', 'Chess Society'), club('c2', 'Robotics Guild')])),
      decideClub: jest.fn().mockResolvedValue(club('c1', 'Chess Society')),
      getAudit: jest.fn().mockResolvedValue(page([AUDIT], { limit: 8 })),
      getUsers: jest.fn().mockResolvedValue(page([])),
      setUserRole: jest.fn(),
      broadcast: jest.fn(),
      exportCsv: jest.fn(),
    };
    toast = { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        provideRouter([]),
        { provide: AdminService, useValue: admin },
        { provide: AuthService, useValue: { currentUser: () => ({ firstName: 'Root', lastName: 'Admin' }) } },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    await settle();
  });

  afterEach(() => alertSpy.mockRestore());

  it('admin stats render the server counts', () => {
    const tiles = Array.from(el.querySelectorAll('.kpi-metric-card')).map(t => t.textContent ?? '');
    expect(tiles).toHaveLength(4);
    expect(tiles[0]).toContain('77');
    expect(tiles[0]).toContain('21 upcoming');
    expect(tiles[1]).toContain('19');
    expect(tiles[1]).toContain('2 pending review');
    expect(tiles[2]).toContain('1234');
    expect(tiles[3]).toContain('58');
  });

  it('shows no invented figure once the counts are known', () => {
    const text = el.textContent ?? '';
    for (const invented of ['8,420', '95%', '99.98', 'PostgreSQL', 'Redis', '2FA', 'EP-AD-0922', 'campus-core']) {
      expect(text).not.toContain(invented);
    }
  });

  it('reports a failed refresh instead of silently keeping stale numbers', async () => {
    admin.getStats.mockRejectedValue(new HttpErrorResponse({ status: 500 }));
    await component.refresh();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('renders the pending clubs and the audit log from the server', () => {
    expect(rowFor('Chess Society')?.textContent).toContain('Grace Hopper');
    expect(rowFor('Robotics Guild')).toBeTruthy();
    expect(el.querySelector('.audit-stream-list')?.textContent).toContain('Approved club "Chess"');
    expect(el.querySelector('.audit-stream-list')?.textContent).toContain('Root Admin');
  });

  it('approve club calls the api and removes the row on success', async () => {
    rowFor('Chess Society')!.querySelector<HTMLButtonElement>('.btn-approve')!.click();
    await settle();

    expect(admin.decideClub).toHaveBeenCalledWith('c1', 'approved', undefined);
    expect(rowFor('Chess Society')).toBeUndefined();
    expect(rowFor('Robotics Guild')).toBeTruthy();
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('rejecting a club needs a reason and sends it', async () => {
    rowFor('Robotics Guild')!.querySelector<HTMLButtonElement>('.btn-reject')!.click();
    fixture.detectChanges();
    expect(admin.decideClub).not.toHaveBeenCalled();

    // Empty reason: the server would refuse, so the UI does not even ask.
    await component.confirmReject();
    expect(admin.decideClub).not.toHaveBeenCalled();

    component.rejectReason.set('Constitution missing');
    await component.confirmReject();
    await settle();

    expect(admin.decideClub).toHaveBeenCalledWith('c2', 'rejected', 'Constitution missing');
    expect(rowFor('Robotics Guild')).toBeUndefined();
  });

  it('admin surfaces a failed action as an error, never alert()', async () => {
    admin.decideClub.mockRejectedValue(new HttpErrorResponse({ status: 409, error: { code: 'NOT_PENDING', message: 'This club has already been decided' } }));

    // Called directly: under zone.js a rejection raised inside a DOM event dispatch is reported as unhandled by the
    // test environment before the handler's `await` has attached, which would fail this test for the wrong reason.
    await component.approveClub(component.pending()[0]!);
    await settle();

    expect(toast.error).toHaveBeenCalledWith(expect.any(String), 'This club has already been decided');
    expect(toast.success).not.toHaveBeenCalled();
    expect(rowFor('Chess Society')).toBeTruthy(); // still pending as far as anyone knows
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('no handler in the page calls alert()', async () => {
    admin.exportCsv.mockRejectedValue(new HttpErrorResponse({ status: 500 }));
    await component.exportCsv('users');
    await component.refresh();
    component.toggleBroadcast();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('does not offer the 2FA or charter actions', () => {
    const text = el.textContent ?? '';
    expect(text).not.toMatch(/2FA/);
    expect(text).not.toMatch(/charter/i);
    expect(text).not.toMatch(/SMS/);
  });

  it('broadcast sends the announcement to the server and reports delivery as in-app', async () => {
    admin.broadcast.mockResolvedValue({ id: 'b1' });
    component.toggleBroadcast();
    component.broadcastForm.setValue({ title: 'Closure', content: 'Campus closed Friday', type: 'emergency' });

    await component.sendBroadcast();

    expect(admin.broadcast).toHaveBeenCalledWith({ title: 'Closure', content: 'Campus closed Friday', type: 'emergency' });
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(component.broadcastForm.value.title).toBeFalsy();
  });

  it('broadcast keeps the draft when the server refuses it', async () => {
    admin.broadcast.mockRejectedValue(new HttpErrorResponse({ status: 500 }));
    component.broadcastForm.setValue({ title: 'Closure', content: 'Campus closed Friday', type: 'global' });

    await component.sendBroadcast();

    expect(toast.error).toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(component.broadcastForm.value.title).toBe('Closure');
  });

  it('export downloads through the api', async () => {
    const csv = new Blob(['id,email\n']);
    admin.exportCsv.mockResolvedValue(csv);

    await component.exportCsv('events');

    expect(admin.exportCsv).toHaveBeenCalledWith('events');
    expect(downloadFile).toHaveBeenCalledWith(csv, 'events.csv', 'text/csv');
    expect(toast.success).toHaveBeenCalled();
  });

  it('refuses to revoke the last admin and says why', async () => {
    const select = document.createElement('select');
    select.innerHTML = '<option value="admin">a</option><option value="student">s</option>';
    select.value = 'student';
    admin.setUserRole.mockRejectedValue(new HttpErrorResponse({ status: 409, error: { code: 'LAST_ADMIN', message: 'Cannot remove the last admin' } }));

    await component.changeRole(
      { id: 'u1', email: 'a@b.c', firstName: 'A', lastName: 'B', role: 'admin', createdAt: new Date(), updatedAt: new Date() },
      select,
    );

    expect(toast.error).toHaveBeenCalledWith(expect.any(String), 'Cannot remove the last admin');
    expect(select.value).toBe('admin'); // the control goes back to what the server still holds
  });
});
