import data from '../../rad/mcp/podaci.json'
import { handler } from './server.js'

const { fetch, warm } = handler(data)
await warm()

export default { fetch }
