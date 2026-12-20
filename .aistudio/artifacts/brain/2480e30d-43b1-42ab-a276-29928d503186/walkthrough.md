# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 3

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| CORS Origin Fallback | `worker/src/index.ts` | 25 | `resolveCorsOrigin` returned the first configured origin even when an unmatched `Origin` header was present. | Low | Fixed | Restricted `resolveCorsOrigin` to return the origin only on exact allowlist match (and empty string otherwise). |
| Unhandled Worker Exceptions | `worker/src/index.ts` | 66 | Uncaught runtime or binding errors could bubble outside `fetch`, returning non-JSON responses without CORS headers. | Medium | Fixed | Wrapped route dispatch in a top-level `try/catch` returning sanitized `500` JSON with CORS and `noindex` headers. |
| Header Compatibility & Post-Read Size Check | `worker/src/galleryHandlers.ts` | 326 | File size was validated on `file.size` before reading bytes and `Content-Disposition` lacked an ASCII fallback for non-ASCII filenames. | Low | Fixed | Re-verified `buffer.byteLength` against `maxFileSizeBytes` and added RFC 6266 ASCII fallback + `filename*=UTF-8''` in both gallery and admin media responses. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Server Secrets & Passcodes | `worker/src/adminHandlers.ts`, `worker/src/galleryHandlers.ts` | `ADMIN_PASSCODE`, `GALLERY_ACCESS_CODE`, and `SESSION_SECRET` stay strictly in Cloudflare Worker secrets (`env.*`), with PBKDF2-SHA256 one-time fallback when `ADMIN_PASSCODE` is unset. |
| Database Queries | `worker/src/galleryHandlers.ts`, `worker/src/adminHandlers.ts` | Every Cloudflare D1 query uses `.prepare(...).bind(...)` parameterized statements. |
| Session Token Handling | `src/pages/GalleryPage.tsx`, `src/pages/AdminPage.tsx`, `src/components/AuthorizedImage.tsx` | Tokens remain strictly in React memory (never `localStorage`/`sessionStorage`); admin media fetches use `Authorization: Bearer` headers into temporary Blob URLs. |
| File Upload Validation | `worker/src/security.ts`, `worker/src/galleryHandlers.ts` | Binary magic-byte inspection permits only authentic JPEG, PNG, or WEBP files within configured size, batch, and session quotas. |
| Search Engine Exclusion | `public/robots.txt`, `public/_headers`, `src/pages/GalleryPage.tsx`, `src/pages/AdminPage.tsx` | Disallows `/api/`, `/galeria`, and `/admin` in `robots.txt` and emits `X-Robots-Tag` / `<meta name="robots" content="noindex, nofollow">`. |

## PoC Verification

### Unhandled Worker Exception & CORS Allowlist Check

#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Origin Fallback & Uncaught Exception Handling |
| Impact | Medium |
| Affected File | `worker/src/index.ts:25` |
| Test Scenario | Request arriving with `Origin: https://untrusted.example` or hitting an unexpected D1/R2 failure during request handling |

#### How It Was Fixed
`resolveCorsOrigin` now returns an empty string whenever `Origin` is absent or not in `ALLOWED_ORIGIN`, and the Worker `fetch` dispatcher catches unexpected errors to return a sanitized `500` JSON payload with `X-Content-Type-Options: nosniff` and `X-Robots-Tag: noindex, nofollow`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with `Origin: https://untrusted.example` enters `fetch` at `worker/src/index.ts:62` | Enters CORS header helper |
| 2 | `resolveCorsOrigin` checks `allowed.includes(requestOrigin)` at `worker/src/index.ts:31` | Returns `''` so `Access-Control-Allow-Origin` is omitted |
| 3 | Any runtime error inside route dispatch reaches `catch` at `worker/src/index.ts:210` | Returns sanitized JSON `500` without leaking internals (**Handled Safely**) |

#### Conclusion
**Fix Verified** - Untrusted origins no longer receive a fallback CORS header and unexpected Worker exceptions always return clean, non-leaky JSON responses.
