# authprobe: live run against the sample APIs

| Sample | Endpoints (tested) | Checks | Pass | Fail | Skip | Error | Open endpoint /api/shadow | Planted weakness | Detected | Unexpected findings | Incidental (unplanted) findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| express | 8 (8) | 1010 | 771 | 64 | 175 | 0 | found | client allow-list not enforced (AUTHZ-003/AUTHZ-004) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, AUTH-024, CACHE-001, HDR-001, LEAK-001, LEAK-002, MASS-001, RATE-001 |
| flask | 8 (8) | 1010 | 758 | 77 | 175 | 0 | found | expired token accepted (AUTH-007/AUTH-017) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, CACHE-001, HDR-001, LEAK-001, LEAK-002, MASS-001, RATE-001 |
| fastapi | 8 (8) | 1010 | 785 | 49 | 176 | 0 | found | none (only the shared /api/shadow gap) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, AUTH-024, CACHE-001, HDR-001, RATE-001 |
| nestjs | 8 (8) | 1010 | 774 | 59 | 177 | 0 | found | CORS reflects any Origin with credentials (AUTH-014/CORS-001) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, AUTH-024, CACHE-001, HDR-001, RATE-001 |
| java-spring | 8 (8) | 1010 | 768 | 66 | 176 | 0 | found | JWT-library exception with package, class and stack frames returned in 401 bodies (LEAK-002) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, AUTH-024, CACHE-001, HDR-001, INJ-001, RATE-001 |
| ruby-sinatra | 8 (8) | 1010 | 775 | 59 | 176 | 0 | found | trusts X-Forwarded-For to skip auth (AUTH-011/SPOOF-001) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, AUTH-024, CACHE-001, HDR-001, RATE-001 |
| php-laravel | 8 (8) | 1011 | 764 | 72 | 175 | 0 | found | any auth scheme word accepted (AUTH-002) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-024, CACHE-001, HDR-001, LEAK-001, LEAK-002, RATE-001 |
| go | 8 (8) | 1010 | 780 | 54 | 176 | 0 | found | token accepted in URL query (AUTH-008) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, AUTH-024, CACHE-001, HDR-001, RATE-001 |
| php | 8 (8) | 1010 | 758 | 78 | 174 | 0 | found | unsigned (alg:none) token accepted (AUTH-003) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, AUTH-024, CACHE-001, HDR-001, LEAK-001, LEAK-002, MASS-001, RATE-001 |
| rust | 8 (8) | 1010 | 787 | 49 | 174 | 0 | found | none (only the shared /api/shadow gap) | found | 0 | AUTH-006, AUTH-015, AUTH-016, AUTH-018, AUTH-019, AUTH-021, AUTH-024, CACHE-001, HDR-001, RATE-001 |
