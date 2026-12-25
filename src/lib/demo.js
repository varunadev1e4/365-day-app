// Preview build: your plan and settings only, with no made-up records.
import { seedPayload } from './defaults.js'
import { TABLES } from './store.js'

export const demoData = () => ({ ...Object.fromEntries(TABLES.map(t => [t, []])), ...seedPayload() })
