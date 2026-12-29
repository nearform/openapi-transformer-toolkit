import fs from 'fs-extra'
import { describe, test, TestContext } from 'node:test'
import path from 'path'
import { runCommand } from '../src/commands/oas2json.js'
import { resolveFromPackageRoot } from '../src/utils/paths.js'

// Regression tests for https://github.com/nearform/openapi-transformer-toolkit/issues/722
describe('oas2json $ref rewriting (#722)', () => {
  const TEST_DIRECTORY = resolveFromPackageRoot('test', 'temp', 'refs-722')
  const inputPath = path.join(TEST_DIRECTORY, 'api.yml')
  const outputPath = path.join(TEST_DIRECTORY, 'schemas')

  const spec = `openapi: 3.0.3
info: { title: t, version: "1" }
paths: {}
components:
  schemas:
    "user:profile":
      type: object
      properties: { name: { type: string } }
    Order:
      type: object
      properties:
        profile: { $ref: "#/components/schemas/user:profile" }
        profileName: { $ref: "#/components/schemas/user:profile/properties/name" }
        note:
          type: string
          description: "See #/components/schemas/Order for details"
`

  const generate = () => {
    fs.ensureDirSync(TEST_DIRECTORY)
    fs.writeFileSync(inputPath, spec)
    runCommand(inputPath, outputPath)
    return fs.readJsonSync(
      path.join(outputPath, 'components.schemas', 'Order.json')
    )
  }

  test('rewrites $refs to the sanitized file name of the referenced schema', (t: TestContext) => {
    const order = generate()
    t.assert.ok(
      fs.existsSync(
        path.join(outputPath, 'components.schemas', 'user-profile.json')
      )
    )
    t.assert.strictEqual(order.properties.profile.$ref, 'user-profile.json')
  })

  test('keeps the JSON Pointer sub-path of a nested $ref', (t: TestContext) => {
    const order = generate()
    t.assert.strictEqual(
      order.properties.profileName.$ref,
      'user-profile.json#/properties/name'
    )
  })

  test('leaves #/components/ text in non-$ref strings untouched', (t: TestContext) => {
    const order = generate()
    t.assert.strictEqual(
      order.properties.note.description,
      'See #/components/schemas/Order for details'
    )
  })
})
