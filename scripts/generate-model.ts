import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const marker = '  // <generated-routes>'

export function generateModel(root: string, model: string, options: { table?: string; dryRun?: boolean } = {}) {
  if (!/^[A-Z][A-Za-z0-9]*$/.test(model)) throw new Error('Use a singular PascalCase model name, e.g. Product or BlogCategory.')
  const file = model.replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
  const singular = file.replaceAll('-', '_')
  const plural = /[^aeiou]y$/.test(singular) ? singular.slice(0, -1) + 'ies' : singular + (/(s|x|z|ch|sh)$/.test(singular) ? 'es' : 's')
  const table = options.table ?? plural
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(table)) throw new Error('Table names must use lowercase letters, digits and underscores.')
  const tokens: Record<string, string> = {
    model, file, table, route: table.replaceAll('_', '-'),
    variable: file.replace(/-([a-z])/g, (_match, char: string) => char.toUpperCase()),
    tableVariable: table.replace(/_([a-z])/g, (_match, char: string) => char.toUpperCase()),
  }
  const schemaPath = join(root, 'src/database/schema.ts')
  const routesPath = join(root, 'src/routes/api.ts')
  const schema = readFileSync(schemaPath, 'utf8')
  const routes = readFileSync(routesPath, 'utf8')
  if (!routes.includes(marker)) throw new Error('Missing generated-routes marker in src/routes/api.ts.')
  if (new RegExp(`mysqlTable\\(['"]${table}['"]`).test(schema) || new RegExp(`['"]/${tokens.route}['"]`).test(routes)) {
    throw new Error(`Table or route ${table} already exists.`)
  }
  const targets = {
    table: `src/database/tables/${file}.ts`, model: `src/models/${file}.ts`,
    request: `src/requests/${file}.ts`, resource: `src/resources/${file}-resource.ts`,
    controller: `src/controllers/${file}-controller.ts`, routes: `src/routes/${file}.ts`,
  }
  const files = Object.entries(targets).map(([stub, path]) => {
    if (existsSync(join(root, path))) throw new Error(`Refusing to overwrite ${path}.`)
    const template = readFileSync(new URL(`./stubs/${stub}.stub`, import.meta.url), 'utf8')
    return { path, content: template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => tokens[key]) }
  })
  if (options.dryRun) return files.map(({ path }) => path)
  const created: string[] = []
  try {
    for (const { path, content } of files) {
      const target = join(root, path)
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, content, { flag: 'wx' })
      created.push(target)
    }
    writeFileSync(schemaPath, `${schema}\nexport { ${tokens.tableVariable} } from '@/database/tables/${file}.js'\n`)
    writeFileSync(routesPath, `import { ${tokens.variable}Routes } from '@/routes/${file}.js'\n` + routes.replace(marker, `  .route('/${tokens.route}', ${tokens.variable}Routes)\n${marker}`))
  } catch (error) {
    for (const path of created) unlinkSync(path)
    writeFileSync(schemaPath, schema)
    writeFileSync(routesPath, routes)
    throw error
  }
  return files.map(({ path }) => path)
}
