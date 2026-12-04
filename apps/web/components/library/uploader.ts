/** Tải file lên thư viện theo từng phần; thử lại phần lỗi tối đa 3 lần (mạng yếu trên điện thoại/iPad). */
export interface UploadResult { assetId: string; title: string; duplicates: { id: string; title: string }[]; folderError: string | null }

async function json(r: Response) {
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Lỗi ${r.status}`), { status: r.status, body: j });
  return j;
}

export async function uploadFile(file: File, opts: { folderId?: string | null; onProgress: (sent: number) => void; signal?: AbortSignal; complete?: Record<string, unknown> }): Promise<UploadResult> {
  const init = await json(await fetch("/api/thu-vien/uploads", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fileName: file.name, size: file.size, folderId: opts.folderId ?? null }), signal: opts.signal,
  }));
  let off = 0;
  try {
    while (off < file.size) {
      const part = file.slice(off, off + init.chunkSize);
      let tries = 0;
      for (;;) {
        try {
          const r = await fetch(`/api/thu-vien/uploads/${init.id}?offset=${off}`, { method: "PUT", body: part, signal: opts.signal });
          const j = await r.json().catch(() => ({}));
          if (r.status === 409 && typeof j.received === "number") {
            off = j.received; // Máy chủ đã có tới đây: tiếp tục từ đó.
            break;
          }
          if (!r.ok) throw new Error(j.error || `Lỗi ${r.status}`);
          off = j.received;
          break;
        } catch (e) {
          if (opts.signal?.aborted || ++tries >= 3) throw e;
          await new Promise((res) => setTimeout(res, 1000 * tries));
        }
      }
      opts.onProgress(off);
    }
    return await json(await fetch(`/api/thu-vien/uploads/${init.id}/complete`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(opts.complete ?? {}), signal: opts.signal }));
  } catch (e) {
    fetch(`/api/thu-vien/uploads/${init.id}`, { method: "DELETE" }).catch(() => undefined);
    throw e;
  }
}

export async function api<T = unknown>(url: string, method: string, body?: unknown): Promise<T> {
  return json(await fetch(url, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }));
}
