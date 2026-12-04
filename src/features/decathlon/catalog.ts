import { CATALOG_CORE } from './catalogCore.ts'
import { CATALOG_EXPEDITION } from './catalogExpedition.ts'
import { CATALOG_EXTRA } from './catalogExtra.ts'
import type { DecathlonProduct } from './logic.ts'

export const DECATHLON_CATALOG: readonly DecathlonProduct[] = [...CATALOG_CORE, ...CATALOG_EXTRA, ...CATALOG_EXPEDITION]
