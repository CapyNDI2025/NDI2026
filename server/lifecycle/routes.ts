import type { IncomingMessage, ServerResponse } from 'node:http'
import { STATUS_BY_ERROR } from '../../src/features/account-lifecycle/api-errors.ts'
import type { ApiErrorCode } from '../../src/features/account-lifecycle/api-errors.ts'
import { DAY_MS, ONBOARDING_STEP_IDS } from '../../src/features/account-lifecycle/config.ts'
import { exportFileName, exportJson } from '../../src/features/account-lifecycle/export.ts'
import type { ExportOutcome } from '../../src/features/account-lifecycle/export.ts'
import { epochToIsoDate } from '../../src/features/account-lifecycle/format.ts'
import { isAccessRequest, isLifecycleEvent } from '../../src/features/account-lifecycle/state-schema.ts'
import type {
  AccessRequest,
  LifecycleEvent,
  LifecycleState,
  OnboardingStepId,
} from '../../src/features/account-lifecycle/types.ts'
import { validateRequest } from '../../src/features/account-lifecycle/validation.ts'
import { HttpError, readJsonBody, sendJson, sendText } from '../http/respond.ts'
import type { RouteHandler, RouteParams, Router } from '../http/router.ts'
import type { EventHub } from '../http/sse.ts'

export type ServiceError = Exclude<ApiErrorCode, 'invalid_request'>
export type ServiceResult = { readonly ok: true } | { readonly ok: false; readonly error: ServiceError }

export interface LifecycleService {
  readonly snapshot: () => { readonly state: LifecycleState; readonly now: number }
  readonly submit: (request: AccessRequest) => string // accountId
  readonly dispatch: (accountId: string, event: LifecycleEvent, userId: string) => ServiceResult
  readonly completeOnboarding: (accountId: string, stepId: OnboardingStepId, userId: string) => ServiceResult
  readonly advanceClock: (userId: string, ms: number) => ServiceResult
  readonly resetClock: (userId: string) => ServiceResult
  readonly resetDemo: (userId: string) => ServiceResult
  /** Droit d'accès et de portabilité (RGPD) : lecture seule, réservée au titulaire du compte. */
  readonly exportData: (accountId: string, userId: string) => ExportOutcome
}

const BASE = '/api/lifecycle'
const MAX_ADVANCE_MS = 30 * DAY_MS

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function invalidRequest(): HttpError {
  return new HttpError(400, 'invalid_request')
}

/** Paramètre de chemin obligatoire ; son absence est une requête invalide. */
export function requireParam(params: RouteParams, name: string): string {
  const value = params[name]
  if (value === undefined) throw invalidRequest()
  return value
}

/** Corps JSON qui doit être un objet. */
async function readObject(req: IncomingMessage): Promise<Record<string, unknown>> {
  const body = await readJsonBody(req)
  if (!isRecord(body)) throw invalidRequest()
  return body
}

/** Identité de démo : l'en-tête `X-Demo-User` est obligatoire pour toute mutation. */
function demoUser(req: IncomingMessage): string {
  const userId = String(req.headers['x-demo-user'] ?? '')
  if (userId.trim() === '') throw new HttpError(401, 'unknown_user')
  return userId
}

function respondSnapshot(res: ServerResponse, service: LifecycleService, status: number, extra = {}): void {
  sendJson(res, status, { ...service.snapshot(), ...extra })
}

function sendServiceError(res: ServerResponse, error: ServiceError): void {
  sendJson(res, STATUS_BY_ERROR[error], { error })
}

/** Répond 200 avec l'état frais, ou l'erreur métier convertie en statut HTTP. */
function respondResult(res: ServerResponse, service: LifecycleService, result: ServiceResult): void {
  if (result.ok) {
    respondSnapshot(res, service, 200)
    return
  }
  sendServiceError(res, result.error)
}

function isStepId(value: unknown): value is OnboardingStepId {
  return ONBOARDING_STEP_IDS.some((id) => id === value)
}

function isValidAdvance(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_ADVANCE_MS
}

function submitHandler(service: LifecycleService): RouteHandler {
  return async (req, res) => {
    const { request } = await readObject(req)
    if (!isAccessRequest(request)) throw invalidRequest()
    const { errors } = validateRequest(request, epochToIsoDate(service.snapshot().now))
    if (Object.keys(errors).length > 0) {
      sendJson(res, 400, { error: 'invalid_request', fields: errors })
      return
    }
    respondSnapshot(res, service, 201, { accountId: service.submit(request) })
  }
}

function eventHandler(service: LifecycleService): RouteHandler {
  return async (req, res, params) => {
    const userId = demoUser(req)
    const { event } = await readObject(req)
    if (!isLifecycleEvent(event)) throw invalidRequest()
    respondResult(res, service, service.dispatch(requireParam(params, 'id'), event, userId))
  }
}

function onboardingHandler(service: LifecycleService): RouteHandler {
  return async (req, res, params) => {
    const userId = demoUser(req)
    const { stepId } = await readObject(req)
    if (!isStepId(stepId)) throw invalidRequest()
    respondResult(res, service, service.completeOnboarding(requireParam(params, 'id'), stepId, userId))
  }
}

function clockHandler(service: LifecycleService): RouteHandler {
  return async (req, res) => {
    const userId = demoUser(req)
    const { advanceMs, reset } = await readObject(req)
    if (reset === true && advanceMs === undefined) {
      respondResult(res, service, service.resetClock(userId))
    } else if (reset === undefined && isValidAdvance(advanceMs)) {
      respondResult(res, service, service.advanceClock(userId, advanceMs))
    } else {
      throw invalidRequest()
    }
  }
}

/** Remise à zéro de la démo (corps ignoré) : réservée à l'administrateur, 403 pour tout autre rôle. */
function resetHandler(service: LifecycleService): RouteHandler {
  return (req, res) => respondResult(res, service, service.resetDemo(demoUser(req)))
}

/** « Télécharger mes données » : pièce jointe JSON indentée, jamais mise en cache, pour le seul titulaire. */
function exportHandler(service: LifecycleService): RouteHandler {
  return (req, res, params) => {
    const userId = demoUser(req)
    const result = service.exportData(requireParam(params, 'id'), userId)
    if (!result.ok) {
      sendServiceError(res, result.error)
      return
    }
    res.setHeader('Content-Disposition', `attachment; filename="${exportFileName(result.document)}"`)
    sendText(res, 200, exportJson(result.document), 'application/json; charset=utf-8')
  }
}

export function registerLifecycleRoutes(router: Router, service: LifecycleService, hub: EventHub): void {
  router
    .get(`${BASE}/state`, (_req, res) => respondSnapshot(res, service, 200))
    .post(`${BASE}/requests`, submitHandler(service))
    .post(`${BASE}/accounts/:id/events`, eventHandler(service))
    .post(`${BASE}/accounts/:id/onboarding`, onboardingHandler(service))
    .get(`${BASE}/accounts/:id/export`, exportHandler(service))
    .post(`${BASE}/clock`, clockHandler(service))
    .post(`${BASE}/reset`, resetHandler(service))
    .get(`${BASE}/stream`, (req, res) => hub.connect(req, res))
}
