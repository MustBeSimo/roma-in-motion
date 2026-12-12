import { build } from 'esbuild'
await build({
  entryPoints: ['scripts/serve.mjs'],
  outfile: 'scripts/rome-server.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  banner: {
    js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);",
  },
  legalComments: 'eof',
})
