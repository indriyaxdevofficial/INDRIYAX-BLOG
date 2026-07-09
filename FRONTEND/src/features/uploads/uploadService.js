import apiClient from '../../api/client';

/**
 * Standard Response Envelope: { success, message?, data: { url } }.
 * unwrap() tolerates whether the interceptor already peeled a layer.
 */
const unwrap = (res) => {
  if (res && res.data && typeof res.data === 'object' && 'success' in res.data) {
    return res.data.data;
  }
  if (res && typeof res === 'object' && 'success' in res && 'data' in res) {
    return res.data;
  }
  return res?.data ?? res;
};

export const uploadService = {
  /**
   * Upload an image — POST /api/v1/uploads/image
   * Returns the public URL **string**. Throws if the server didn't return one.
   *
   * folder: 'events' | 'posts' | 'avatars' | 'misc'  (anything else -> 'misc')
   *
   * ── Why this is written so defensively ──────────────────────────────
   * apiClient sets a default `Content-Type: application/json`. Axios v1
   * inspects that header: if it says JSON *and* the body is FormData, it
   * runs `formDataToJSON()` and JSON.stringifies it — silently destroying
   * the file before it is sent. The server then sees no file.
   *
   * Two belts, one pair of braces:
   *   1) `Content-Type: undefined` removes the default so the browser can
   *      set `multipart/form-data; boundary=...` itself (the boundary is
   *      mandatory; hard-coding the string without it breaks parsing).
   *   2) `transformRequest: [(d) => d]` bypasses axios's body transforms
   *      entirely, so the FormData is passed through untouched regardless
   *      of header-merging behaviour in any axios version.
   */
  uploadImage: async (file, folder = 'misc') => {
    const formData = new FormData();
    formData.append('file', file);          // field name MUST be "file"
    if (folder) formData.append('folder', folder);

    const response = await apiClient.post('/api/v1/uploads/image', formData, {
      headers: { 'Content-Type': undefined },
      transformRequest: [(data) => data],
    });

    const data = unwrap(response);
    const url = data?.url;

    // Never hand a falsy/garbage value back to the UI: an empty URL upstream
    // is what lets a "successful" upload quietly erase a saved photo.
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
      throw new Error('Upload succeeded but no image URL was returned.');
    }
    return url;
  },
};