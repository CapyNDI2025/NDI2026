// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Contrat de l'image de production : elle n'embarque que `server/`, `src/features/account-lifecycle/` et
// `src/features/namib-flow/` (cockpit de Léa, lu par l'écran terminal `/mission`), sans
// `node_modules`, donc tout module chargé par le serveur doit s'y trouver et n'importer hors d'eux que `node:*`.

type Violation = 'package' | 'outside' | 'missing'

interface ImportGraph {
  readonly files: Set<string>
  readonly violations: string[]
}

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SERVER_DIR = join(ROOT, 'server')
const LIFECYCLE_DIR = join(ROOT, 'src', 'features', 'account-lifecycle')
const NAMIB_FLOW_DIR = join(ROOT, 'src', 'features', 'namib-flow')
/** Utilitaires de test (ils importent `vitest`) : jamais chargés par le serveur en production. */
const TEST_SUPPORT_PREFIX = `testing${sep}`

const COMMENT_LINE = /^\s*(?:\/\/|\/\*|\*)/
/** Spécificateur entre guillemets après `from`, après `import` (effet de bord) ou dans `import(…)`. */
const SPECIFIER = /(?:\bfrom |^import |\bimport\()['"]([^'"]+)['"]/

/** Spécificateurs importés ou réexportés, ligne par ligne : une clause multiligne finit par `} from '…'`. */
function specifiersOf(source: string): string[] {
  return source
    .split('\n')
    .filter((line) => !COMMENT_LINE.test(line))
    .flatMap((line) => SPECIFIER.exec(line)?.[1] ?? [])
}

function isShipped(file: string): boolean {
  return [SERVER_DIR, LIFECYCLE_DIR, NAMIB_FLOW_DIR].some((dir) => file.startsWith(dir + sep))
}

/** Ce qui ferait échouer le démarrage de l'image si `importer` chargeait `specifier`, ou `null`. */
function violationOf(importer: string, specifier: string): Violation | null {
  if (specifier.startsWith('node:')) return null
  if (!specifier.startsWith('.')) return 'package'
  const target = resolve(dirname(importer), specifier)
  if (!isShipped(target)) return 'outside'
  return existsSync(target) ? null : 'missing'
}

/** Suit transitivement les imports relatifs de `file` et consigne chaque violation rencontrée. */
function visit(file: string, graph: ImportGraph): void {
  if (graph.files.has(file)) return
  graph.files.add(file)
  for (const specifier of specifiersOf(readFileSync(file, 'utf8'))) {
    const violation = violationOf(file, specifier)
    if (violation !== null) {
      graph.violations.push(`${relative(ROOT, file)} → ${specifier} (${violation})`)
    } else if (specifier.startsWith('.')) {
      visit(resolve(dirname(file), specifier), graph)
    }
  }
}

/** Graphe d'imports de tous les `.ts` de `server/`, hors tests et utilitaires de test. */
function crawlServer(): ImportGraph {
  const graph: ImportGraph = { files: new Set(), violations: [] }
  readdirSync(SERVER_DIR, { encoding: 'utf8', recursive: true })
    .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts') && !path.startsWith(TEST_SUPPORT_PREFIX))
    .forEach((path) => visit(join(SERVER_DIR, path), graph))
  return graph
}

describe('production image import contract', () => {
  it('reaches the entry point and the lifecycle engine without importing anything the image lacks', () => {
    const { files, violations } = crawlServer()

    expect(violations).toEqual([])
    expect(files).toContain(join(SERVER_DIR, 'index.ts'))
    expect(files).toContain(join(LIFECYCLE_DIR, 'engine.ts'))
  })

  it('reads single-line, multi-line, side-effect, re-export and dynamic clauses, but not comments', () => {
    const source = [
      "import { a } from './a.ts'",
      'import {',
      '  b,',
      "} from '../b.ts'",
      "import 'node:sqlite'",
      "export * from 'pkg'",
      "const lazy = await import('./lazy.ts')",
      "// import { c } from './commented.ts'",
      " * import { d } from './documented.ts'",
    ].join('\n')

    expect(specifiersOf(source)).toEqual(['./a.ts', '../b.ts', 'node:sqlite', 'pkg', './lazy.ts'])
  })

  it.each([
    ['node:http', null],
    ['./app.ts', null],
    ['../src/features/account-lifecycle/engine.ts', null],
    ['../src/features/namib-flow/logic.ts', null],
    ['react', 'package'],
    ['../src/lib/format.ts', 'outside'],
    ['./missing.ts', 'missing'],
  ])('classifies %s imported by server/main.ts as %s', (specifier, expected) => {
    expect(violationOf(join(SERVER_DIR, 'main.ts'), specifier)).toBe(expected)
  })
})
