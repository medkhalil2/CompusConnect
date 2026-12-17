import { downloadFile } from './download';

describe('downloadFile', () => {
  const createObjectURL = jest.fn(() => 'blob:fake');
  const revokeObjectURL = jest.fn();
  let clicked: HTMLAnchorElement | undefined;

  beforeEach(() => {
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    clicked = undefined;
    // Capturing the clicked anchor is the point of this spy.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked = this; });
  });

  afterEach(() => jest.restoreAllMocks());

  it('wraps raw data in a typed Blob, clicks a download link and revokes the URL', () => {
    downloadFile('a,b', 'x.csv', 'text/csv');

    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toBe('text/csv');
    expect(blob.size).toBe(3);
    expect(clicked?.download).toBe('x.csv');
    expect(clicked?.href).toBe('blob:fake');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake');
  });

  it('passes an existing Blob through untouched', () => {
    const blob = new Blob(['z'], { type: 'text/plain' });
    downloadFile(blob, 'z.txt');
    expect((createObjectURL.mock.calls[0] as unknown as [Blob])[0]).toBe(blob);
  });

  it('defaults the MIME type to octet-stream', () => {
    downloadFile('q', 'q.bin');
    expect((createObjectURL.mock.calls[0] as unknown as [Blob])[0].type).toBe('application/octet-stream');
  });
});
