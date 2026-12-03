/** Codes d'erreur de l'API du cycle de vie et leur statut HTTP (`BACKEND_BRIEF.md`), partagés par le client local et le serveur. */
export type ApiErrorCode =
  | 'unknown_user'
  | 'forbidden'
  | 'not_found'
  | 'invalid_transition'
  | 'missing_reason'
  | 'closure_too_soon'
  | 'invalid_request'

export const STATUS_BY_ERROR: Readonly<Record<ApiErrorCode, number>> = {
  unknown_user: 401,
  forbidden: 403,
  not_found: 404,
  invalid_transition: 409,
  missing_reason: 400,
  closure_too_soon: 400,
  invalid_request: 400,
}
