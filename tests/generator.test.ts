import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { generateModel } from '@scripts/generate-model.js'

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'hono-generator-'))
  mkdirSync(join(root, 'src/database'), { recursive: true })
  mkdirSync(join(root, 'src/routes'), { recursive: true })
  writeFileSync(join(root, 'src/database/schema.ts'), 'export {}\n')
  writeFileSync(join(root, 'src/routes/api.ts'), "export const api = new Hono()\n  // <generated-routes>\n")
  return root
}

test('generator previews without writes, then registers six associated files', () => {
  const root = fixture()
  try {
    const preview = generateModel(root, 'Product', { dryRun: true })
    assert.equal(preview.length, 6)
    assert.equal(existsSync(join(root, 'src/models/product.ts')), false)
    const paths = generateModel(root, 'Product')
    for (const path of paths) {
      assert.equal(existsSync(join(root, path)), true)
      assert.equal(readFileSync(join(root, path), 'utf8').includes('{{'), false)
    }
    assert.match(readFileSync(join(root, 'src/routes/api.ts'), 'utf8'), /route\('\/products', productRoutes\)/)
    assert.match(readFileSync(join(root, 'src/database/schema.ts'), 'utf8'), /export \{ products \}/)
    const source = readFileSync(join(root, 'src/models/product.ts'), 'utf8')
    assert.throws(() => generateModel(root, 'Product'), /already exists|overwrite/)
    assert.equal(readFileSync(join(root, 'src/models/product.ts'), 'utf8'), source)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('generator validates identifiers and handles compound names and custom tables', () => {
  const root = fixture()
  try {
    assert.throws(() => generateModel(root, '../User'), /PascalCase/)
    assert.throws(() => generateModel(root, 'Product', { table: '../users' }), /Table names/)
    generateModel(root, 'BlogCategory')
    assert.match(readFileSync(join(root, 'src/database/tables/blog-category.ts'), 'utf8'), /mysqlTable\('blog_categories'/)
    generateModel(root, 'Person', { table: 'people' })
    assert.match(readFileSync(join(root, 'src/routes/api.ts'), 'utf8'), /route\('\/people', personRoutes\)/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
