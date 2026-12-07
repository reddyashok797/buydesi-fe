interface PresignedUploadUrl {
  url: string;
  /**
   * Headers the URL was signed with — they MUST be sent verbatim on the PUT or
   * S3 rejects the request (403, SignatureDoesNotMatch). For KYC this includes
   * `x-amz-server-side-encryption: AES256` alongside the signed `Content-Type`.
   */
  headers?: Record<string, string>;
  fields?: Record<string, string>;
  /** Backend returns `s3Key`; older/alt shapes may use `key`. */
  s3Key?: string;
  key?: string;
}

/**
 * A PUT that reports how far it has got.
 *
 * `fetch` cannot say — it resolves once, at the end — so a progress bar over
 * it is a lie that jumps 0 to 100. XHR still exposes upload events, which is
 * the only way to show a phone photo crawling up a slow connection. Used only
 * when a caller asks for progress; everything else stays on `fetch`.
 */
const putWithProgress = (
  url: string,
  headers: Record<string, string>,
  file: File,
  onProgress: (fraction: number) => void,
): Promise<void> =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(1);
        resolve();
      } else {
        reject(new Error(`S3 upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('S3 upload failed'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));
    xhr.send(file);
  });

/**
 * Uploads a file to S3 using a presigned URL. Supports both the PUT-style
 * URL (no fields) and POST-style policy URL (with fields) shapes the
 * backend may return.
 *
 * `onProgress` is optional and reports a 0–1 fraction of the bytes sent.
 */
export const uploadToPresignedUrl = async (
  presigned: PresignedUploadUrl,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<string> => {
  const key = presigned.s3Key ?? presigned.key ?? '';

  if (presigned.fields) {
    // POST policy form upload
    const form = new FormData();
    for (const [k, v] of Object.entries(presigned.fields)) form.append(k, v);
    form.append('file', file);
    const res = await fetch(presigned.url, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`S3 upload failed (${res.status})`);
  } else {
    // PUT URL — send exactly the headers the URL was signed with (the signed
    // Content-Type and any server-side-encryption header). Falling back to the
    // file's own content type only when the backend didn't return headers.
    const headers = presigned.headers ?? {
      'Content-Type': file.type || 'application/octet-stream',
    };
    if (onProgress) {
      await putWithProgress(presigned.url, headers, file, onProgress);
    } else {
      const res = await fetch(presigned.url, { method: 'PUT', headers, body: file });
      if (!res.ok) throw new Error(`S3 upload failed (${res.status})`);
    }
  }
  return key;
};
