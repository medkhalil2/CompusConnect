/** Hands a file to the browser's download flow. `data` is the file's bytes; `type` its MIME type when `data` is not already a Blob. */
export function downloadFile(data: BlobPart, filename: string, type = 'application/octet-stream'): void {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
